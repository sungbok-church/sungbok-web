// 유튜브 재생목록 → DB 에 넣을 영상 줄(묶음 E) · 재생목록마다의 영상 수. 서버 전용 — 동기화(youtubeSync.server) ·
// 관리자 화면(채널 재생목록 고르기)이 부른다. 늘 새로 받는다(Data Cache 없음). 쿼터: 영상 줄은 재생목록 쪽 수만큼(50편 = 1),
// 영상 수는 재생목록 50개까지 1.

import 'server-only'; // 화면(클라이언트) 코드가 가져다 쓰면 빌드가 실패한다 — 키 · 쿼터는 서버에만

import { z } from 'zod';

import {
  pickThumbnail,
  validItems,
  youtubeGet,
  youtubeThumbnailsSchema,
} from '@/shared/api/youtubeApi.server';

import type { PlaylistRow, PlaylistVideo } from './videoRows';

// 50개 × 100쪽 = 5000개까지 모은다(주 1회 설교 기준 수십 년). 무한 토큰에서 쿼터를 지키는 안전장치 — 넘으면 던진다.
export const MAX_PLAYLIST_PAGES = 100;

// 응답 스키마 — 아래 코드가 빠진 값을 이미 걸러 내므로(id · 썸네일 없음 → 제외) 전부 optional.
// 모양 자체가 다를 때(배열 자리에 객체 등)만 YoutubeShapeError 로 실패한다.
const playlistItemsSchema = z.object({
  items: validItems(
    'playlistItems',
    z.object({
      snippet: z
        .object({
          title: z.string().optional(),
          description: z.string().optional(),
          thumbnails: youtubeThumbnailsSchema.optional(),
          resourceId: z.object({ videoId: z.string().optional() }).optional(),
          // 재생목록에 넣은 시각 — 올린 시각이 없을 때만 쓴다
          publishedAt: z.string().optional(),
        })
        .optional(),
      // 영상을 올린(공개한) 시각
      contentDetails: z.object({ videoPublishedAt: z.string().optional() }).optional(),
    })
  ),
  nextPageToken: z.string().optional(),
});

/** 시각 모양인 값만, ISO 로 맞춰(JS 는 읽고 Postgres 는 못 읽는 모양이 오면 바꾸기 전체가 실패하므로) */
const instant = (v: string | undefined): string | null => {
  const t = v ? Date.parse(v) : NaN;
  return Number.isNaN(t) ? null : new Date(t).toISOString();
};

/**
 * 재생목록들(앞에서부터)의 영상 전체 — 재생목록 순서대로, 같은 영상은 앞 목록 것 한 번. 삭제 · 비공개 영상(id 나 썸네일
 * 없음)은 뺀다. 한 쪽이라도 실패하면 던진다 — 반쪽 목록으로 DB 를 바꾸면 나머지가 지워진다.
 */
export const fetchPlaylistRows = (playlistIds: readonly string[]): Promise<PlaylistVideo[]> =>
  collectRows(playlistIds, MAX_PLAYLIST_PAGES);

/**
 * 재생목록의 앞 한 쪽(최근 50편 안팎)만 — 관리자 화면 미리보기(넣기 전 · 저장 전에 어떤 영상이 보일지). 1단위.
 * DB 에 넣지 않으므로 뒤가 남아도 던지지 않는다. 줄마다 그 재생목록 id 를 붙인다(카테고리를 가른다).
 */
export const fetchPlaylistHead = async (playlistId: string): Promise<PlaylistRow[]> =>
  (await collectRows([playlistId], 1, false)).map(r => ({ ...r, playlist_id: playlistId }));

