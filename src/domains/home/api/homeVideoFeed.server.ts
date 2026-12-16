// 홈 영상 피드 — 유튜브 Data API 호출·조합. 서버 전용 — `src/app/api/home-video/route.ts`(브라우저 폴링)와 `homeVideoCache.server.ts`(홈을 미리 그릴 때의 서버 캐시)만 import.
// 클라이언트에서 부르면 쿼터가 방문자 수만큼 든다(스펙 §4). 호출 2회(업로드 playlistItems 1 + videos 1), 피드 전체를 서버 캐시 하나에 둔다(아래 cachedFeed).
// 광고는 주일광고에 올린 최신 영상(DB — 2026-12-07, 예전엔 임시 «예배 찬양» 재생목록).

import 'server-only'; // 화면(클라이언트) 코드가 가져다 쓰면 빌드가 실패한다 — 키·쿼터는 서버에만

import { cacheLife } from 'next/cache';
import { z } from 'zod';

import { SERMON_PREACHER, UPLOADS_PLAYLIST_ID } from '@/domains/home/data/homeVideo';
import { loadLatestVideoIds } from '@/domains/news/api/newsVideosLoad.server';

import {
  isoDurationToSeconds,
  pickLatestSermon,
  pickLive,
  type HomeVideo,
  type HomeVideoFeedData,
} from './homeVideoFeed';

import { failureCacheLife, settle, unwrap } from '@/shared/api/settled.server';
import { sermonLinkFor } from '@/domains/worship-video/api/sermonLink.server';
import {
  pickThumbnail,
  youtubeGet,
  YoutubeApiError,
  YoutubeNetworkError,
  YoutubeShapeError,
  validItems,
  youtubeThumbnailsSchema,
} from '@/shared/api/youtubeApi.server';

// 응답 스키마 — 화면에 꼭 필요한 값(id·제목·게시 시각)은 필수, 나머지는 optional.
// 필수값이 빠진 항목은 validItems 가 그 항목만 뺀다(목록 전체는 산다).
const playlistItemsSchema = z.object({
  items: validItems(
    'playlistItems',
    z.object({ contentDetails: z.object({ videoId: z.string() }) })
  ),
});
const videoSchema = z.object({
  id: z.string(),
  snippet: z.object({
    title: z.string(),
    description: z.string().optional(),
    publishedAt: z.string(),
    thumbnails: youtubeThumbnailsSchema.optional(), // 라이브 시작 직후·처리 중엔 없을 수 있다 — 빈 썸네일로 둔다
    // 모르는 값이 새로 생겨도 피드 전체를 깨지 않는다 — «방송 아님»으로 본다(라이브로 잘못 띄우는 쪽보다 안전)
    liveBroadcastContent: z.enum(['none', 'live', 'upcoming']).catch('none'),
  }),
  contentDetails: z.object({ duration: z.string().optional() }).optional(),
  liveStreamingDetails: z.object({ actualStartTime: z.string().optional() }).optional(),
});
const videosSchema = z.object({ items: validItems('videos', videoSchema) });
type VideoItem = z.output<typeof videoSchema>;

// 유튜브 호출은 하나하나 캐시하지 않는다(revalidate 0) — Next Data Cache 는 기한이 지나도 옛 응답을 먼저 주고 뒤에서
// 새로 받으며 «이보다 오래되면 주지 말라» 는 설정이 없다. 그래서 방문이 끊긴 뒤 첫 사람이 몇 시간 묵은 응답을 받아
// 방송 중인 라이브가 홈에서 사라졌다(2026-11-29 주일). 캐시는 피드 전체에 하나만 두고 만료(expire)를 건다(cachedFeed).
const NO_CACHE = 0;

const toVideo = (v: VideoItem): HomeVideo => ({
  id: v.id,
  title: v.snippet.title,
  description: v.snippet.description ?? '',
  publishedAt: v.snippet.publishedAt,
  // 홈은 크게 보여 주므로 큰 것부터
  thumbnail: pickThumbnail(v.snippet.thumbnails, [
    'maxres',
    'standard',
    'high',
    'medium',
    'default',
  ]),
  durationSec:
    v.snippet.liveBroadcastContent === 'none'
      ? isoDurationToSeconds(v.contentDetails?.duration)
      : null,
  broadcast: v.snippet.liveBroadcastContent,
  liveStart: v.liveStreamingDetails?.actualStartTime ?? null,
});

// 영상 정보(라이브 여부 포함)
const videosById = async (ids: string[]) => {
  if (ids.length === 0) return new Map<string, HomeVideo>();
  const data = await youtubeGet(
    'videos',
    { part: 'snippet,contentDetails,liveStreamingDetails', id: ids.join(','), maxResults: '50' },
    NO_CACHE,
    videosSchema
  );
  return new Map(data.items.map(v => [v.id, toVideo(v)]));
};

const playlistIds = async (playlistId: string, max: number) => {
  const r = await youtubeGet(
    'playlistItems',
    { part: 'contentDetails', playlistId, maxResults: String(max) },
    NO_CACHE,
    playlistItemsSchema
  );
  return r.items.map(i => i.contentDetails.videoId);
};

/** 홈 광고 영상 수 — 주일광고 최신 영상 */
const NOTICE_COUNT = 10;

// 주일광고를 마지막으로 읽은 id — DB 가 잠깐 끊기면 10분까지 이것으로 버틴다(미리 그린 홈에서 주일 광고 구역이 빠지지 않게).
// 피드의 마지막 성공분(lastGood)과 따로 둔다 — 대신 쓴 광고가 «성공» 으로 다시 담겨 기한이 늘어나지 않게.
const NOTICE_MAX_AGE = 10 * 60_000;
let lastNotices: { ids: string[]; at: number } | null = null;

