import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { deleteVideoMenu, saveVideoMenu } from './videoMenuActions';

const ID = '0190a0b0-0000-7000-8000-000000000001';

const m = vi.hoisted(() => ({
  perms: new Set<string>(['menus:UPDATE']),
  rpc: vi.fn(),
  path: '/worship/dawn' as string | null,
  deleted: [] as { path: string }[],
  videoPaths: [] as { path: string }[],
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ updateTag: m.updateTag, revalidatePath: m.revalidatePath }));
vi.mock('../server/adminContext.server', () => ({
  actionPermission: vi.fn(async (menu: string, action: string) =>
    m.perms.has(`${menu}:${action}`) ? { user: { id: 'u' } } : null
  ),
  NO_PERMISSION: { ok: false, error: { code: 'NO_PERMISSION', message: '권한이 없습니다.' } },
}));
vi.mock('@/shared/api/supabase/serverClient.server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    rpc: m.rpc,
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: m.path ? { path: m.path } : null }),
          // 같은 영역의 영상 분류 주소(영문 주소 자동)
          eq: async () => ({ data: m.videoPaths, error: null }),
        }),
      }),
      delete: () => ({
        eq: () => ({ eq: () => ({ select: async () => ({ data: m.deleted, error: null }) }) }),
      }),
    }),
  })),
}));

const input = { id: null, seen: null, parent: 'worship', slug: 'dawn', label: ' 새벽예배 ' };

beforeEach(() => {
  m.perms = new Set(['menus:UPDATE']);
  m.path = '/worship/dawn';
  m.deleted = [];
  m.videoPaths = [];
  m.rpc.mockResolvedValue({ data: ID, error: null });
});
afterEach(() => vi.clearAllMocks());

describe('saveVideoMenu — 메뉴 관리 › 분류(이름 · 영문 주소)', () => {
  it('이름 · 영문 주소만 저장하고, 저장된 줄의 주소로 공개 메뉴 · 그 분류의 영상 캐시를 지운다', async () => {
    m.path = '/worship/saved';
    const res = await saveVideoMenu(input);
    expect(res).toMatchObject({
      ok: true,
      data: { id: ID, slug: 'saved' },
      message: '저장했습니다.',
    });
    expect(m.rpc).toHaveBeenCalledWith('save_video_menu', {
      p_id: null,
      p_seen: null,
      p_parent: 'worship',
      p_slug: 'dawn',
      p_label: '새벽예배',
    });
    // 보낸 영문 주소(dawn)가 아니라 저장된 줄(saved)로 — 조작한 요청이 다른 분류의 캐시를 지우지 않게
    expect(m.updateTag).toHaveBeenCalledWith('video-page-saved');
    expect(m.updateTag).not.toHaveBeenCalledWith('video-page-dawn');
  });

  it('새 분류의 영문 주소를 비우면 v + 다음 번호로 정한다', async () => {
    m.videoPaths = [{ path: '/worship/sunday' }, { path: '/worship/v2' }];
    await saveVideoMenu({ ...input, slug: '' });
    expect(m.rpc).toHaveBeenCalledWith(
      'save_video_menu',
      expect.objectContaining({ p_slug: 'v3' })
    );
  });

  it('자동 주소가 그사이 쓰였으면(동시에 만듦) 다음 번호로 한 번 더 저장한다', async () => {
    m.videoPaths = [{ path: '/worship/v2' }];
    m.rpc
      .mockResolvedValueOnce({ data: null, error: { code: '23505', message: 'dup' } })
      .mockResolvedValueOnce({ data: ID, error: null });
    expect(await saveVideoMenu({ ...input, slug: '' })).toMatchObject({ ok: true });
    expect(m.rpc.mock.calls.map(c => c[1].p_slug)).toEqual(['v3', 'v4']);
  });

  it('충돌(DB null)이면 CONFLICT', async () => {
    m.rpc.mockResolvedValue({ data: null, error: null });
    expect(await saveVideoMenu(input)).toMatchObject({ ok: false, error: { code: 'CONFLICT' } });
    expect(m.updateTag).not.toHaveBeenCalled();
  });

  it('메뉴 수정 권한이 없으면 DB 를 부르지 않는다', async () => {
    m.perms = new Set();
    expect(await saveVideoMenu(input)).toMatchObject({
      ok: false,
      error: { code: 'NO_PERMISSION' },
    });
    expect(m.rpc).not.toHaveBeenCalled();
  });
});

describe('deleteVideoMenu', () => {
  it('지운 줄이 없으면(그사이 고침 · 지울 수 없는 분류) CONFLICT', async () => {
    expect(await deleteVideoMenu({ id: ID, updatedAt: 't' })).toMatchObject({
      ok: false,
      error: { code: 'CONFLICT' },
    });
  });

  it('지우면 그 분류의 영상 캐시를 지운다', async () => {
    m.deleted = [{ path: '/worship/dawn' }];
    expect(await deleteVideoMenu({ id: ID, updatedAt: 't' })).toMatchObject({ ok: true });
    expect(m.updateTag).toHaveBeenCalledWith('video-page-dawn');
  });
});
