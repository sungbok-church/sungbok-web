import { notFound, redirect } from 'next/navigation';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  actionPermission,
  actionPermissionAny,
  loadAdminContext,
  loadMyDepartmentLimit,
  NO_PERMISSION,
  requirePermission,
} from './adminContext.server';

const db = vi.hoisted(() => ({
  profile: { name: '홍길동', must_change_password: false, is_active: true } as unknown,
  permissions: [] as { menu_key: string; action: string }[],
  menus: [] as unknown[],
  failed: false,
  newcomers: 0,
  /** 담당 부서(rpc my_department_limit — DB 값) */
  departmentLimit: null as string | null,
  /** 읽은 표 — 권한 확인이 메뉴 · 숫자까지 읽지 않는지 본다 */
  reads: [] as string[],
}));

vi.mock('react', async importOriginal => ({
  ...(await importOriginal<typeof import('react')>()),
  cache: <T>(fn: T) => fn, // 테스트에서는 요청마다 다시 읽는다
}));
vi.mock('./session.server', () => ({
  requireAdminUser: vi.fn(async () => ({ id: 'u1', email: 'a@b.kr' })),
}));
vi.mock('next/navigation', () => ({
  notFound: vi.fn(() => {
    throw new Error('NOT_FOUND');
  }),
  redirect: vi.fn(() => {
    throw new Error('REDIRECT');
  }),
}));
vi.mock('@/shared/api/supabase/serverClient.server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    rpc: vi.fn(async (name: string) =>
      db.failed
        ? { data: null, error: { message: 'x' } }
        : {
            data: name === 'my_department_limit' ? db.departmentLimit : db.permissions,
            error: null,
          }
    ),
    from: (table: string) => {
      db.reads.push(table);
      const result =
        table === 'profiles'
          ? { data: db.profile, error: null }
          : table === 'newcomers'
            ? { count: db.newcomers, error: null }
            : { data: db.menus, error: db.failed ? { message: 'x' } : null };
      const chain = {
        select: () => chain,
        eq: () => chain,
        order: () => chain,
        maybeSingle: async () => result,
        then: (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve),
      };
      return chain;
    },
  })),
}));

afterEach(() => {
  db.permissions = [];
  db.menus = [];
  db.failed = false;
  db.newcomers = 0;
  db.departmentLimit = null;
  db.reads = [];
  db.profile = { name: '홍길동', must_change_password: false, is_active: true };
  vi.clearAllMocks();
});

const MENUS = [
  {
    id: 'm0',
    key: 'dashboard',
    parent_id: null,
    label: null,
    default_label: '대시보드',
    path: '/admin',
    sort: 0,
    is_active: true,
  },
  {
    id: 'g',
    key: 'admin-people',
    parent_id: null,
    label: null,
    default_label: '사용자 · 권한',
    path: null,
    sort: 40,
    is_active: true,
  },
  {
    id: 'u',
    key: 'users',
    parent_id: 'g',
    label: null,
    default_label: '사용자',
    path: '/admin/users',
    sort: 10,
    is_active: true,
  },
];

describe('loadAdminContext', () => {
  it('사용자 · 권한 · 메뉴를 한 번에 읽어 화면 모양으로 돌려준다', async () => {
    db.permissions = [{ menu_key: 'users', action: 'READ' }];
    db.menus = MENUS;
    const ctx = await loadAdminContext();
    expect(ctx.user.id).toBe('u1');
    expect(ctx.profile).toEqual({ name: '홍길동', mustChangePassword: false });
    expect(ctx.permissions).toEqual([{ menuKey: 'users', action: 'READ' }]);
    expect(ctx.nav.map(g => g.key)).toEqual(['dashboard', 'admin-people']);
  });

  it.each([
    ['사용자 정보가 없는 계정', null],
    ['꺼진 계정', { name: '홍길동', must_change_password: false, is_active: false }],
  ])('%s은 로그아웃시킨다', async (_, profile) => {
    db.profile = profile;
    await expect(loadAdminContext()).rejects.toThrow('REDIRECT');
    expect(redirect).toHaveBeenCalledWith('/admin/logout?reason=inactive');
  });

  it('«새가족» 메뉴에는 연락 전 접수 건수를 단다(0 이면 달지 않는다)', async () => {
    db.permissions = [{ menu_key: 'newcomers', action: 'READ' }];
    db.menus = [
      MENUS[0],
      { ...MENUS[1], id: 'i', key: 'admin-newcomers', default_label: '새가족', sort: 70 },
      {
        ...MENUS[2],
        id: 'n',
        key: 'newcomers',
        parent_id: 'i',
        default_label: '새가족',
        path: '/admin/newcomers',
      },
    ];
    db.newcomers = 3;
    const item = (await loadAdminContext()).nav
      .flatMap(g => g.items)
      .find(i => i.key === 'newcomers');
    expect(item?.badge).toBe(3);
    db.newcomers = 0;
    const none = (await loadAdminContext()).nav
      .flatMap(g => g.items)
      .find(i => i.key === 'newcomers');
    expect(none?.badge).toBeUndefined();
  });

  it('다음세대 부서 메뉴 아래 링크는 8부서 — 담당 부서가 정해진 사람은 그 부서만(2026-12-07)', async () => {
    db.permissions = [{ menu_key: 'departments', action: 'READ' }];
    db.menus = [
      MENUS[0],
      { ...MENUS[1], id: 'ng', key: 'site-next-generation', default_label: '다음세대', sort: 40 },
      {
        ...MENUS[2],
        id: 'd',
        key: 'departments',
        parent_id: 'ng',
        default_label: '다음세대 부서',
        path: '/admin/departments',
      },
    ];
    const links = async () =>
      (await loadAdminContext()).nav.flatMap(g => g.items).find(i => i.key === 'departments')
        ?.links;
    expect(await links()).toHaveLength(8);
    db.departmentLimit = 'YOUNG_ADULT';
    expect(await links()).toEqual([{ label: '청년부', href: '/admin/departments/young-adult' }]);
  });

  it('DB 를 읽지 못하면 권한 없음 + 대시보드도 없음(오류 화면을 내지 않는다)', async () => {
    db.failed = true;
    const ctx = await loadAdminContext();
    expect(ctx.permissions).toEqual([]);
    expect(ctx.nav).toEqual([]);
  });
});

