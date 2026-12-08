import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { loadChannelPlaylists, loadPreviewVideos, loadVideoSection } from './worshipVideos.server';

// 고르기 · 거르기 · 순서 · 범위를 받아 두기만 하고 마지막에 값을 돌려주는 가짜 DB
const chain = (result: (calls: { range?: [number, number] }) => unknown) => {
  const calls: { range?: [number, number] } = {};
  const q: Record<string, unknown> = {};
  for (const k of ['select', 'eq', 'like', 'order']) q[k] = () => q;
  q.range = (a: number, b: number) => ((calls.range = [a, b]), q);
  q.then = (ok: (v: unknown) => unknown) => Promise.resolve(result(calls)).then(ok);
  return q;
};
const client = (result: (calls: { range?: [number, number] }) => unknown) =>
  ({ from: () => chain(result) }) as never;

const stamp = (at: string, by: string | null = null) => ({ updated_at: at, updated_by: by });

const friday = {
  id: 'm1',
  path: '/worship/friday',
  label: null,
  default_label: '금요 생수의 강·월삭예배',
  created_at: '2026-12-01',
  is_locked: false,
  ...stamp('2026-12-01', 'a'),
  video_categories: [
    {
      id: 'c2',
      name: '월삭예배',
      sort: 20,
      ...stamp('2026-12-03', 'b'),
      video_playlists: [{ playlist_id: 'P3', sort: 10, ...stamp('2026-12-02') }],
    },
    {
      id: 'c1',
      name: '금요 생수의 강',
      sort: 10,
      ...stamp('2026-12-02'),
      video_playlists: [
        { playlist_id: 'P2', sort: 20, ...stamp('2026-12-02') },
        { playlist_id: 'P1', sort: 10, ...stamp('2026-12-04', 'c') },
      ],
    },
  ],
};

describe('loadVideoSection — 영문 주소로 분류 하나(카테고리 · 재생목록 순서대로)', () => {
  it('카테고리 · 재생목록을 순서대로, 수정 시각 · 사람은 가장 늦게 고친 줄', async () => {
    const s = await loadVideoSection(
      client(() => ({ data: [friday], error: null })),
      'friday'
    );
    expect(s).toEqual({
      id: 'm1',
      slug: 'friday',
      path: '/worship/friday',
      name: '금요 생수의 강·월삭예배',
      categories: [
        { id: 'c1', name: '금요 생수의 강', playlists: ['P1', 'P2'] },
        { id: 'c2', name: '월삭예배', playlists: ['P3'] },
      ],
      createdAt: '2026-12-01',
      updatedAt: '2026-12-04',
      updatedBy: 'c',
      // 분류 줄 자체(메뉴 관리 — 이름 · 지우기의 충돌 막기) · 잠김(홈이 가리키는 주일예배)
      menuUpdatedAt: '2026-12-01',
      locked: false,
    });
  });

  it('주소가 끝만 같은 다른 분류 · 모양이 아닌 주소는 null', async () => {
    const db = client(() => ({ data: [{ ...friday, path: '/worship/xfriday' }], error: null }));
    expect(await loadVideoSection(db, 'friday')).toBeNull();
    expect(await loadVideoSection(db, 'Friday!')).toBeNull();
  });

  it('분류 이름은 바꾼 이름이 먼저', async () => {
    const s = await loadVideoSection(
      client(() => ({ data: [{ ...friday, label: '금요예배' }], error: null })),
      'friday'
    );
    expect(s?.name).toBe('금요예배');
  });
});

describe('loadPreviewVideos — 받아 둔 영상을 1,000줄씩 끝까지', () => {
  it('꽉 찬 쪽이면 다음 쪽을 더 읽는다', async () => {
    const row = {
      video_id: 'v',
      playlist_ids: ['P1'],
      title: 't',
      thumbnail: 'x',
      published_at: null,
    };
    const rows = await loadPreviewVideos(
      client(({ range }) => ({
        data: Array.from({ length: range![0] === 0 ? 1000 : 3 }, () => row),
        error: null,
      })),
      'friday'
    );
    expect(rows).toHaveLength(1003);
  });

  it('첫 쪽에서 전체 줄 수를 받아 나머지 쪽은 한꺼번에 읽는다 — 순서는 쪽 순서대로', async () => {
    const all = Array.from({ length: 2500 }, (_, i) => ({
      video_id: `v${i}`,
      playlist_ids: [],
      title: 't',
      thumbnail: 'x',
      published_at: null,
    }));
    let pending = 0;
    let most = 0;
    const rows = await loadPreviewVideos(
      client(async ({ range }) => {
        pending += 1;
        most = Math.max(most, pending);
        await new Promise(r => setTimeout(r, 0));
        pending -= 1;
        return { data: all.slice(range![0], range![1] + 1), count: all.length, error: null };
      }),
      'friday'
    );
    expect(rows.map(r => r.video_id)).toEqual(all.map(r => r.video_id));
    expect(most).toBe(2);
  });

  it('읽는 사이 줄이 늘었으면(받기가 도는 중) 이어서 끝까지', async () => {
    const row = { video_id: 'v', playlist_ids: [], title: 't', thumbnail: 'x', published_at: null };
    const rows = await loadPreviewVideos(
      client(({ range }) => ({
        // 처음에는 2,000줄이라 했지만 둘째 쪽도 꽉 차고, 셋째 쪽에 5줄이 더 있다
        data: Array.from({ length: range![0] < 2000 ? 1000 : 5 }, () => row),
        count: 2000,
        error: null,
      })),
      'friday'
    );
    expect(rows).toHaveLength(2005);
  });
});

describe('loadChannelPlaylists — 채널 재생목록(DB 사본)', () => {
  it('고르기 모양으로, 받은 때는 가장 늦은 줄', async () => {
    const r = await loadChannelPlaylists(
      client(() => ({
        data: [
          {
            playlist_id: 'P1',
            title: '에스라 강해',
            item_count: 6,
            thumbnail: null,
            synced_at: '2026-12-04T01:00',
          },
          {
            playlist_id: 'P2',
            title: '월삭예배',
            item_count: 16,
            thumbnail: 't',
            synced_at: '2026-12-04T02:00',
          },
        ],
        error: null,
      }))
    );
    expect(r).toEqual({
      list: [
        { id: 'P1', title: '에스라 강해', count: 6, thumbnail: '' },
        { id: 'P2', title: '월삭예배', count: 16, thumbnail: 't' },
      ],
      syncedAt: '2026-12-04T02:00',
    });
  });

  it('한 번도 받지 않았으면 빈 목록 · null', async () => {
    expect(await loadChannelPlaylists(client(() => ({ data: [], error: null })))).toEqual({
      list: [],
      syncedAt: null,
    });
  });
});
