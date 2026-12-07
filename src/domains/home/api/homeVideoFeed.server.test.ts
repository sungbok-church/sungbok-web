import { cacheLife } from 'next/cache';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { UPLOADS_PLAYLIST_ID } from '@/domains/home/data/homeVideo';

// 광고 = 주일광고에 올린 최신 영상(DB, 2026-12-07) — 유튜브 재생목록을 부르지 않는다
const { notices } = vi.hoisted(() => ({
  notices: { ids: [] as string[], fail: false },
}));
vi.mock('@/domains/news/api/newsVideosLoad.server', () => ({
  loadLatestVideoIds: vi.fn(async () => {
    if (notices.fail) throw new Error('db down');
    return notices.ids;
  }),
}));

vi.mock('@/domains/worship-video/api/sermonLink.server', () => ({
  sermonLinkFor: vi.fn(async (id: string) => ({
    videoId: id,
    href: `/worship/sunday/${id}`,
    external: false,
  })),
}));

import { fetchHomeVideoFeed } from './homeVideoFeed.server';

const playlistItem = (videoId: string) => ({ contentDetails: { videoId } });
const videoItem = (
  id: string,
  p: {
    title?: string;
    live?: 'none' | 'live' | 'upcoming';
    duration?: string;
    publishedAt?: string;
    thumbs?: Record<string, { url: string }>;
  } = {}
) => ({
  id,
  snippet: {
    title: p.title ?? id,
    description: `${id} 의 긴 설명`,
    publishedAt: p.publishedAt ?? '2026-10-11T04:20:00Z',
    thumbnails: p.thumbs ?? { default: { url: `d/${id}` }, high: { url: `h/${id}` } },
    liveBroadcastContent: p.live ?? 'none',
  },
  contentDetails: { duration: p.duration ?? 'PT1M' },
  ...(p.live === 'live'
    ? { liveStreamingDetails: { actualStartTime: '2026-10-11T01:00:00Z' } }
    : {}),
});

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as Response;

// 업로드: 라이브 L · 새벽예배 dawn · 설교 acts64 · acts63 / 광고(주일광고 최신): n2, n1, acts63(겹침), gone(videos 응답에 없음)
const UPLOADS = ['L', 'dawn', 'acts64', 'acts63'];
const NOTICES = ['n2', 'n1', 'acts63', 'gone'];
const VIDEOS = [
  videoItem('n1'),
  videoItem('acts63', {
    title: '사도행전 강해 63 | 상처 입은 치유자 | 사도행전 13:1 | 이요셉 목사',
    publishedAt: '2026-10-04T04:22:00Z',
  }),
  videoItem('n2'),
  videoItem('L', {
    title: '2026년 10월 11일 성복교회 주일예배',
    live: 'live',
    thumbs: { default: { url: 'd/L' }, maxres: { url: 'max/L' }, high: { url: 'h/L' } },
  }),
  videoItem('dawn', {
    title: '2026년 10월 9일 성복교회 새벽예배',
    publishedAt: '2026-10-11T05:00:00Z',
  }),
  videoItem('acts64', {
    title: '사도행전 강해 64 | 예상을 깨는 성령님의 뜻 | 사도행전 13:1-3 | 이요셉 목사',
    duration: 'PT40M52S',
  }),
];

const fetchMock = vi.fn();

