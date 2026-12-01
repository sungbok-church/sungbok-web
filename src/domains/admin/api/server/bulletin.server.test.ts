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
  it('휴지통에 없는 주보를 날짜 · 장수로, 고치는 주보는 뺀다', async () => {
    const neq = vi.fn(async () => ({
      data: [{ date: '2026-11-22', file_lists: { files: [{ count: 4 }] } }],
      error: null,
    }));
    const is = vi.fn(() => ({ neq, then: undefined }));
    const client = { from: () => ({ select: () => ({ is }) }) } as never;
    expect(await loadOtherBulletins(client, ID)).toEqual([{ date: '2026-11-22', pages: 4 }]);
    expect(is).toHaveBeenCalledWith('deleted_at', null);
    expect(neq).toHaveBeenCalledWith('id', ID);
  });
  it('읽지 못하면 null — 화면이 «같은 날 · 같은 제목» 을 맞음으로 잘못 보이지 않게', async () => {
    const neq = vi.fn(async () => ({ data: null, error: { message: 'x' } }));
    const client = { from: () => ({ select: () => ({ is: () => ({ neq }) }) }) } as never;
    expect(await loadOtherBulletins(client, ID)).toBeNull();
  });
});