const collectRows = async (
  playlistIds: readonly string[],
  maxPages: number,
  /** 쪽 한도까지 받았는데 남았으면 던지기 — DB 에 넣을 전체 목록이면 참(잘린 목록으로 나머지를 지우지 않게) */
  whole = true
): Promise<PlaylistVideo[]> => {
  const rows: PlaylistVideo[] = [];
  const seen = new Set<string>();
  for (const playlistId of playlistIds) {
    let pageToken: string | undefined;
    for (let page = 0; page < maxPages; page++) {
      const r = await youtubeGet(
        'playlistItems',
        {
          part: 'snippet,contentDetails',
          playlistId,
          maxResults: '50',
          ...(pageToken ? { pageToken } : {}),
        },
        0,
        playlistItemsSchema
      );
      for (const { snippet, contentDetails } of r.items) {
        const id = snippet?.resourceId?.videoId;
        // 삭제 · 비공개 영상은 id 가 남아도 썸네일이 비어 온다 — 빈 src 카드를 만들지 않게 뺀다
        const thumbnail = pickThumbnail(snippet?.thumbnails, [
          'high',
          'medium',
          'default',
          'standard',
          'maxres',
        ]);
        if (!id || !thumbnail || seen.has(id)) continue;
        seen.add(id);
        rows.push({
          video_id: id,
          position: rows.length,
          title: snippet?.title ?? '',
          description: snippet?.description ?? '',
          published_at: instant(contentDetails?.videoPublishedAt),
          added_at: instant(snippet?.publishedAt),
          thumbnail,
          // 플레이어 포스터는 큰 것부터 — maxres 는 16:9, high 는 4:3(위아래 검은 띠)이라 화면에서 잘라 쓴다
          poster: pickThumbnail(snippet?.thumbnails, [
            'maxres',
            'standard',
            'high',
            'medium',
            'default',
          ]),
        });
      }
      pageToken = r.nextPageToken;
      if (!pageToken) break;
    }
    // 한도까지 받았는데 아직 남았으면 던진다 — 잘린 목록으로 바꾸면 나머지가 지워진다
    if (pageToken && whole)
      throw new Error(`재생목록이 너무 깁니다(${playlistId} — ${MAX_PLAYLIST_PAGES}쪽 넘음)`);
  }
  return rows;
};

// 재생목록 정보 — 영상 수(contentDetails) · 이름(snippet). 없는 · 비공개 재생목록은 items 에 오지 않는다.
const playlistsSchema = z.object({
  items: validItems(
    'playlists',
    z.object({
      id: z.string().optional(),
      snippet: z
        .object({
          title: z.string().optional(),
          thumbnails: youtubeThumbnailsSchema.optional(),
        })
        .optional(),
      contentDetails: z.object({ itemCount: z.number().optional() }).optional(),
    })
  ),
  nextPageToken: z.string().optional(),
});

/**
 * 재생목록마다의 영상 수(삭제 · 비공개 영상도 센다 — 지난번 수와 비교만 한다). 50개씩 한 번(1단위).
 * 유튜브가 답하지 않은 재생목록(없음 · 비공개)은 빠진다 — 동기화는 그 목록을 다시 받아 보고 실패를 알린다.
 */
export const fetchPlaylistCounts = async (
  playlistIds: readonly string[]
): Promise<Map<string, number>> => {
  const counts = new Map<string, number>();
  for (let i = 0; i < playlistIds.length; i += 50) {
    const r = await youtubeGet(
      'playlists',
      { part: 'contentDetails', id: playlistIds.slice(i, i + 50).join(','), maxResults: '50' },
      0,
      playlistsSchema
    );
    for (const p of r.items) {
      const n = p.contentDetails?.itemCount;
      if (p.id && typeof n === 'number') counts.set(p.id, n);
    }
  }
  return counts;
};

export type ChannelPlaylist = {
  id: string;
  title: string;
  count: number;
  /** 재생목록 대표 썸네일(첫 영상) — 없으면 빈 글자 */
  thumbnail: string;
};

/** 채널의 재생목록(이름 · 영상 수) — 관리자 «재생목록 고르기». 50개씩(1단위), 최대 4쪽 */
export const fetchChannelPlaylists = async (channelId: string): Promise<ChannelPlaylist[]> => {
  const out: ChannelPlaylist[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < 4; page++) {
    const r = await youtubeGet(
      'playlists',
      {
        part: 'snippet,contentDetails',
        channelId,
        maxResults: '50',
        ...(pageToken ? { pageToken } : {}),
      },
      0,
      playlistsSchema
    );
    for (const p of r.items) {
      if (p.id)
        out.push({
          id: p.id,
          title: p.snippet?.title ?? p.id,
          count: p.contentDetails?.itemCount ?? 0,
          thumbnail: pickThumbnail(p.snippet?.thumbnails, ['medium', 'high', 'default']),
        });
    }
    pageToken = r.nextPageToken;
    if (!pageToken) break;
  }
  return out;
};
