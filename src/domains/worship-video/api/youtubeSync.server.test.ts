import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const m = vi.hoisted(() => ({
  rows: vi.fn(),
  counts: vi.fn(),
  channel: vi.fn(),
  client: null as unknown,
}));
vi.mock('./youtubePlaylist.server', () => ({
  fetchPlaylistRows: m.rows,
  fetchPlaylistCounts: m.counts,
  fetchChannelPlaylists: m.channel,
}));
vi.mock('@/shared/api/supabase/adminClient.server', () => ({
  createSupabaseAdminClient: () => m.client,
}));

import { CHANNEL_ID } from '@/domains/home/data/homeVideo';

import {
  playlistsChanged,
  syncAllVideoPages,
  syncChannelPlaylists,
  syncVideoPage,
  syncVideoPageIfDue,
  syncVideoPageNow,
} from './youtubeSync.server';

const ROW = {
  video_id: 'aaaaaaaaaaa',
  position: 0,
  title: 't',
  description: '',
  published_at: null,
  added_at: null,
  thumbnail: 'h',
  poster: 'x',
};

type Saved = { counts?: Record<string, number> };

/** 가짜 DB — rpc(차례 잡기 · 바꾸기), 지난 받기 기록(youtube_sync), 받아 둔 줄(youtube_videos), 분류 목록(menus) */
const fakeDb = (
  claim = true,
  saved: Saved = {},
  menus: unknown[] = [],
  channelError: null | { message: string } = null
) => {
  const rpc = vi.fn(async (name: string) =>
    name === 'claim_youtube_sync'
      ? { data: claim, error: null }
      : name === 'replace_channel_playlists'
        ? { data: channelError ? null : 1, error: channelError }
        : { data: 1, error: null as null | { message: string } }
  );
  const updates: unknown[] = [];
  const from = (table: string) => {
    const result =
      table === 'youtube_sync'
        ? { data: saved.counts ? { item_counts: saved.counts } : null, error: null }
        : { data: menus, error: null };
    const c = {
      select: () => c,
      eq: () => c,
      update: (v: unknown) => (updates.push(v), c),
      maybeSingle: async () => result,
      then: (ok: (v: unknown) => unknown) => Promise.resolve(result).then(ok),
    };
    return c;
  };
  return { rpc, from, updates };
};

