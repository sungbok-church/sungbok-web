import { beforeEach, describe, expect, it, vi } from 'vitest';

// 받기(동기화)와 DB 읽기는 가짜로 — 줄 → 설교 바꾸기(videoRows)는 실제 것을 쓴다
const sync = vi.hoisted(() => ({ ifDue: vi.fn() }));
vi.mock('./youtubeSync.server', () => ({ syncVideoPageIfDue: sync.ifDue }));
// 영상 분류 설정(menus · video_playlists — 관리자에서 연결, ADR 0034)과 받아 둔 줄(youtube_videos)
const db = vi.hoisted(() => ({
  menu: null as unknown,
  menuError: null as null | { message: string },
  rows: [] as unknown[],
  error: null as null | { message: string },
  calls: [] as [string, unknown][],
}));
vi.mock('@/shared/api/supabase/readClient.server', () => ({
  createSupabaseReadClient: () => ({
    from: (table: string) => {
      db.calls.push(['from', table]);
      const c = {
        select: () => c,
        eq: (col: string, v: unknown) => (db.calls.push([col, v]), c),
        maybeSingle: async () => ({ data: db.menuError ? null : db.menu, error: db.menuError }),
        order: (col: string) => (db.calls.push(['order', col]), c),
        // 1000줄씩 쪽으로 읽는다 — 시험은 db.rows 를 그 쪽만큼 잘라 준다
        range: async (from: number, to: number) => (
          db.calls.push(['range', [from, to]]),
          { data: db.error ? null : db.rows.slice(from, to + 1), error: db.error }
        ),
      };
      return c;
    },
  }),
}));
// 카테고리(관리자 순서 sort)마다 재생목록(sort) — DB 는 순서 없이 줄 수 있다
const SUNDAY_MENU = {
  video_categories: [
    {
      name: '둘째',
      sort: 20,
      video_playlists: [
        { playlist_id: 'PL-C', sort: 20 },
        { playlist_id: 'PL-B', sort: 10 },
      ],
    },
    {
      name: '주일예배',
      sort: 10,
      video_playlists: [
        // 두 카테고리에 같은 재생목록 — 받기는 한 번
        { playlist_id: 'PL-B', sort: 20 },
        { playlist_id: 'PL-A', sort: 10 },
      ],
    },
  ],
};
// 교회소식 영상(등록한 게시글)은 저장소에서 온다
const news = vi.hoisted(() => ({ videos: vi.fn() }));
vi.mock('@/domains/news/api/newsRepository', () => ({ newsRepository: news }));

import { cacheLife, cacheTag } from 'next/cache';

import { upstreamStatus } from '@/shared/api/upstreamStatus.server';

import {
  fetchCategoryOrder,
  fetchSermonDescription,
  fetchSermonLibrary,
} from './worshipVideo.server';

const row = (id: string, over: Record<string, unknown> = {}) => ({
  video_id: id,
  position: 0,
  title: `시리즈 1 | 제목 ${id} | 요한복음 3:16 | 이요셉 목사`,
  description: '2026년 10월 25일 성복교회 주일예배\n\n본문 내용',
  published_at: '2026-10-26T03:00:00Z',
  added_at: null,
  thumbnail: `h/${id}`,
  poster: `x/${id}`,
  playlist_ids: ['PL-A'],
  ...over,
});

beforeEach(() => {
  sync.ifDue.mockReset().mockResolvedValue({ status: 'skipped' });
  db.menu = SUNDAY_MENU;
  db.menuError = null;
  db.rows = [];
  db.error = null;
  db.calls = [];
});

