import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  loadVideoRows,
  previewPlaylist,
  refreshChannelPlaylists,
  saveVideoCategories,
} from './worshipVideoActions';

const MENU = '0190a0b0-0000-7000-8000-000000000001';
const CAT = '0190a0b0-0000-7000-8000-000000000002';
const PL = 'PLE3XUsm60vXReuAeLlqN54aIFNDyQl8yZ';
const PL2 = 'PLE3XUsm60vXQS7HcbZ2unTf-nZfjLWXsQ';

const m = vi.hoisted(() => ({
  perms: new Set<string>(['worship-videos:UPDATE']),
  rpc: vi.fn(),
  path: '/worship/friday' as string | null,
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
  after: vi.fn(),
  syncNow: vi.fn(),
  syncChannel: vi.fn(),
  head: vi.fn(),
  pages: [] as unknown[][],
  rowsQuery: () => {
    const q: Record<string, unknown> = {};
    for (const k of ['select', 'eq', 'order']) q[k] = () => q;
    q.range = async (from: number) => ({ data: m.pages[from / 1000] ?? [], error: null });
    return q;
  },
}));

vi.mock('next/cache', () => ({ updateTag: m.updateTag, revalidatePath: m.revalidatePath }));
vi.mock('next/server', () => ({ after: m.after }));
vi.mock('../server/adminContext.server', () => ({
  actionPermission: vi.fn(async (menu: string, action: string) =>
    m.perms.has(`${menu}:${action}`) ? { user: { id: 'u' } } : null
  ),
  NO_PERMISSION: { ok: false, error: { code: 'NO_PERMISSION', message: '권한이 없습니다.' } },
}));
vi.mock('@/shared/api/supabase/serverClient.server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    rpc: m.rpc,
    from: (t: string) =>
      t === 'youtube_videos'
        ? m.rowsQuery()
        : t === 'video_categories'
          ? {
              select: () => ({
                eq: async () => ({
                  data: [
                    { sort: 20, video_playlists: [{ playlist_id: PL2, sort: 10 }] },
                    {
                      sort: 10,
                      video_playlists: [
                        { playlist_id: PL2, sort: 20 },
                        { playlist_id: PL, sort: 10 },
                      ],
                    },
                  ],
                  error: null,
                }),
              }),
            }
          : {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({ data: m.path ? { path: m.path } : null }),
                }),
              }),
            },
  })),
}));
vi.mock('@/shared/api/supabase/adminClient.server', () => ({
  createSupabaseAdminClient: () => 'service-db',
}));
vi.mock('@/domains/worship-video/api/youtubeSync.server', () => ({
  syncVideoPageNow: m.syncNow,
  syncChannelPlaylists: m.syncChannel,
}));
vi.mock('@/domains/worship-video/api/youtubePlaylist.server', () => ({
  fetchPlaylistHead: m.head,
}));

const input = {
  menuId: MENU,
  seen: [{ id: CAT, name: '금요 생수의 강', playlists: [PL] }],
  categories: [
    { id: CAT, name: ' 금요 생수의 강 ', playlists: [PL, PL2] },
    { id: null, name: '월삭예배', playlists: [PL2] },
  ],
};

beforeEach(() => {
  m.perms = new Set(['worship-videos:UPDATE']);
  m.path = '/worship/friday';
  m.rpc.mockResolvedValue({ data: true, error: null });
});
afterEach(() => vi.clearAllMocks());

