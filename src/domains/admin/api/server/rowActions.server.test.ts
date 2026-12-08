import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { addRowLast, deleteRow, deleteRowById, saveRow, saveRowOrder } from './rowActions.server';

const m = vi.hoisted(() => ({
  permission: vi.fn(async () => ({ user: { id: 'actor' } }) as unknown),
  versioned: vi.fn(),
  reorder: vi.fn(),
  last: [] as { sort: number }[],
  // 같은 이름의 꺼 둔 줄(겹칠 때 찾아본다)
  inactive: null as { id: string } | null,
  lookups: [] as [string, unknown][],
  inserted: vi.fn(),
  deleted: vi.fn(),
  deleteClient: null as unknown,
}));

vi.mock('./adminContext.server', () => ({
  actionPermission: m.permission,
  NO_PERMISSION: { ok: false, error: { code: 'NO_PERMISSION', message: '권한이 없습니다.' } },
}));
vi.mock('./versionedUpdate.server', () => ({ updateVersioned: m.versioned }));
vi.mock('./sortRows.server', () => ({ applyReorder: m.reorder }));
vi.mock('@/shared/api/supabase/serverClient.server', () => ({
  createSupabaseServerClient: vi.fn(async () => m.deleteClient ?? {}),
}));

const ID = '0190a0b0-0000-7000-8000-000000000001';
const schema = z.object({
  id: z.uuid(),
  updatedAt: z.string().min(1),
  label: z.string().min(1),
  isActive: z.boolean(),
});
const revalidate = vi.fn();

const client = () => ({
  from: () => ({
    select: () => {
      const chain = {
        eq: (column: string, value: unknown) => (m.lookups.push([column, value]), chain),
        order: () => chain,
        limit: async () => ({ data: m.last, error: null }),
        maybeSingle: async () => ({ data: m.inactive, error: null }),
      };
      return chain;
    },
    insert: async (row: unknown) => m.inserted(row),
  }),
});

beforeEach(() => {
  m.versioned.mockResolvedValue({ ok: true, data: { updatedAt: 't2' }, message: '저장했습니다.' });
  m.reorder.mockResolvedValue({ ok: true, message: '순서를 바꿨습니다.' });
  m.inserted.mockResolvedValue({ error: null });
  m.last = [];
  m.inactive = null;
  m.lookups = [];
});
afterEach(() => vi.clearAllMocks());

describe('saveRow', () => {
  const spec = { table: 'codes', menuKey: 'codes', schema, revalidate } as const;

  it('그 화면의 수정 권한으로, 열었을 때의 updated_at 으로 이름 · 사용 여부를 고치고 다시 그린다', async () => {
    expect(await saveRow(spec, { id: ID, updatedAt: 't1', label: '가', isActive: false })).toEqual({
      ok: true,
      data: { updatedAt: 't2' },
      message: '저장했습니다.',
    });
    expect(m.permission).toHaveBeenCalledWith('codes', 'UPDATE');
    expect(m.versioned).toHaveBeenCalledWith(expect.anything(), 'codes', ID, 't1', {
      label: '가',
      is_active: false,
    });
    expect(revalidate).toHaveBeenCalledOnce();
  });

  it('권한이 없거나 입력이 틀리면 저장하지 않는다', async () => {
    m.permission.mockResolvedValueOnce(null);
    expect(await saveRow(spec, { id: ID, updatedAt: 't', label: '가', isActive: true })).toEqual({
      ok: false,
      error: { code: 'NO_PERMISSION', message: '권한이 없습니다.' },
    });
    expect(await saveRow(spec, { id: 'x' })).toMatchObject({
      ok: false,
      error: { code: 'INVALID_INPUT' },
    });
    expect(m.versioned).not.toHaveBeenCalled();
  });

  it('실패하면 다시 그리지 않는다', async () => {
    m.versioned.mockResolvedValueOnce({ ok: false, error: { code: 'CONFLICT', message: '' } });
    await saveRow(spec, { id: ID, updatedAt: 't', label: '가', isActive: true });
    expect(revalidate).not.toHaveBeenCalled();
  });
});

describe('saveRowOrder', () => {
  const spec = { table: 'menus', menuKey: 'menus', revalidate } as const;

  it('수정 권한으로, 받은 순서 그대로 한 번에 저장하고 다시 그린다', async () => {
    expect(await saveRowOrder(spec, { ids: [ID] })).toEqual({
      ok: true,
      message: '순서를 바꿨습니다.',
    });
    expect(m.permission).toHaveBeenCalledWith('menus', 'UPDATE');
    expect(m.reorder).toHaveBeenCalledWith(expect.anything(), 'menus', [ID]);
    expect(revalidate).toHaveBeenCalledOnce();
  });

  it('겹친 id 는 거절하고, 실패하면 다시 그리지 않는다', async () => {
    expect(await saveRowOrder(spec, { ids: [ID, ID] })).toMatchObject({ ok: false });
    expect(m.reorder).not.toHaveBeenCalled();
    m.reorder.mockResolvedValueOnce({ ok: false, error: { code: 'NOT_ALLOWED', message: '' } });
    await saveRowOrder(spec, { ids: [ID] });
    expect(revalidate).not.toHaveBeenCalled();
  });
});

