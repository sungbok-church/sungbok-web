import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { copyFileList, keepFileList, menuIdOnce, writeFileList } from './fileList.server';

const OLD = '0190a0b0-0000-7000-8000-00000000000b';
const path = (n: number) => `bulletin/${OLD}/0190a0b0-0000-7000-8000-00000000000${n}.webp`;

const m = vi.hoisted(() => ({
  menu: { id: 'menu-1' } as { id: string } | null,
  listInsert: vi.fn(),
  filesInsert: vi.fn(),
  source: [] as Record<string, unknown>[],
  sourceList: { menu_id: 'menu-src', files: [] } as unknown,
  // 표마다 읽은 횟수
  reads: {} as Record<string, number>,
}));

const read = (table: string) => (m.reads[table] = (m.reads[table] ?? 0) + 1);

const client = {
  from: (table: string) => {
    if (table === 'menus')
      return {
        select: () => (
          read('menus'),
          { eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: m.menu }) }) }) }
        ),
      };
    if (table === 'file_lists')
      return {
        // 돌려받기(select)를 붙이지 않는다 — 새 묶음은 같은 문장 안에서 읽기 규칙(can_read_list)이 못 본다
        insert: async (row: unknown) => m.listInsert(row),
        // 묶음 + 파일 줄을 한 번에(files 를 끼워 읽고 순서로)
        select: () => (
          read('file_lists'),
          {
            eq: () => ({
              order: () => ({ maybeSingle: async () => ({ data: m.sourceList, error: null }) }),
            }),
          }
        ),
      };
    return {
      insert: async (rows: unknown) => m.filesInsert(rows),
      select: () => (
        read('files'),
        { eq: () => ({ order: async () => ({ data: m.source, error: null }) }) }
      ),
    };
  },
} as never;

const item = (n: number) => ({
  path: path(n),
  kind: 'IMAGE' as const,
  width: 1200,
  height: 854,
  bytes: 10,
  originalName: `${n}.webp`,
  alt: null,
});

beforeEach(() => {
  m.menu = { id: 'menu-1' };
  m.listInsert.mockReset().mockResolvedValue({ error: null });
  m.filesInsert.mockReset().mockResolvedValue({ error: null });
  m.source = [];
  m.reads = {};
});