beforeEach(() => {
  notices.ids = NOTICES;
  notices.fail = false;
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (input: string) => {
    const u = new URL(input);
    if (u.pathname.endsWith('/playlistItems')) {
      const pl = u.searchParams.get('playlistId');
      return ok({ items: (pl === UPLOADS_PLAYLIST_ID ? UPLOADS : []).map(playlistItem) });
    }
    return ok({ items: VIDEOS });
  });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchHomeVideoFeed', () => {
  it('유튜브를 2회 부른다(업로드 재생목록 · 영상 정보) — 키(헤더) 포함 · 호출마다 캐시하지 않는다(Data Cache 는 기한이 지나도 옛 응답을 먼저 준다)', async () => {
    await fetchHomeVideoFeed();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const [, init] of fetchMock.mock.calls) {
      expect(init.headers).toHaveProperty('X-goog-api-key');
      expect(init.next).toEqual({ revalidate: 0 });
    }
  });

  it('피드 전체를 서버 캐시 하나에 둔다 — 60초마다 새로 받고, 2분 넘게 묵었으면 옛 값을 주지 않고 새 값을 기다린다', async () => {
    vi.mocked(cacheLife).mockClear();
    await fetchHomeVideoFeed();
    expect(vi.mocked(cacheLife)).toHaveBeenCalledWith({ stale: 30, revalidate: 60, expire: 120 });
  });

  it('담아 둔 실패는 기한이 지나면 내주지 않고 그 자리에서 다시 해 본다 — 일시 장애는 5초', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(cacheLife).mockClear();
    fetchMock.mockResolvedValue({ ok: false, status: 503, json: async () => ({}) } as Response);
    await fetchHomeVideoFeed().catch(() => {});
    expect(vi.mocked(cacheLife)).toHaveBeenCalledWith({ stale: 30, revalidate: 5, expire: 5 });
  });

  it('그 밖의 실패(키 오류 · 쿼터)는 1분 — 마찬가지로 기한이 지난 실패는 내주지 않는다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(cacheLife).mockClear();
    fetchMock.mockResolvedValue({ ok: false, status: 403, json: async () => ({}) } as Response);
    await fetchHomeVideoFeed().catch(() => {});
    expect(vi.mocked(cacheLife)).toHaveBeenCalledWith({ stale: 30, revalidate: 60, expire: 60 });
  });

  it('응답에는 시각 값이 없다 — 영상이 같으면 언제 만들어도 같은 피드라 미리 그린 홈도 같다(ISR 쓰기 없음)', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-29T01:00:00Z'));
    const a = await fetchHomeVideoFeed();
    now.mockReturnValue(Date.parse('2026-11-29T05:00:00Z'));
    const b = await fetchHomeVideoFeed();
    now.mockRestore();
    expect(a).toEqual(b);
    expect(Object.keys(a).sort()).toEqual(['live', 'notices', 'sermon', 'sermonLink']);
    expect(a.live?.id).toBe('L');
  });

  it('모양이 어긋난 항목 하나는 빼고 나머지로 피드를 만든다 — 영상 하나 때문에 홈 영상 전체가 비지 않게', async () => {
    fetchMock.mockImplementation(async (input: string) => {
      const u = new URL(input);
      if (u.pathname.endsWith('/playlistItems'))
        return ok({ items: [playlistItem('n1'), {}, playlistItem('n2')] }); // 가운데는 videoId 없음
      const broken = { id: 'n2', snippet: { title: 'n2' } }; // 게시 시각·썸네일 없음
      return ok({ items: [videoItem('n1'), broken] });
    });
    const feed = await fetchHomeVideoFeed();
    expect(feed.notices.map(v => v.id)).toEqual(['n1']);
  });

  it('썸네일이 아직 없는 영상(라이브 시작 직후·처리 중)도 빼지 않는다 — 썸네일만 빈 채로', async () => {
    fetchMock.mockImplementation(async (input: string) => {
      const u = new URL(input);
      if (u.pathname.endsWith('/playlistItems')) return ok({ items: [playlistItem('L')] });
      const v = videoItem('L', { title: '2026년 10월 11일 성복교회 주일예배', live: 'live' });
      return ok({ items: [{ ...v, snippet: { ...v.snippet, thumbnails: undefined } }] });
    });
    const feed = await fetchHomeVideoFeed();
    expect(feed.live).toMatchObject({ id: 'L', thumbnail: '' });
  });

  it('재생목록이 비어 items 가 없는 응답이어도 터지지 않는다', async () => {
    fetchMock.mockImplementation(async () => ok({}));
    await expect(fetchHomeVideoFeed()).resolves.toMatchObject({
      live: null,
      sermon: null,
      notices: [],
    });
  });

  it('videos 조회 id 는 두 재생목록의 합집합(중복 제거)', async () => {
    await fetchHomeVideoFeed();
    const videosCall = fetchMock.mock.calls.find(([url]) =>
      new URL(url).pathname.endsWith('/videos')
    )!;
    expect(new URL(videosCall[0]).searchParams.get('id')!.split(',')).toEqual([
      'L',
      'dawn',
      'acts64',
      'acts63',
      'n2',
      'n1',
      'gone',
    ]);
  });

  it('영상 설명은 응답에서 뺀다 — 서버에서 설교 고르기에만 쓰고 화면엔 안 쓰는데, 페이지(미리 채우기)에 실려 무거워지지 않게', async () => {
    const feed = await fetchHomeVideoFeed();
    for (const v of [feed.live, feed.sermon, ...feed.notices]) expect(v?.description).toBe('');
  });

  it('live · 최신 설교 · 광고(주일광고 최신 순서) 로 조합한다', async () => {
    const feed = await fetchHomeVideoFeed();
    expect(feed.live?.id).toBe('L');
    expect(feed.sermon?.id).toBe('acts64');
    expect(feed.notices.map(v => v.id)).toEqual(['n2', 'n1', 'acts63']);
  });

  it('광고는 주일광고에 올린 최신 영상 10개 — 유튜브 재생목록은 업로드 하나만 부른다', async () => {
    const { loadLatestVideoIds } = await import('@/domains/news/api/newsVideosLoad.server');
    vi.mocked(loadLatestVideoIds).mockClear();
    await fetchHomeVideoFeed();
    expect(loadLatestVideoIds).toHaveBeenCalledWith('announcements', 10);
    const playlists = fetchMock.mock.calls
      .map(([url]) => new URL(url))
      .filter(u => u.pathname.endsWith('/playlistItems'))
      .map(u => u.searchParams.get('playlistId'));
    expect(playlists).toEqual([UPLOADS_PLAYLIST_ID]);
  });

  it('최신 설교의 이동 주소를 함께 싣는다 — 예배 페이지 목록에 있으면 그 설교 페이지(sermonLinkFor)', async () => {
    const feed = await fetchHomeVideoFeed();
    expect(feed.sermonLink).toEqual({ href: '/worship/sunday/acts64', external: false });
  });

  it('최신 설교가 없으면 이동 주소도 없다(찾지 않는다)', async () => {
    const { sermonLinkFor } = await import('@/domains/worship-video/api/sermonLink.server');
    vi.mocked(sermonLinkFor).mockClear();
    fetchMock.mockImplementation(async (input: string) => {
      const u = new URL(input);
      if (u.pathname.endsWith('/playlistItems')) return ok({ items: [playlistItem('n1')] });
      return ok({ items: [videoItem('n1')] });
    });
    const feed = await fetchHomeVideoFeed();
    expect(feed.sermon).toBeNull();
    expect(feed.sermonLink).toBeNull();
    expect(sermonLinkFor).not.toHaveBeenCalled();
  });

  it('videos 응답에 없는 id 는 빠지고, 라이브는 durationSec null, 썸네일은 maxres 우선', async () => {
    const feed = await fetchHomeVideoFeed();
    expect(feed.notices.some(v => v.id === 'gone')).toBe(false);
    expect(feed.live?.durationSec).toBeNull();
    expect(feed.live?.liveStart).toBe('2026-10-11T01:00:00Z');
    expect(feed.live?.thumbnail).toBe('max/L');
    expect(feed.sermon?.durationSec).toBe(2452);
    expect(feed.sermon?.thumbnail).toBe('h/acts64');
  });
});

