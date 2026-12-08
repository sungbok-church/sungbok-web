import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { loadBulletin, loadOtherBulletins } from './bulletin.server';

const ID = '0190a0b0-0000-7000-8000-0000000000b1';
const file = (sort: number) => ({
  path: `bulletin/l/${sort}.webp`,
  kind: 'IMAGE',
  width: 1200,
  height: 854,
  bytes: 9,
  original_name: `${sort}.webp`,
  alt: null,
  sort,
});

const clientWith = (data: unknown) => {
  const eq = vi.fn(() => ({ maybeSingle: async () => ({ data, error: null }) }));
  return { client: { from: () => ({ select: () => ({ eq }) }) } as never, eq };
};

describe('loadBulletin', () => {
  it('주보 한 호와 쪽(순서대로, 화면의 파일 모양으로)', async () => {
    const { client, eq } = clientWith({
      id: ID,
      date: '2026-11-29',
      status: 'PUBLISHED',
      deleted_at: null,
      created_at: 'c',
      created_by: 'u1',
      updated_at: 'u',
      updated_by: null,
      file_lists: { files: [file(2), file(1)] },
    });
    const b = await loadBulletin(client, ID);
    expect(eq).toHaveBeenCalledWith('id', ID);
    expect(b).toMatchObject({ id: ID, date: '2026-11-29', status: 'PUBLISHED', trashed: false });
    expect(b?.pages.map(p => p.originalName)).toEqual(['1.webp', '2.webp']);
    expect(b?.pages[0]).toEqual({
      path: 'bulletin/l/1.webp',
      kind: 'IMAGE',
      width: 1200,
      height: 854,
      bytes: 9,
      originalName: '1.webp',
      alt: null,
    });
  });

  it('없으면 null', async () => {
    expect(await loadBulletin(clientWith(null).client, ID)).toBeNull();
  });
  it('쪽의 폭별 파일도 읽는다 — 수정해 저장할 때 빠지지 않게(2026-12-01)', async () => {
    let columns = '';
    const eq = () => ({ maybeSingle: async () => ({ data: null, error: null }) });
    await loadBulletin(
      {
        from: () => ({
          select: (cols: string) => {
            columns = cols;
            return { eq };
          },
        }),
      } as never,
      ID
    );
    expect(columns).toMatch(/files\([^)]*variants/);
  });
});

describe('loadOtherBulletins — «올리기 전 확인» 이 쓰는 다른 주보의 날짜 · 장수', () => {
  const clientOf = (result: unknown) => {
    const limit = vi.fn(async () => result);
    const order = vi.fn(() => ({ limit }));
    const neq = vi.fn(() => ({ order }));
    const is = vi.fn(() => ({ neq, order }));
    return { client: { from: () => ({ select: () => ({ is }) }) } as never, is, neq, order, limit };
  };
  it('휴지통에 없는 주보를 날짜 · 장수로, 고치는 주보는 뺀다 — 다 받았으면 since 없음', async () => {
    const { client, is, neq, order, limit } = clientOf({
      data: [{ date: '2026-11-22', file_lists: { files: [{ count: 4 }] } }],
      error: null,
    });
    expect(await loadOtherBulletins(client, ID)).toEqual({
      list: [{ date: '2026-11-22', pages: 4 }],
      since: null,
    });
    expect(is).toHaveBeenCalledWith('deleted_at', null);
    expect(neq).toHaveBeenCalledWith('id', ID);
    // 최근 주보부터 정해 둔 수까지만(약 5년) — 서버의 한 번에 주는 줄 수(1000)에 아무 줄에서나 잘리지 않게
    expect(order).toHaveBeenCalledWith('date', { ascending: false });
    expect(limit).toHaveBeenCalledWith(260);
  });
  it('정해 둔 수가 다 차면 받은 것 중 가장 이른 날짜(since) — 그보다 이른 날은 화면이 «같은 날» 을 판단하지 않는다', async () => {
    const data = Array.from({ length: 260 }, (_, i) => ({
      date: `2026-${String(12 - Math.floor(i / 28)).padStart(2, '0')}-${String(28 - (i % 28)).padStart(2, '0')}`,
      file_lists: null,
    }));
    const { client } = clientOf({ data, error: null });
    const got = await loadOtherBulletins(client);
    expect(got?.list).toHaveLength(260);
    expect(got?.since).toBe(data.at(-1)?.date);
  });
  it('읽지 못하면 null — 화면이 «같은 날 · 같은 제목» 을 맞음으로 잘못 보이지 않게', async () => {
    const { client } = clientOf({ data: null, error: { message: 'x' } });
    expect(await loadOtherBulletins(client, ID)).toBeNull();
  });
});