describe('writeFileList', () => {
  it('그 메뉴의 새 묶음을 만들고 파일 줄을 주어진 순서(1, 2, …)로 한 번에 적는다', async () => {
    const res = await writeFileList(client, 'bulletin', [item(2), item(1)]);
    if (!res.ok || !res.data) throw new Error('fail');
    const listId = res.data.listId;
    expect(listId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(m.listInsert).toHaveBeenCalledWith({ id: listId, menu_id: 'menu-1' });
    expect(m.filesInsert).toHaveBeenCalledTimes(1);
    expect(m.filesInsert.mock.calls[0][0]).toEqual([
      {
        list_id: listId,
        sort: 1,
        bucket: 'media',
        path: path(2),
        kind: 'IMAGE',
        width: 1200,
        height: 854,
        bytes: 10,
        original_name: '2.webp',
        alt: null,
      },
      expect.objectContaining({ sort: 2, path: path(1) }),
    ]);
  });

  it('파일이 없으면 빈 묶음만', async () => {
    expect(await writeFileList(client, 'bulletin', [])).toMatchObject({ ok: true });
    expect(m.filesInsert).not.toHaveBeenCalled();
  });

  it('메뉴가 없으면 NOT_FOUND, DB 가 막으면 그 오류(원문은 숨김)', async () => {
    m.menu = null;
    expect(await writeFileList(client, 'bulletin', [])).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
    m.menu = { id: 'menu-1' };
    m.filesInsert.mockResolvedValue({ error: { code: '42501', message: 'rls' } });
    expect(await writeFileList(client, 'bulletin', [item(1)])).toMatchObject({
      ok: false,
      error: { code: 'NO_PERMISSION' },
    });
  });
});

describe('menuIdOnce — 한 저장에서 메뉴 id 를 한 번만 찾는다', () => {
  it('여러 번(동시에) 불러도 메뉴를 한 번만 읽는다', async () => {
    const menuId = menuIdOnce(client, 'departments');
    expect(await Promise.all([menuId(), menuId()])).toEqual(['menu-1', 'menu-1']);
    expect(m.reads.menus).toBe(1);
  });

  it('넘겨받은 찾기로 여러 묶음을 써도 메뉴는 한 번', async () => {
    const menuId = menuIdOnce(client, 'departments');
    await Promise.all([
      writeFileList(client, menuId, [item(1)]),
      writeFileList(client, menuId, [item(2)]),
      keepFileList(client, menuId, [item(3)], null),
    ]);
    expect(m.reads.menus).toBe(1);
    expect(m.listInsert).toHaveBeenCalledTimes(3);
  });
});

describe('copyFileList', () => {
  it('원래 묶음의 줄을 같은 Storage 파일을 가리키는 새 묶음으로 복사한다(복제) — 한 번 읽어서', async () => {
    m.sourceList = {
      menu_id: 'menu-src',
      files: [
        {
          path: path(1),
          kind: 'IMAGE',
          width: 1200,
          height: 854,
          bytes: 10,
          original_name: '1.webp',
          alt: null,
          variants: null,
        },
      ],
    };
    const res = await copyFileList(client, OLD);
    if (!res.ok || !res.data) throw new Error('fail');
    expect(res.data.listId).not.toBe(OLD);
    expect(m.listInsert).toHaveBeenCalledWith({ id: res.data.listId, menu_id: 'menu-src' });
    expect(m.filesInsert.mock.calls[0][0]).toEqual([
      expect.objectContaining({
        list_id: res.data.listId,
        sort: 1,
        path: path(1),
        original_name: '1.webp',
      }),
    ]);
    expect(m.reads).toEqual({ file_lists: 1 });
  });

  it('원래 묶음이 안 보이면 NOT_FOUND', async () => {
    m.sourceList = null;
    expect(await copyFileList(client, OLD)).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
  });
});

describe('keepFileList — 지금 묶음과 같으면(경로 · 설명 · 순서) 새로 만들지 않고 그 묶음을 그대로', () => {
  const CURRENT = '0190a0b0-0000-7000-8000-0000000000aa';
  it('같으면 지금 묶음 id 를 돌려주고 아무것도 쓰지 않는다(이력에 «사진» 이 바뀐 것으로 남지 않게)', async () => {
    m.source = [
      { path: path(2), alt: null },
      { path: path(1), alt: null },
    ];
    const res = await keepFileList(client, 'bulletin', [item(2), item(1)], CURRENT);
    expect(res).toEqual({ ok: true, data: { listId: CURRENT } });
    expect(m.listInsert).not.toHaveBeenCalled();
    expect(m.filesInsert).not.toHaveBeenCalled();
  });
  it('순서 · 설명 · 파일이 하나라도 다르거나 지금 묶음이 없으면 새 묶음', async () => {
    m.source = [
      { path: path(1), alt: null },
      { path: path(2), alt: null },
    ];
    const swapped = await keepFileList(client, 'bulletin', [item(2), item(1)], CURRENT);
    expect(swapped.ok && swapped.data?.listId).not.toBe(CURRENT);
    m.source = [{ path: path(2), alt: '예배' }];
    const alt = await keepFileList(client, 'bulletin', [item(2)], CURRENT);
    expect(alt.ok && alt.data?.listId).not.toBe(CURRENT);
    const none = await keepFileList(client, 'bulletin', [item(2)], null);
    expect(none.ok && none.data?.listId).not.toBe(CURRENT);
    expect(m.listInsert).toHaveBeenCalledTimes(3);
  });
});