describe('fetchSermonLibrary — 예배 페이지는 받아 둔 사본(DB)에서', () => {
  it('분류 설정을 읽고, 받을 때가 됐으면 카테고리의 재생목록(카테고리 · 재생목록 순서, 겹치면 한 번)을 받고, 그 페이지의 줄을 읽어 설교 목록으로', async () => {
    db.rows = [row('a')];
    const [a] = await fetchSermonLibrary('sunday');
    expect(sync.ifDue).toHaveBeenCalledWith('sunday', ['PL-A', 'PL-B', 'PL-C']);
    expect(db.calls).toEqual([
      ['from', 'menus'],
      ['kind', 'VIDEO'],
      ['path', '/worship/sunday'],
      ['from', 'youtube_videos'],
      ['page', 'sunday'],
      ['order', 'position'],
      ['order', 'video_id'],
      ['range', [0, 999]],
    ]);
    // 묶음은 카테고리(PL-A → «주일예배»), 제목의 «시리즈 1» 은 표시로 남는다
    expect(a).toMatchObject({
      id: 'a',
      series: '주일예배',
      categories: ['주일예배'],
      occasion: '시리즈 1편',
      date: '2026-10-25',
      poster: 'x/a',
    });
  });

  it('유튜브를 못 받아도(쿼터 소진 등) DB 의 마지막 목록을 그대로 쓴다', async () => {
    sync.ifDue.mockResolvedValue({ status: 'failed', error: new Error('quota') });
    db.rows = [row('a')];
    expect((await fetchSermonLibrary('sunday')).map(s => s.id)).toEqual(['a']);
  });

  it('한 번도 받지 못해 DB 가 비었으면 빈 목록이 아니라 실패(운영에서는 직전 페이지 유지)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('quota');
    sync.ifDue.mockResolvedValue({ status: 'failed', error });
    await expect(fetchSermonLibrary('sunday')).rejects.toThrow('유튜브에서도 받지 못했습니다');
  });

  it('DB 가 비었는데 지금 받지 않았으면(다른 곳이 받는 중 · 설정 없음) 빈 목록이 아니라 «잠시 뒤 풀릴» 실패 — 5초 캐시 · 화면이 다시 시도(503)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    sync.ifDue.mockResolvedValue({ status: 'skipped' });
    vi.mocked(cacheLife).mockClear();
    const error = await fetchSermonLibrary('sunday').catch(e => e);
    expect(upstreamStatus(error)).toBe(503);
    expect(vi.mocked(cacheLife)).toHaveBeenCalledWith({ stale: 30, revalidate: 5 });
  });

  it('1000줄이 넘는 분류도 끝까지 읽는다(한 번에 1000줄까지 — 쪽으로 나눠)', async () => {
    db.rows = Array.from({ length: 1001 }, (_, i) => row(`v${String(i).padStart(10, '0')}`));
    expect(await fetchSermonLibrary('sunday')).toHaveLength(1001);
    expect(db.calls.filter(c => c[0] === 'range')).toEqual([
      ['range', [0, 999]],
      ['range', [1000, 1999]],
    ]);
  });

  it('카테고리를 따른다 — 영상이 든 재생목록의 카테고리 모두(관리자 순서), 묶음은 첫 카테고리. 어느 카테고리에도 없는 영상은 뺀다', async () => {
    db.rows = [
      row('a', { playlist_ids: ['PL-B'] }),
      row('b', { playlist_ids: ['PL-C'] }),
      row('c', { playlist_ids: ['PL-GONE'] }),
    ];
    const list = await fetchSermonLibrary('sunday');
    expect(list.map(s => [s.id, s.series, s.categories])).toEqual([
      ['a', '주일예배', ['주일예배', '둘째']],
      ['b', '둘째', ['둘째']],
    ]);
  });

  it('카테고리 순서(이름) — 목록 칩을 관리자 순서로 그린다. 교회소식 · 없는 분류는 빈 목록', async () => {
    db.rows = [row('a')];
    expect(await fetchCategoryOrder('sunday')).toEqual(['주일예배', '둘째']);
    db.menu = null;
    expect(await fetchCategoryOrder('gone')).toEqual([]);
  });

  it('카테고리가 없거나 재생목록이 하나도 없는 분류는 받지 않고 빈 목록', async () => {
    db.menu = { video_categories: [{ name: '빈', sort: 10, video_playlists: [] }] };
    expect(await fetchSermonLibrary('empty')).toEqual([]);
    expect(sync.ifDue).not.toHaveBeenCalled();
    expect(db.calls).not.toContainEqual(['from', 'youtube_videos']);
  });

  it('없는 분류면 유튜브 · 영상 줄을 부르지 않고 빈 목록', async () => {
    db.menu = null;
    expect(await fetchSermonLibrary('gone')).toEqual([]);
    expect(sync.ifDue).not.toHaveBeenCalled();
    expect(db.calls).not.toContainEqual(['from', 'youtube_videos']);
  });

  it('분류 설정을 못 읽으면 실패', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    db.menuError = { message: 'down' };
    await expect(fetchSermonLibrary('sunday')).rejects.toThrow('영상 분류를 읽지 못했습니다');
  });

  it('DB 를 못 읽으면 실패', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    db.error = { message: 'down' };
    await expect(fetchSermonLibrary('sunday')).rejects.toThrow('영상을 읽지 못했습니다');
  });
});

