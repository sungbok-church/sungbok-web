import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createCategory,
  createCode,
  deleteCategory,
  deleteCode,
  readDeletableItems,
  reorderCategories,
  reorderCodes,
  updateCode,
} from './itemActions';

const m = vi.hoisted(() => ({
  permission: vi.fn(async () => ({ user: { id: 'actor' } }) as unknown),
  group: null as null | { is_locked: boolean },
  siblings: [] as { id: string; sort: number; slug?: string }[],
  inserted: vi.fn(),
  versioned: vi.fn(),
  reorder: vi.fn(async () => ({ ok: true, message: '순서를 바꿨습니다.' })),
  updateTag: vi.fn(),
  rpc: vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => ({ data: [], error: null })),
  deleteRow: vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => ({
    ok: true,
    message: '지웠습니다.',
  })),
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), updateTag: m.updateTag }));
vi.mock('../server/adminContext.server', () => ({
  actionPermission: m.permission,
  NO_PERMISSION: { ok: false, error: { code: 'NO_PERMISSION', message: '권한이 없습니다.' } },
}));
vi.mock('../server/versionedUpdate.server', () => ({ updateVersioned: m.versioned }));
vi.mock('../server/sortRows.server', () => ({ applyReorder: m.reorder }));
vi.mock('../server/rowActions.server', async importOriginal => ({
  ...(await importOriginal<object>()),
  deleteRow: m.deleteRow,
}));
vi.mock('@/shared/api/supabase/serverClient.server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    rpc: m.rpc,
    from: (table: string) => ({
      select: () => {
        const filters: string[] = [];
        const chain = {
          eq: (column: string) => (filters.push(column), chain),
          order: () => chain,
          limit: async () => ({ data: m.siblings.slice(-1), error: null }),
          maybeSingle: async () => ({
            // 겹칠 때 찾아보는 꺼 둔 같은 이름(is_active = false)은 없다
            data: filters.includes('is_active')
              ? null
              : table === 'code_groups'
                ? m.group
                : { group_key: 'STAFF_ROLE' },
            error: null,
          }),
          then: (resolve: (v: unknown) => unknown) =>
            Promise.resolve({ data: m.siblings, error: null }).then(resolve),
        };
        return chain;
      },
      insert: async (row: unknown) => m.inserted(row),
    }),
  })),
}));

const ID = '0190a0b0-0000-7000-8000-000000000001';

beforeEach(() => {
  m.group = { is_locked: false };
  m.siblings = [];
  m.inserted.mockResolvedValue({ error: null });
  m.versioned.mockResolvedValue({ ok: true, data: { updatedAt: 't2' }, message: '저장했습니다.' });
});
afterEach(() => vi.clearAllMocks());

describe('createCode', () => {
  it('«코드 관리» 등록 권한으로, 묶음의 맨 뒤 순서에 대문자 코드로 넣는다', async () => {
    m.siblings = [{ id: 'x', sort: 30 }];
    const res = await createCode({ groupKey: 'STAFF_ROLE', code: 'elder', label: '장로' });
    expect(m.permission).toHaveBeenCalledWith('codes', 'CREATE');
    expect(m.inserted).toHaveBeenCalledWith({
      group_key: 'STAFF_ROLE',
      code: 'ELDER',
      label: '장로',
      sort: 40,
    });
    expect(res).toEqual({ ok: true, message: '코드를 더했습니다.' });
  });

  it('코드 값을 비우면 저절로 정한다(직분처럼 프로그램이 이름으로 가리키지 않는 값)', async () => {
    await createCode({ groupKey: 'STAFF_ROLE', label: '장로' });
    const row = m.inserted.mock.calls[0]?.[0] as { code: string; label: string };
    expect(row.label).toBe('장로');
    expect(row.code).toMatch(/^C[0-9A-Z]+$/);
  });

  it('잠긴 묶음(프로그램이 쓰는 값)에는 더하지 않는다 — DB 도 막는다', async () => {
    m.group = { is_locked: true };
    expect(
      await createCode({ groupKey: 'NEWCOMER_STATUS', code: 'LOST', label: '연락 안 됨' })
    ).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'LOCKED_CODE' }),
    });
    expect(m.inserted).not.toHaveBeenCalled();
  });

  it('없는 묶음이면 거절', async () => {
    m.group = null;
    expect(await createCode({ groupKey: 'NOPE', code: 'A', label: '가' })).toMatchObject({
      ok: false,
    });
  });
});