// 주일광고를 못 읽어도 라이브 · 설교는 살린다 — 광고만 직전 것(없거나 10분 넘었으면 빈 목록)
const noticeVideoIds = async (): Promise<string[]> => {
  try {
    const ids = await loadLatestVideoIds('announcements', NOTICE_COUNT);
    lastNotices = { ids, at: Date.now() };
    return ids;
  } catch (e) {
    console.error('[home-video] 주일광고 영상 id 를 읽지 못했습니다', e);
    return lastNotices && Date.now() - lastNotices.at <= NOTICE_MAX_AGE ? lastNotices.ids : [];
  }
};

const fetchFeed = async (): Promise<HomeVideoFeedData> => {
  const [uploadIds, noticeIds] = await Promise.all([
    playlistIds(UPLOADS_PLAYLIST_ID, 15),
    noticeVideoIds(),
  ]);
  const all = await videosById([...new Set([...uploadIds, ...noticeIds])]);
  const uploads = uploadIds.map(id => all.get(id)).filter((v): v is HomeVideo => !!v);
  const notices = noticeIds.map(id => all.get(id)).filter((v): v is HomeVideo => !!v);
  // 설명은 설교 고르기(pickLatestSermon)에만 쓰고 화면엔 안 쓴다 — 응답·미리 채우기(페이지)에 실려 무거워지지 않게 비운다.
  const lean = (v: HomeVideo) => ({ ...v, description: '' });
  const live = pickLive(uploads);
  const sermon = pickLatestSermon(uploads, SERMON_PREACHER);
  // 최신 설교를 볼 곳 — 예배 페이지 목록(받아 둔 DB 사본, 서버 캐시)에 있으면 그 설교 페이지, 없으면 유튜브. 이 피드 캐시
  // 안에서 정하므로 1분에 한 번까지만 찾는다. 목록을 못 받으면 sermonLinkFor 가 첫 예배 페이지 주소를 준다(그 페이지가 직접 확인).
  const link = sermon ? await sermonLinkFor(sermon.id) : null;
  return {
    live: live && lean(live),
    sermon: sermon && lean(sermon),
    sermonLink: link && { href: link.href, external: link.external },
    notices: notices.map(lean),
  };
};

// 피드의 서버 캐시 — Vercel 에서는 Runtime Cache(같은 지역의 서버들이 함께 쓴다 · 함수는 icn1 한 곳이라 캐시도 하나).
// 60초마다 새로 받고(성공 기준 유튜브 쿼터: 하루 최대 1,440번 × 2 = 2,880 단위), 만든 지 2분 넘은 값은 주지 않고 새 값을
// 기다린다(cacheLife «expire» — 그래서 방문이 끊긴 뒤 첫 방문자도 2분보다 묵은 라이브 정보를 받지 않는다). 실패도 값으로
// 담아(settle) 일시 장애는 5초 · 그 밖은 1분 뒤 다시 해 본다 — 실패는 만료도 그 시각이라 기한이 지난 실패를 먼저 내주지 않고
// 그 자리에서 다시 해 본다(옛 실패를 주면 조용한 시간 뒤 새 서버에서 유튜브가 한 번만 실패해도 라이브가 1~2분 빠진다). 뒤에서 새로
// 받다 실패하면 아직 쓸 만한 성공값도 실패로 덮인다(그동안은 아래 마지막 성공분으로 버틴다). Next 16.5 부터 이 함수와 그
// import 가 그대로면 배포를 넘어 이어 쓴다(그래도 만료 2분 안). 아래 마지막 성공분은 서버 메모리라 배포마다 비워지므로, 유튜브
// 장애(쿼터 소진 등) 중에 배포하면 장애가 풀릴 때까지 홈 영상이 빌 수 있다(전에는 Data Cache 가 옛 응답으로 버텼다).
const cachedFeed = async () => {
  'use cache: remote';
  const settled = await settle(fetchFeed);
  if (settled.ok) {
    cacheLife({ stale: 30, revalidate: 60, expire: 120 });
  } else {
    const life = failureCacheLife(settled);
    cacheLife({ ...life, expire: life.revalidate });
  }
  return settled;
};

// 유튜브가 403/5xx·어긋난 모양을 내는 동안은 마지막 성공분(이 서버가 기억한 것)으로 버틴다(stale-while-error).
// 마지막 성공분은 10분까지만, 유튜브 실패일 때만 대신 쓴다 — 우리 코드 버그는 가리지 않고, 그 뒤로는 실패를
// 그대로 알린다(장애를 오래 가리지 않게 — 그 뒤로도 화면은 마지막으로 받은 값을 들고 있다).
const LAST_GOOD_MAX_AGE = 10 * 60_000;
let lastGood: { feed: HomeVideoFeedData; at: number } | null = null;

export const fetchHomeVideoFeed = async (): Promise<HomeVideoFeedData> => {
  try {
    const feed = unwrap(await cachedFeed());
    lastGood = { feed, at: Date.now() };
    return feed;
  } catch (e) {
    // 응답 모양 오류도 유튜브 쪽 문제다 — 홈 영상을 비우지 않고 버틴다(우리 코드 버그만 그대로 드러낸다)
    const youtubeFailure =
      e instanceof YoutubeApiError ||
      e instanceof YoutubeNetworkError ||
      e instanceof YoutubeShapeError;
    if (youtubeFailure && lastGood && Date.now() - lastGood.at <= LAST_GOOD_MAX_AGE) {
      return lastGood.feed;
    }
    throw e;
  }
};