describe('fetchSermonDescription', () => {
  it('설명 본문을 준다 — 설교일 줄은 뺀 것. 목록에 없는 id 는 null', async () => {
    db.rows = [
      row('a', { description: '2026년 10월 25일 주일예배\n\n[사도행전 강해 66]\n#성복교회' }),
    ];
    await expect(fetchSermonDescription('sunday', 'a')).resolves.toBe(
      '[사도행전 강해 66]\n#성복교회'
    );
    await expect(fetchSermonDescription('sunday', 'nope')).resolves.toBeNull();
  });
});

describe('교회소식 영상(주일광고·성복의 뜰) — 등록한 게시글에서', () => {
  const post = (videoId: string, date: string, description?: string) => ({
    id: `p-${videoId}`,
    status: 'published',
    feed: 'announcements',
    title: `${date} 주일 광고`,
    category: '주일광고',
    date,
    dateFrom: 'event',
    videoId,
    thumbnail: `t/${videoId}`,
    poster: `p/${videoId}`,
    ...(description !== undefined && { description }),
  });
  beforeEach(() => {
    news.videos
      .mockReset()
      .mockResolvedValue([post('new', '2026-10-25', '광고 내용'), post('old', '2026-10-18')]);
  });

  it('저장소의 공개 게시글을 영상 목록으로 — 유튜브를 부르지 않는다', async () => {
    const list = await fetchSermonLibrary('announcements');
    expect(news.videos).toHaveBeenCalledWith('announcements');
    expect(list.map(x => x.id)).toEqual(['new', 'old']);
    expect(list[0]).toMatchObject({ series: '주일광고', date: '2026-10-25', dateFrom: 'sermon' });
    expect(sync.ifDue).not.toHaveBeenCalled();
    expect(await fetchCategoryOrder('announcements')).toEqual([]);
  });

  it('설명 글 — 적어 둔 글, 없으면 빈 글. 목록에 없는 영상은 null', async () => {
    expect(await fetchSermonDescription('announcements', 'new')).toBe('광고 내용');
    expect(await fetchSermonDescription('announcements', 'old')).toBe('');
    expect(await fetchSermonDescription('announcements', 'nope')).toBeNull();
    expect(sync.ifDue).not.toHaveBeenCalled();
  });

  it('같은 영상을 두 번 등록했으면 목록도 설명도 앞의 글 것을 쓴다', async () => {
    news.videos.mockResolvedValue([
      post('same', '2026-10-25', '앞 글'),
      post('same', '2026-10-18', '뒤 글'),
    ]);
    expect((await fetchSermonLibrary('announcements')).map(x => x.date)).toEqual(['2026-10-25']);
    expect(await fetchSermonDescription('announcements', 'same')).toBe('앞 글');
  });
});

describe('서버 캐시(ADR 0024)', () => {
  it('영상 페이지마다 10분마다 다시 확인하고 만료는 두지 않는다', async () => {
    db.rows = [row('a')];
    await fetchSermonLibrary('sunday');
    expect(vi.mocked(cacheLife)).toHaveBeenCalledWith({ stale: 300, revalidate: 600 });
    expect(vi.mocked(cacheLife).mock.calls[0][0]).not.toHaveProperty('expire');
    expect(vi.mocked(cacheTag)).toHaveBeenCalledWith('video-page-sunday');
  });

  it('읽기가 실패하면 그 실패도 1분 캐시되고, 캐시 밖에서 원래 오류로 던진다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    db.error = { message: 'down' };
    vi.mocked(cacheLife).mockClear();
    await expect(fetchSermonLibrary('sunday')).rejects.toThrow('down');
    expect(vi.mocked(cacheLife)).toHaveBeenCalledWith({ stale: 30, revalidate: 60 });
  });
});