describe('updateCode · reorderCodes', () => {
  it('이름 · 사용 여부를 열었을 때의 updated_at 으로 고친다', async () => {
    await updateCode({ id: ID, updatedAt: 't1', label: '목사님', isActive: true });
    expect(m.permission).toHaveBeenCalledWith('codes', 'UPDATE');
    expect(m.versioned).toHaveBeenCalledWith(expect.anything(), 'codes', ID, 't1', {
      label: '목사님',
      is_active: true,
    });
  });

  it('순서는 «코드 관리» 수정 권한으로, 받은 순서 그대로 한 번에 저장한다', async () => {
    expect(await reorderCodes({ ids: [ID] })).toEqual({ ok: true, message: '순서를 바꿨습니다.' });
    expect(m.permission).toHaveBeenCalledWith('codes', 'UPDATE');
    expect(m.reorder).toHaveBeenCalledWith(expect.anything(), 'codes', [ID]);
  });

  it('직분(STAFF_ROLE) 이름 · 순서는 공개 부서 페이지와 «섬기는 이들» 에 보이므로 그 캐시를 지운다', async () => {
    await reorderCodes({ ids: [ID] });
    for (const tag of ['departments', 'staff']) expect(m.updateTag).toHaveBeenCalledWith(tag);
  });

  it('권한이 없으면 순서를 저장하지 않는다', async () => {
    m.permission.mockResolvedValueOnce(null);
    expect(await reorderCodes({ ids: [ID] })).toMatchObject({ ok: false });
    expect(m.reorder).not.toHaveBeenCalled();
  });
});

describe('createCategory', () => {
  it('묶음의 맨 뒤 순서로 넣는다', async () => {
    m.siblings = [{ id: 'x', sort: 30 }];
    const res = await createCategory({
      groupKey: 'ALBUM_CATEGORY',
      slug: 'event',
      label: '교회행사',
    });
    expect(m.permission).toHaveBeenCalledWith('categories', 'CREATE');
    expect(m.inserted).toHaveBeenCalledWith({
      group_key: 'ALBUM_CATEGORY',
      slug: 'event',
      label: '교회행사',
      sort: 40,
    });
    expect(res).toEqual({ ok: true, message: '분류를 더했습니다.' });
  });

  it('영문 값을 비우면 이름을 로마자로 바꿔 정한다 — 같은 묶음에 있으면 -2(2026-11-30 사용자: 영문을 짓지 않게)', async () => {
    m.siblings = [{ id: 'x', sort: 30, slug: 'gyohoehaengsa' }];
    await createCategory({ groupKey: 'ALBUM_CATEGORY', label: '교회행사' });
    expect(m.inserted).toHaveBeenCalledWith({
      group_key: 'ALBUM_CATEGORY',
      slug: 'gyohoehaengsa-2',
      label: '교회행사',
      sort: 40,
    });
  });

  it('같은 코드 · 이름이 있으면 «이미 있는 값»', async () => {
    m.inserted.mockResolvedValue({ error: { code: '23505', message: 'dup' } });
    expect(
      await createCategory({ groupKey: 'ALBUM_CATEGORY', slug: 'event', label: '교회행사' })
    ).toEqual({
      ok: false,
      error: { code: 'DUPLICATE', message: '이미 있는 값입니다.' },
    });
  });
});