describe('requirePermission', () => {
  it('권한이 있으면 맥락을 돌려준다', async () => {
    db.permissions = [{ menu_key: 'users', action: 'READ' }];
    await expect(requirePermission('users', 'READ')).resolves.toMatchObject({ user: { id: 'u1' } });
  });

  it('권한이 없으면 없는 페이지(404) — 메뉴가 있는지조차 드러내지 않는다', async () => {
    await expect(requirePermission('users', 'READ')).rejects.toThrow('NOT_FOUND');
    expect(notFound).toHaveBeenCalled();
  });

  it('권한만 본다 — 왼쪽 메뉴(menus) · 새가족 숫자는 읽지 않는다(레이아웃이 따로 읽는다)', async () => {
    db.permissions = [{ menu_key: 'users', action: 'READ' }];
    await requirePermission('users', 'READ');
    expect(db.reads).toEqual(['profiles']);
  });

  it('비밀번호를 바꿔야 하는 계정은 비밀번호 변경 화면으로', async () => {
    db.permissions = [{ menu_key: 'users', action: 'READ' }];
    db.profile = { name: '홍길동', must_change_password: true, is_active: true };
    await expect(requirePermission('users', 'READ')).rejects.toThrow('REDIRECT');
    expect(redirect).toHaveBeenCalledWith('/admin/password');
  });
});

describe('loadMyDepartmentLimit', () => {
  it('담당 부서(DB 값)를 읽은 그대로 돌려준다 — 못 읽었는지(error)는 부르는 쪽이 본다', async () => {
    db.departmentLimit = 'YOUNG_ADULT';
    expect(await loadMyDepartmentLimit()).toEqual({ data: 'YOUNG_ADULT', error: null });
    db.failed = true;
    expect(await loadMyDepartmentLimit()).toMatchObject({ data: null, error: { message: 'x' } });
  });
});

describe('actionPermissionAny', () => {
  it('여러 메뉴 중 하나라도 권한이 있으면 맥락 — 권한은 한 번만 읽는다(Server Action 안에서는 cache 가 겹친 읽기를 덜지 못한다)', async () => {
    db.permissions = [{ menu_key: 'garden', action: 'HISTORY' }];
    expect(await actionPermissionAny(['announcements', 'garden'], 'HISTORY')).toMatchObject({
      user: { id: 'u1' },
    });
    expect(db.reads).toEqual(['profiles']);
  });

  it('어느 메뉴에도 권한이 없거나 비밀번호를 바꿔야 하면 null', async () => {
    db.permissions = [{ menu_key: 'garden', action: 'READ' }];
    expect(await actionPermissionAny(['announcements', 'garden'], 'HISTORY')).toBeNull();
    db.permissions = [{ menu_key: 'garden', action: 'HISTORY' }];
    db.profile = { name: '홍길동', must_change_password: true, is_active: true };
    expect(await actionPermissionAny(['garden'], 'HISTORY')).toBeNull();
    expect(await actionPermissionAny([], 'HISTORY')).toBeNull();
  });
});

describe('actionPermission', () => {
  it('Server Action 용 — 권한이 있으면 맥락, 없으면 null(404 를 던지지 않는다 — 화면에 토스트로 알린다)', async () => {
    db.permissions = [{ menu_key: 'users', action: 'READ' }];
    expect(await actionPermission('users', 'READ')).toMatchObject({ user: { id: 'u1' } });
    expect(await actionPermission('users', 'UPDATE')).toBeNull();
    expect(notFound).not.toHaveBeenCalled();
  });

  it('저장할 때마다 메뉴 · 새가족 숫자까지 읽지 않는다', async () => {
    db.permissions = [{ menu_key: 'users', action: 'UPDATE' }];
    await actionPermission('users', 'UPDATE');
    expect(db.reads).toEqual(['profiles']);
  });

  it('비밀번호를 바꿔야 하는 계정은 권한이 없는 것으로', async () => {
    db.permissions = [{ menu_key: 'users', action: 'READ' }];
    db.profile = { name: '홍길동', must_change_password: true, is_active: true };
    expect(await actionPermission('users', 'READ')).toBeNull();
  });

  it('거절 결과 문구', () => {
    expect(NO_PERMISSION).toEqual({
      ok: false,
      error: { code: 'NO_PERMISSION', message: '권한이 없습니다.' },
    });
  });
});