// 유튜브가 실패하는 동안은 이 서버가 기억한 마지막 성공분으로 버틴다.
// 모듈 스코프 상태를 테스트마다 초기화하기 위해 resetModules + 동적 import.
describe('fetchHomeVideoFeed — stale-while-error', () => {
  const fresh = async () => {
    vi.resetModules();
    return (await import('./homeVideoFeed.server')).fetchHomeVideoFeed;
  };
  const fail = () =>
    fetchMock.mockResolvedValue({ ok: false, status: 503, json: async () => ({}) } as Response);

  it('주일광고를 처음부터 못 읽으면 광고만 빈다 — 라이브 · 설교는 그대로', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fn = await fresh();
    notices.fail = true;
    const feed = await fn();
    expect(feed.live?.id).toBe('L');
    expect(feed.sermon?.id).toBe('acts64');
    expect(feed.notices).toEqual([]);
  });

  it('주일광고를 잠깐 못 읽으면 직전 광고로 버틴다(10분까지) — 미리 그린 홈에서 광고 릴이 빠지지 않게', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const fn = await fresh();
    const first = await fn();
    notices.fail = true;
    now.mockReturnValue(1_000_000 + 9 * 60_000);
    expect((await fn()).notices.map(v => v.id)).toEqual(first.notices.map(v => v.id));
    now.mockReturnValue(1_000_000 + 21 * 60_000);
    expect((await fn()).notices).toEqual([]);
    now.mockRestore();
  });

  it('성공 뒤 실패 → 이전 성공 데이터를 돌려준다', async () => {
    const fn = await fresh();
    const { live, sermon, sermonLink, notices } = await fn();
    fail();
    await expect(fn()).resolves.toEqual({ live, sermon, sermonLink, notices });
  });

  it('마지막 성공분은 10분까지만 대신 쓴다 — 그 뒤로는 실패를 그대로 알린다(장애를 오래 가리지 않게)', async () => {
    const now = vi.spyOn(Date, 'now');
    now.mockReturnValue(1_000_000);
    const fn = await fresh();
    await fn();
    fail();
    now.mockReturnValue(1_000_000 + 9 * 60_000);
    await expect(fn()).resolves.toBeTruthy(); // 9분 — 아직 대신 쓴다
    now.mockReturnValue(1_000_000 + 11 * 60_000);
    await expect(fn()).rejects.toThrow('503'); // 11분 — 실패를 그대로 알린다
    now.mockRestore();
  });

  it('응답 모양 오류도 마지막 성공분으로 버틴다 — 유튜브 쪽 문제라 홈 영상을 비우지 않는다', async () => {
    const fn = await fresh();
    const first = await fn();
    fetchMock.mockResolvedValue(ok({ items: {} })); // 배열 자리에 객체 — 응답 전체의 모양이 다르다
    await expect(fn()).resolves.toMatchObject({ notices: first.notices });
  });

  it('우리 코드 버그(TypeError 등)는 마지막 성공분으로 가리지 않는다', async () => {
    let broken = false;
    vi.doMock('./homeVideoFeed', async importOriginal => {
      const real = await importOriginal<typeof import('./homeVideoFeed')>();
      return {
        ...real,
        pickLive: (...a: Parameters<typeof real.pickLive>) => {
          if (broken) throw new TypeError('bug');
          return real.pickLive(...a);
        },
      };
    });
    try {
      const fn = await fresh();
      await fn();
      broken = true;
      vi.spyOn(console, 'error').mockImplementation(() => {});
      // 서버 캐시 안의 실패는 값으로 담겼다 다시 던져져 종류는 Error 로 바뀐다(원인은 settle 이 로그에 남긴다) — 응답은 똑같이 502
      await expect(fn()).rejects.toThrow('bug');
    } finally {
      vi.doUnmock('./homeVideoFeed'); // 실패해도 다음 테스트에 가짜가 남지 않게
    }
  });

  it('모르는 방송 상태(liveBroadcastContent)가 와도 피드 전체를 깨지 않고 «방송 아님»으로 본다', async () => {
    const fn = await fresh();
    notices.ids = ['x'];
    fetchMock.mockImplementation(async (input: string) => {
      const u = new URL(input);
      if (u.pathname.endsWith('/playlistItems')) return ok({ items: [playlistItem('x')] });
      const v = videoItem('x', { title: '사도행전 강해 1 | 제목 | 사도행전 1:1 | 이요셉 목사' });
      return ok({
        items: [{ ...v, snippet: { ...v.snippet, liveBroadcastContent: 'completed' } }],
      });
    });
    const feed = await fn();
    expect(feed.live).toBeNull();
    expect(feed.notices[0]).toMatchObject({ id: 'x', broadcast: 'none', durationSec: 60 });
  });

  it('첫 호출부터 실패(non-2xx) → throw', async () => {
    const fn = await fresh();
    fail();
    await expect(fn()).rejects.toThrow('503');
  });
});
