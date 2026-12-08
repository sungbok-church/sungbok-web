import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { loadAlbum, loadOtherAlbumTitles } from './album.server';

const ID = '0190a0b0-0000-7000-8000-0000000000b1';
const file = (sort: number) => ({
  path: `album/l/${sort}.webp`,
  kind: 'IMAGE',
  width: 700,
  height: 998,
  bytes: 9,
  original_name: `${sort}.webp`,
  alt: null,
  sort,
});
const clientWith = (data: unknown) => {
  const c = { eq: () => c, maybeSingle: async () => ({ data, error: null }) };
  return { from: () => ({ select: () => c }) } as never;
};

describe('loadAlbum', () => {
  it('한 건 — 주소 번호 · 분류 이름 · 그림(순서대로)', async () => {
    const a = await loadAlbum(
      clientWith({
        id: ID,
        slug: '1000',
        title: '여름성경학교',
        category_id: 'c1',
        categories: { label: '다음세대' },
        status: 'DRAFT',
        deleted_at: null,
        created_at: 'c',
        created_by: null,
        updated_at: 'u',
        updated_by: 'u1',
        file_lists: { files: [file(2), file(1)] },
      }),
      ID
    );
    expect(a).toMatchObject({
      id: ID,
      slug: '1000',
      title: '여름성경학교',
      categoryId: 'c1',
      categoryLabel: '다음세대',
      status: 'DRAFT',
      trashed: false,
    });
    expect(a?.images.map(i => i.originalName)).toEqual(['1.webp', '2.webp']);
  });
  it('없으면 null', async () => {
    expect(await loadAlbum(clientWith(null), ID)).toBeNull();
  });
  it('그림의 폭별 파일도 읽는다 — 수정해 저장할 때 빠지지 않게(2026-12-01)', async () => {
    let columns = '';
    const c = { eq: () => c, maybeSingle: async () => ({ data: null, error: null }) };
    await loadAlbum(
      {
        from: () => ({
          select: (cols: string) => {
            columns = cols;
            return c;
          },
        }),
      } as never,
      ID
    );
    expect(columns).toMatch(/files\([^)]*variants/);
  });
});

describe('loadOtherAlbumTitles — «올리기 전 확인» 이 쓰는 다른 앨범 제목', () => {
  const clientOf = (result: unknown) => {
    const limit = vi.fn(async () => result);
    const order = vi.fn(() => ({ limit }));
    const neq = vi.fn(() => ({ order }));
    const is = vi.fn(() => ({ neq, order }));
    return { client: { from: () => ({ select: () => ({ is }) }) } as never, is, neq, order, limit };
  };
  it('휴지통에 없는 앨범의 제목, 고치는 앨범은 뺀다', async () => {
    const { client, is, neq } = clientOf({ data: [{ title: '여름성경학교' }], error: null });
    expect(await loadOtherAlbumTitles(client, ID)).toEqual(['여름성경학교']);
    expect(is).toHaveBeenCalledWith('deleted_at', null);
    expect(neq).toHaveBeenCalledWith('id', ID);
  });
  it('최근 앨범부터 정해 둔 수까지만 — 서버의 한 번에 주는 줄 수(1000)에 아무 줄에서나 잘리지 않게', async () => {
    const { client, order, limit } = clientOf({ data: [], error: null });
    await loadOtherAlbumTitles(client);
    expect(order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(limit).toHaveBeenCalledWith(300);
  });
  it('읽지 못하면 null — 화면이 «같은 날 · 같은 제목» 을 맞음으로 잘못 보이지 않게', async () => {
    const { client } = clientOf({ data: null, error: { message: 'x' } });
    expect(await loadOtherAlbumTitles(client, ID)).toBeNull();
  });
});