beforeEach(() => {
  m.rows.mockReset().mockResolvedValue([ROW]);
  m.counts.mockReset().mockResolvedValue(new Map([['PL-A', 1]]));
  m.channel
    .mockReset()
    .mockResolvedValue([{ id: 'PL-A', title: '주일 예배 설교', count: 171, thumbnail: 't' }]);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('playlistsChanged — 다시 받을지(바뀌면 그 분류의 재생목록을 모두)', () => {
  const counts = new Map([
    ['PL-A', 10],
    ['PL-B', 5],
  ]);

  it('영상 수가 지난번과 모두 같으면 받지 않는다', () => {
    expect(playlistsChanged(['PL-A', 'PL-B'], counts, { 'PL-A': 10, 'PL-B': 5 }, false)).toBe(
      false
    );
  });

  it('하나라도 수가 다르거나 · 처음 보거나 · 수를 모르면 받는다', () => {
    expect(playlistsChanged(['PL-A', 'PL-B'], counts, { 'PL-A': 10, 'PL-B': 4 }, false)).toBe(true);
    expect(playlistsChanged(['PL-A', 'PL-B'], counts, { 'PL-A': 10 }, false)).toBe(true);
    expect(playlistsChanged(['PL-A', 'PL-C'], counts, { 'PL-A': 10, 'PL-C': 1 }, false)).toBe(true);
  });

  it('연결을 뺀 재생목록이 지난번 기록에 있으면 받는다 — 그 영상이 페이지에 남지 않게', () => {
    expect(playlistsChanged(['PL-A'], counts, { 'PL-A': 10, 'PL-B': 5 }, false)).toBe(true);
  });

  it('전부 받기(예약 작업 · 관리자 저장)면 늘', () => {
    expect(playlistsChanged(['PL-A', 'PL-B'], counts, { 'PL-A': 10, 'PL-B': 5 }, true)).toBe(true);
  });
});

describe('syncVideoPage', () => {
  it('차례를 잡으면 영상 수를 묻고, 바뀐 재생목록을 받아 그 페이지의 줄을 바꾼다(재생목록 칸 · 영상 수와 함께)', async () => {
    const db = fakeDb();
    expect(await syncVideoPage(db as never, 'sunday', ['PL-A'], '10 minutes')).toEqual({
      status: 'synced',
      count: 1,
    });
    expect(db.rpc).toHaveBeenNthCalledWith(1, 'claim_youtube_sync', {
      p_page: 'sunday',
      p_every: '10 minutes',
    });
    expect(m.counts).toHaveBeenCalledWith(['PL-A']);
    expect(m.rows).toHaveBeenCalledWith(['PL-A']);
    expect(db.rpc).toHaveBeenNthCalledWith(2, 'replace_youtube_videos', {
      p_page: 'sunday',
      p_rows: [{ ...ROW, playlist_id: 'PL-A' }],
      p_counts: { 'PL-A': 1 },
    });
  });

  it('하나라도 바뀌면 연결한 재생목록을 모두 받아 합친다 — 순서는 재생목록 순서대로 다시 매긴다', async () => {
    m.counts.mockResolvedValue(
      new Map([
        ['PL-A', 1],
        ['PL-B', 3],
      ])
    );
    const b = { ...ROW, video_id: 'bbbbbbbbbbb' };
    m.rows.mockImplementation(async ([id]: string[]) => (id === 'PL-A' ? [ROW] : [b]));
    const db = fakeDb(true, { counts: { 'PL-A': 1, 'PL-B': 2 } });
    // count = 그 페이지에 쓴 줄 수
    expect(await syncVideoPage(db as never, 'friday', ['PL-A', 'PL-B'], '10 minutes')).toEqual({
      status: 'synced',
      count: 2,
    });
    expect(m.rows).toHaveBeenCalledTimes(2);
    expect(db.rpc).toHaveBeenNthCalledWith(2, 'replace_youtube_videos', {
      p_page: 'friday',
      p_rows: [
        { ...ROW, playlist_id: 'PL-A', position: 0 },
        { ...b, playlist_id: 'PL-B', position: 1 },
      ],
      p_counts: { 'PL-A': 1, 'PL-B': 3 },
    });
  });

  it('영상 수가 모두 그대로면 받지 않고 받은 때만 남긴다', async () => {
    const same = fakeDb(true, { counts: { 'PL-A': 1 } });
    expect(await syncVideoPage(same as never, 'friday', ['PL-A'], '10 minutes')).toEqual({
      status: 'unchanged',
    });
    expect(m.rows).not.toHaveBeenCalled();
    expect(same.rpc).toHaveBeenCalledTimes(1);
    expect(same.updates).toHaveLength(1);
  });

  it('연결한 재생목록이 없으면 받지 않고 실패로', async () => {
    const db = fakeDb();
    expect(await syncVideoPage(db as never, 'sunday', [], '10 minutes')).toMatchObject({
      status: 'failed',
    });
    expect(m.counts).not.toHaveBeenCalled();
  });

  it('재생목록이 0편으로 오면 바꾸지 않고 실패로(실수로 비웠거나 응답이 이상할 때 사이트 목록이 지워지지 않게)', async () => {
    const db = fakeDb();
    m.rows.mockResolvedValue([]);
    expect(await syncVideoPage(db as never, 'sunday', ['PL-A'], '10 minutes')).toMatchObject({
      status: 'failed',
    });
    expect(db.rpc).toHaveBeenCalledTimes(1);
  });

  it('10분 안에 받았거나 다른 곳이 받는 중이면 유튜브를 부르지 않는다', async () => {
    const db = fakeDb(false);
    expect(await syncVideoPage(db as never, 'sunday', ['PL-A'], '10 minutes')).toEqual({
      status: 'skipped',
    });
    expect(m.counts).not.toHaveBeenCalled();
    expect(m.rows).not.toHaveBeenCalled();
  });

  it('유튜브를 받다가 실패하면 줄을 바꾸지 않는다(반쪽 목록으로 지우지 않게) — 실패를 알린다', async () => {
    const db = fakeDb();
    const error = new Error('quota');
    m.rows.mockRejectedValue(error);
    expect(await syncVideoPage(db as never, 'sunday', ['PL-A'], '10 minutes')).toEqual({
      status: 'failed',
      error,
    });
    expect(db.rpc).toHaveBeenCalledTimes(1);
  });
});

describe('syncVideoPageIfDue — 영상 페이지가 다시 그려질 때', () => {
  beforeEach(() => {
    vi.stubEnv('PRODUCTION_WRITES', 'on');
  });

  it('10분 간격으로, 서버 전용 키로', async () => {
    const db = fakeDb();
    m.client = db;
    expect(await syncVideoPageIfDue('sunday', ['PL-A'])).toMatchObject({ status: 'synced' });
    expect(db.rpc).toHaveBeenCalledWith('claim_youtube_sync', {
      p_page: 'sunday',
      p_every: '10 minutes',
    });
  });

  it('운영 표시가 없으면(preview 배포) 받지 않는다 — 운영 DB 를 같이 보므로 브랜치의 설정 · 코드로 운영 영상 줄을 바꾸지 않게', async () => {
    m.client = fakeDb();
    vi.stubEnv('PRODUCTION_WRITES', '');
    expect(await syncVideoPageIfDue('sunday', ['PL-A'])).toEqual({ status: 'skipped' });
    expect((m.client as ReturnType<typeof fakeDb>).rpc).not.toHaveBeenCalled();
  });

  it('빌드 중에는 받지 않는다 — 빌드는 fetch 를 몰래 캐시해(worker 끼리 공유) 차례 잡기 · 바꾸기가 실제로 돌지 않을 수 있다', async () => {
    m.client = fakeDb();
    vi.stubEnv('NEXT_PHASE', 'phase-production-build');
    expect(await syncVideoPageIfDue('sunday', ['PL-A'])).toEqual({ status: 'skipped' });
    expect((m.client as ReturnType<typeof fakeDb>).rpc).not.toHaveBeenCalled();
  });

  it('운영 키로 띄운 로컬 서버는 받지 않는다 — 허용 목록', async () => {
    m.client = fakeDb();
    vi.stubEnv('PRODUCTION_WRITES', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abcdefghijklmnopqrst.supabase.co');
    expect(await syncVideoPageIfDue('sunday', ['PL-A'])).toEqual({ status: 'skipped' });
  });

  it('로컬 개발(로컬 DB)은 받는다', async () => {
    m.client = fakeDb();
    vi.stubEnv('PRODUCTION_WRITES', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
    expect(await syncVideoPageIfDue('sunday', ['PL-A'])).toMatchObject({ status: 'synced' });
  });

  it('서버 설정(만능 키)이 없으면 받지 않는다 — 개발 서버 · 시험', async () => {
    m.client = null;
    expect(await syncVideoPageIfDue('sunday', ['PL-A'])).toEqual({ status: 'skipped' });
    expect(m.rows).not.toHaveBeenCalled();
  });
});

describe('syncVideoPageNow — 관리자가 분류를 저장한 직후', () => {
  it('간격과 상관없이 연결한 재생목록을 모두 받는다', async () => {
    vi.stubEnv('PRODUCTION_WRITES', 'on');
    const db = fakeDb(true, { counts: { 'PL-A': 1 } });
    m.client = db;
    expect(await syncVideoPageNow('dawn', ['PL-A'])).toMatchObject({ status: 'synced' });
    expect(db.rpc).toHaveBeenCalledWith('claim_youtube_sync', { p_page: 'dawn', p_every: '0' });
    expect(m.rows).toHaveBeenCalledWith(['PL-A']);
  });
});

describe('syncAllVideoPages — 하루 한 번 예약 작업', () => {
  it('켜진 영상 분류를 모두, 카테고리의 재생목록 전부를 받는다 — 한 페이지가 실패해도 다음 페이지는 받는다', async () => {
    const db = fakeDb(true, {}, [
      {
        path: '/worship/sunday',
        video_categories: [{ sort: 10, video_playlists: [{ playlist_id: 'PL-A', sort: 10 }] }],
      },
      {
        path: '/worship/friday',
        video_categories: [
          { sort: 20, video_playlists: [{ playlist_id: 'PL-C', sort: 10 }] },
          { sort: 10, video_playlists: [{ playlist_id: 'PL-B', sort: 10 }] },
        ],
      },
    ]);
    m.counts.mockResolvedValue(new Map());
    m.rows.mockRejectedValueOnce(new Error('down')).mockResolvedValue([ROW]);
    expect(await syncAllVideoPages(db as never)).toEqual({ sunday: 'failed', friday: 'synced' });
    expect(db.rpc).toHaveBeenCalledWith('claim_youtube_sync', { p_page: 'friday', p_every: '0' });
    expect(m.rows).toHaveBeenNthCalledWith(2, ['PL-B']);
    expect(m.rows).toHaveBeenNthCalledWith(3, ['PL-C']);
  });

  it('채널의 재생목록 목록도 한 번 새로 받는다 — 그것이 실패해도 영상 받기는 그대로', async () => {
    const menus = [
      {
        path: '/worship/sunday',
        video_categories: [{ sort: 10, video_playlists: [{ playlist_id: 'PL-A', sort: 10 }] }],
      },
    ];
    const db = fakeDb(true, {}, menus);
    expect(await syncAllVideoPages(db as never)).toEqual({ sunday: 'synced' });
    expect(m.channel).toHaveBeenCalledTimes(1);
    expect(db.rpc).toHaveBeenCalledWith('replace_channel_playlists', expect.anything());

    m.channel.mockRejectedValue(new Error('quota'));
    const db2 = fakeDb(true, {}, menus);
    expect(await syncAllVideoPages(db2 as never)).toEqual({ sunday: 'synced' });
    expect(db2.rpc).not.toHaveBeenCalledWith('replace_channel_playlists', expect.anything());
  });
});

describe('syncChannelPlaylists — 교회 채널의 재생목록(관리자 «재생목록 고르기» 가 읽는 사본)', () => {
  it('채널의 재생목록을 받아 채널 순서대로 통째로 바꾼다', async () => {
    m.channel.mockResolvedValue([
      { id: 'PL-A', title: '주일 예배 설교', count: 171, thumbnail: 'ta' },
      { id: 'PL-B', title: '새벽예배', count: 900, thumbnail: '' },
    ]);
    const db = fakeDb();
    expect(await syncChannelPlaylists(db as never)).toBe(2);
    expect(m.channel).toHaveBeenCalledWith(CHANNEL_ID);
    expect(db.rpc).toHaveBeenCalledWith('replace_channel_playlists', {
      p_rows: [
        { playlist_id: 'PL-A', title: '주일 예배 설교', item_count: 171, thumbnail: 'ta' },
        { playlist_id: 'PL-B', title: '새벽예배', item_count: 900, thumbnail: '' },
      ],
    });
  });

  it('유튜브 · DB 실패는 던진다(관리자 [새로 고침] 이 오류를 보인다) — 받은 것이 없으면 바꾸지 않는다', async () => {
    m.channel.mockRejectedValue(new Error('quota'));
    await expect(syncChannelPlaylists(fakeDb() as never)).rejects.toThrow('quota');

    m.channel.mockResolvedValue([]);
    const db = fakeDb();
    await expect(syncChannelPlaylists(db as never)).rejects.toThrow('재생목록');
    expect(db.rpc).not.toHaveBeenCalled();

    m.channel.mockResolvedValue([{ id: 'PL-A', title: 't', count: 1, thumbnail: '' }]);
    await expect(
      syncChannelPlaylists(fakeDb(true, {}, [], { message: 'down' }) as never)
    ).rejects.toThrow('down');
  });
});