describe('addRowLast', () => {
  it('묶음의 맨 뒤(마지막 순서 + 10)에 넣고 다시 그린다', async () => {
    m.last = [{ sort: 30 }];
    const res = await addRowLast(
      client() as never,
      'categories',
      { group_key: 'A', slug: 'a', label: '가' },
      { message: '더했습니다.', revalidate }
    );
    expect(m.inserted).toHaveBeenCalledWith({ group_key: 'A', slug: 'a', label: '가', sort: 40 });
    expect(res).toEqual({ ok: true, message: '더했습니다.' });
    expect(revalidate).toHaveBeenCalledOnce();
  });

  it('빈 묶음이면 10 부터, DB 가 거절하면 오류 코드로 돌려주고 다시 그리지 않는다', async () => {
    m.inserted.mockResolvedValueOnce({ error: { code: '23505', message: 'dup' } });
    expect(
      await addRowLast(
        client() as never,
        'codes',
        { group_key: 'A', code: 'X', label: '가' },
        { message: '더했습니다.', revalidate }
      )
    ).toEqual({ ok: false, error: { code: 'DUPLICATE', message: '이미 있는 값입니다.' } });
    expect(m.inserted).toHaveBeenCalledWith({ group_key: 'A', code: 'X', label: '가', sort: 10 });
    expect(revalidate).not.toHaveBeenCalled();
  });

  it('겹친 이름이 꺼 둔 줄이면 그 줄을 켜라고 알린다', async () => {
    m.inserted.mockResolvedValueOnce({ error: { code: '23505', message: 'dup' } });
    m.inactive = { id: ID };
    const INACTIVE = '꺼 둔 같은 이름이 있습니다 — 그 줄을 켜서 써 주세요.';
    expect(
      await addRowLast(
        client() as never,
        'categories',
        { group_key: 'A', slug: 'a', label: '가' },
        { message: '더했습니다.', revalidate }
      )
    ).toEqual({
      ok: false,
      error: { code: 'DUPLICATE', message: INACTIVE, fields: { label: [INACTIVE] } },
    });
    expect(m.lookups).toEqual(
      expect.arrayContaining([
        ['group_key', 'A'],
        ['label', '가'],
        ['is_active', false],
      ])
    );
  });
});

// 지우는 쪽 — .from(표).delete().eq('id', id).select('id')
const deleting = () => ({
  from: (table: string) => ({
    delete: () => ({
      eq: (_c: string, id: string) => ({ select: async () => m.deleted(table, id) }),
    }),
  }),
});

describe('deleteRowById — 한 줄 지우기(행 권한 · 지키는 규칙이 판정)', () => {
  it('지우면 ok', async () => {
    m.deleted.mockResolvedValue({ data: [{ id: ID }], error: null });
    expect(await deleteRowById(deleting() as never, 'groups', ID)).toEqual({ ok: true });
    expect(m.deleted).toHaveBeenCalledWith('groups', ID);
  });

  it('지운 줄이 없으면(행 권한 · 없는 줄) «찾을 수 없음»', async () => {
    m.deleted.mockResolvedValue({ data: [], error: null });
    expect(await deleteRowById(deleting() as never, 'groups', ID)).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
  });

  it('쓰인 적 있어 지키는 규칙이 막으면 그 문장 그대로', async () => {
    m.deleted.mockResolvedValue({
      data: null,
      error: { code: '23503', message: '쓴 적 있는 코드는 지울 수 없습니다 — 끄기만 됩니다' },
    });
    expect(await deleteRowById(deleting() as never, 'codes', ID)).toEqual({
      ok: false,
      error: { code: 'NOT_ALLOWED', message: '쓴 적 있는 코드는 지울 수 없습니다 — 끄기만 됩니다' },
    });
  });
});

describe('deleteRow — 분류 · 코드 한 줄 지우기(삭제 권한)', () => {
  const spec = { table: 'categories' as const, menuKey: 'categories', revalidate };

  beforeEach(() => {
    m.deleteClient = deleting();
    m.deleted.mockResolvedValue({ data: [{ id: ID }], error: null });
  });
  afterEach(() => {
    m.deleteClient = null;
  });

  it('삭제 권한으로 지우고 다시 그린다', async () => {
    expect(await deleteRow(spec, { id: ID }, '분류를 지웠습니다.')).toEqual({
      ok: true,
      message: '분류를 지웠습니다.',
    });
    expect(m.permission).toHaveBeenCalledWith('categories', 'DELETE');
    expect(revalidate).toHaveBeenCalledOnce();
  });

  it('권한이 없으면 DB 를 부르지 않는다', async () => {
    m.permission.mockResolvedValueOnce(null);
    expect(await deleteRow(spec, { id: ID }, '분류를 지웠습니다.')).toMatchObject({
      ok: false,
      error: { code: 'NO_PERMISSION' },
    });
    expect(m.deleted).not.toHaveBeenCalled();
  });

  it('id 가 틀리면 «찾을 수 없음»', async () => {
    expect(await deleteRow(spec, { id: 'x' }, '분류를 지웠습니다.')).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
    expect(m.deleted).not.toHaveBeenCalled();
  });

  it('막히면 다시 그리지 않는다', async () => {
    m.deleted.mockResolvedValue({ data: [], error: null });
    await deleteRow(spec, { id: ID }, '분류를 지웠습니다.');
    expect(revalidate).not.toHaveBeenCalled();
  });
});