describe('reorderCategories', () => {
  it('«분류 관리» 수정 권한으로, 받은 순서 그대로 한 번에 저장한다', async () => {
    const other = '0190a0b0-0000-7000-8000-000000000002';
    expect(await reorderCategories({ ids: [other, ID] })).toEqual({
      ok: true,
      message: '순서를 바꿨습니다.',
    });
    expect(m.permission).toHaveBeenCalledWith('categories', 'UPDATE');
    expect(m.reorder).toHaveBeenCalledWith(expect.anything(), 'categories', [other, ID]);
  });

  it('분류 이름 · 순서는 공개 화면(앨범 · 시트지 · 영상)에도 보이므로 그 캐시를 지운다', async () => {
    await reorderCategories({ ids: ['0190a0b0-0000-7000-8000-000000000002', ID] });
    for (const tag of ['albums', 'resources', 'video-page-announcements', 'video-page-garden'])
      expect(m.updateTag).toHaveBeenCalledWith(tag);
  });

  it('목록이 맞지 않으면 저장하지 않는다', async () => {
    expect(await reorderCategories({ ids: [] })).toMatchObject({ ok: false });
    expect(m.reorder).not.toHaveBeenCalled();
  });
});

describe('권한', () => {
  it('열려 있던 화면에서 권한이 빠졌으면 «권한이 없습니다»(404 를 던지지 않는다)', async () => {
    m.permission.mockResolvedValueOnce(null);
    expect(await createCategory({ groupKey: 'ALBUM_CATEGORY', slug: 'a', label: '가' })).toEqual({
      ok: false,
      error: { code: 'NO_PERMISSION', message: '권한이 없습니다.' },
    });
  });
});

describe('deleteCategory · deleteCode — 한 번도 쓰이지 않은 줄만 지운다(DB 가 판정)', () => {
  it('분류는 분류 관리의 삭제 권한으로, 지우면 분류 화면을 다시 그린다', async () => {
    await deleteCategory({ id: ID });
    expect(m.deleteRow).toHaveBeenCalledWith(
      expect.objectContaining({ table: 'categories', menuKey: 'categories' }),
      { id: ID },
      '분류를 지웠습니다.'
    );
  });

  it('코드는 코드 관리의 삭제 권한으로', async () => {
    await deleteCode({ id: ID });
    expect(m.deleteRow).toHaveBeenCalledWith(
      expect.objectContaining({ table: 'codes', menuKey: 'codes' }),
      { id: ID },
      '코드를 지웠습니다.'
    );
  });
});

describe('readDeletableItems — [○○ 편집] 창이 열릴 때만 묻는다', () => {
  const OTHER = '0190a0b0-0000-7000-8000-000000000002';

  it('그 종류의 삭제 권한으로, 받은 줄 중 지울 수 있는 것(DB 의 deletable)을 돌려준다', async () => {
    m.rpc.mockResolvedValueOnce({ data: [ID], error: null });
    expect(await readDeletableItems({ kind: 'codes', ids: [ID, OTHER] })).toEqual({
      ok: true,
      data: [ID],
    });
    expect(m.permission).toHaveBeenCalledWith('codes', 'DELETE');
    expect(m.rpc).toHaveBeenCalledWith('deletable', { p_table: 'codes', p_ids: [ID, OTHER] });
  });

  it('줄이 없으면 DB 에 묻지 않는다', async () => {
    expect(await readDeletableItems({ kind: 'categories', ids: [] })).toEqual({
      ok: true,
      data: [],
    });
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it('삭제 권한이 없으면 묻지 않는다', async () => {
    m.permission.mockResolvedValueOnce(null);
    expect(await readDeletableItems({ kind: 'categories', ids: [ID] })).toMatchObject({
      ok: false,
      error: { code: 'NO_PERMISSION' },
    });
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it('모르는 종류 · 틀린 id 는 거절', async () => {
    expect(await readDeletableItems({ kind: 'menus', ids: [ID] })).toMatchObject({ ok: false });
    expect(await readDeletableItems({ kind: 'codes', ids: ['x'] })).toMatchObject({ ok: false });
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it('DB 오류면 실패로 알린다', async () => {
    m.rpc.mockResolvedValueOnce({ data: null, error: { code: 'XX000', message: 'boom' } });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await readDeletableItems({ kind: 'codes', ids: [ID] })).toMatchObject({ ok: false });
  });
});