describe('saveVideoCategories — 예배 영상 › 분류의 카테고리 저장', () => {
  it('카테고리를 한 번에 저장하고, 그 분류의 영상 캐시를 지우고, 응답 뒤 재생목록을 받는다', async () => {
    const res = await saveVideoCategories(input);
    expect(res).toMatchObject({ ok: true, message: '저장했습니다.' });
    expect(m.rpc).toHaveBeenCalledWith('save_video_categories', {
      p_menu: MENU,
      p_seen: input.seen,
      p_categories: [
        { id: CAT, name: '금요 생수의 강', playlists: [PL, PL2] },
        { id: null, name: '월삭예배', playlists: [PL2] },
      ],
    });
    expect(m.updateTag).toHaveBeenCalledWith('video-page-friday');
    // 재생목록이 생기거나 없어지면 홈페이지 메뉴에 보이고 안 보인다
    expect(m.updateTag).toHaveBeenCalledWith('site-menus');
    expect(m.revalidatePath).toHaveBeenCalledWith('/admin/worship-videos', 'layout');
    expect(m.after).toHaveBeenCalledOnce();
    await m.after.mock.calls[0][0]();
    // 받을 재생목록은 그때 DB 에서 — 카테고리 · 재생목록 순서대로, 겹치지 않게 한 번씩
    expect(m.syncNow).toHaveBeenCalledWith('friday', [PL, PL2]);
  });

  it('그사이 다른 사람이 저장했으면(DB false) 충돌 — 캐시 · 받기 없음', async () => {
    m.rpc.mockResolvedValue({ data: false, error: null });
    const res = await saveVideoCategories(input);
    expect(res).toMatchObject({ ok: false, error: { code: 'CONFLICT' } });
    expect(m.updateTag).not.toHaveBeenCalled();
    expect(m.after).not.toHaveBeenCalled();
  });

  it('수정 권한이 없으면 DB 를 부르지 않는다', async () => {
    m.perms = new Set(['worship-videos:READ']);
    expect(await saveVideoCategories(input)).toMatchObject({
      ok: false,
      error: { code: 'NO_PERMISSION' },
    });
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it('잘못된 값(같은 이름 두 번)은 DB 를 부르지 않는다', async () => {
    const res = await saveVideoCategories({
      ...input,
      categories: [
        { id: null, name: '가', playlists: [] },
        { id: null, name: '가', playlists: [] },
      ],
    });
    expect(res.ok).toBe(false);
    expect(m.rpc).not.toHaveBeenCalled();
  });
});

describe('refreshChannelPlaylists — [새로 고침] 채널 재생목록 다시 받기', () => {
  it('서버 전용 키로 받아 넣고 받은 수를 알린다', async () => {
    m.syncChannel.mockResolvedValue(12);
    const res = await refreshChannelPlaylists();
    expect(m.syncChannel).toHaveBeenCalledWith('service-db');
    expect(res).toMatchObject({ ok: true, message: '재생목록 12개를 받았습니다.' });
    expect(m.revalidatePath).toHaveBeenCalledWith('/admin/worship-videos', 'layout');
  });

  it('유튜브 실패는 오류 결과로', async () => {
    m.syncChannel.mockRejectedValue(new Error('quota'));
    expect((await refreshChannelPlaylists()).ok).toBe(false);
  });

  it('수정 권한이 없으면 받지 않는다', async () => {
    m.perms = new Set();
    expect((await refreshChannelPlaylists()).ok).toBe(false);
    expect(m.syncChannel).not.toHaveBeenCalled();
  });
});

describe('loadVideoRows — [미리보기] 틀이 그 분류의 받아 둔 영상을 모두 읽는다', () => {
  it('1,000줄씩 끝까지', async () => {
    m.perms = new Set(['worship-videos:READ']);
    m.pages = [Array.from({ length: 1000 }, () => ({ video_id: 'v' })), [{ video_id: 'w' }]];
    expect(await loadVideoRows('friday')).toHaveLength(1001);
  });

  it('조회 권한이 없거나 모양이 아닌 이름이면 빈 목록', async () => {
    m.pages = [[{ video_id: 'v' }]];
    expect(await loadVideoRows('Friday!')).toEqual([]);
    m.perms = new Set();
    expect(await loadVideoRows('friday')).toEqual([]);
  });
});

describe('previewPlaylist — 넣은 재생목록의 최근 영상(미리보기)', () => {
  it('앞 한 쪽을 미리보기 줄로(그 재생목록 하나에 든 영상)', async () => {
    m.head.mockResolvedValue([
      { video_id: 'abcdefghijk', title: 't', thumbnail: 'x', published_at: null, playlist_id: PL },
    ]);
    expect(await previewPlaylist(PL)).toEqual([
      {
        video_id: 'abcdefghijk',
        title: 't',
        thumbnail: 'x',
        published_at: null,
        playlist_ids: [PL],
      },
    ]);
  });

  it('모양이 아닌 id · 권한 없음 · 유튜브 실패는 빈 목록', async () => {
    expect(await previewPlaylist('없음')).toEqual([]);
    m.head.mockRejectedValue(new Error('x'));
    expect(await previewPlaylist(PL)).toEqual([]);
    m.perms = new Set();
    expect(await previewPlaylist(PL)).toEqual([]);
  });
});
