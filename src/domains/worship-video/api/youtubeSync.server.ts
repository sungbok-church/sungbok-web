// 유튜브 재생목록 → DB 동기화(묶음 E — .md/specs/2026-11-25-videos-from-youtube-plan.md). 서버 전용.
// 영상은 유튜브만 관리한다. 사이트는 재생목록을 DB(youtube_videos)에 받아 두고 DB 만 읽는다 — 쿼터 · 유튜브 장애가 화면에 닿지 않게.
// 어느 재생목록을 받을지는 영상 분류의 카테고리에 담은 재생목록(video_categories · video_playlists — 관리자 «사이트 화면 ›
// 예배 영상», ADR 0034). 두 카테고리에 같은 재생목록이면 한 번 받는다. 같은 영상이 두 재생목록에 있으면 (재생목록, 영상)마다
// 한 줄씩 보내고 DB 가 영상 한 줄의 playlist_ids 로 모은다(카테고리를 가른다).
// 교회 채널의 재생목록 목록(관리자 «재생목록 고르기» 가 읽는 사본 youtube_channel_playlists)도 여기서 받는다 — 예약 작업 · 관리자 [새로 고침].
// 언제: 영상 페이지의 서버 캐시가 다시 그려질 때(방문이 있을 때 — 10분 간격) · 하루 한 번 예약 작업 · 관리자가 분류를 저장한 직후.
// 쿼터: 10분마다는 재생목록들의 영상 수만 묻고(50개까지 1단위) 하나라도 바뀌었으면 그 분류의 재생목록을 모두 다시 받는다.
// 바뀐 것만 골라 DB 의 옛 줄과 합치면 연결을 뺀 재생목록의 영상이 남고, 두 목록에 같은 영상이 빠지고, 1000줄 넘게 읽을 때
// 잘린 채로 바꾼다(2026-12-03 리뷰) — 그래서 합치지 않는다. 예약 작업 · 관리자 저장은 늘 모두 받는다(수는 같은데 제목 ·
// 설명만 고친 것은 여기서 반영된다).
// 여러 서버가 동시에 불러도 한 번만 받고(claim_youtube_sync), 그 페이지의 줄 전체를 한 트랜잭션에 바꾼다(replace_youtube_videos).
// 쓰기는 만능 키로만 — 공개 쪽에서 만능 키를 쓰는 곳 중 하나(lint 예외).

import 'server-only'; // 화면(클라이언트) 코드가 가져다 쓰면 빌드가 실패한다

import { mayWriteSharedDb } from '@/shared/api/sharedDbWrites.server';
import { createSupabaseAdminClient } from '@/shared/api/supabase/adminClient.server';

import { CHANNEL_ID } from '@/domains/home/data/homeVideo';

import { categoryPlaylistIds, type PlaylistRow } from './videoRows';
import {
  fetchChannelPlaylists,
  fetchPlaylistCounts,
  fetchPlaylistRows,
} from './youtubePlaylist.server';

type Db = NonNullable<ReturnType<typeof createSupabaseAdminClient>>;

export type SyncResult =
  | { status: 'synced'; count: number }
  /** 영상 수가 모두 그대로라 다시 받지 않았다(받은 때만 남겼다) */
  | { status: 'unchanged' }
  | { status: 'skipped' }
  | { status: 'failed'; error: unknown };

/** 페이지가 다시 그려질 때 받는 간격 */
const EVERY = '10 minutes';
/** 간격 없이 — 예약 작업 · 관리자 저장(연결한 재생목록을 모두 받는다) */
const NOW = '0';

/**
 * 다시 받을지 — 전부 받기(full)거나, 지금 연결한 재생목록 중 하나라도 영상 수를 모르거나(유튜브가 답하지 않음) 지난번과
 * 다르거나(처음 포함), 지난번에 받은 재생목록 중 연결을 뺀 것이 있으면. 순수.
 */
export const playlistsChanged = (
  ids: readonly string[],
  counts: ReadonlyMap<string, number>,
  saved: Readonly<Record<string, number>>,
  full: boolean
): boolean =>
  full ||
  ids.some(id => !counts.has(id) || saved[id] !== counts.get(id)) ||
  Object.keys(saved).some(id => !ids.includes(id));

/** 지난 받기 때 재생목록마다의 영상 수 */
const readSavedCounts = async (db: Db, page: string): Promise<Record<string, number>> => {
  const { data, error } = await db
    .from('youtube_sync')
    .select('item_counts')
    .eq('page', page)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.item_counts ?? {}) as Record<string, number>;
};

/**
 * 한 페이지 — every 안에 받았거나 다른 곳이 받는 중이면 건너뛴다. 실패는 던지지 않고 결과로(로그는 부르는 쪽).
 * playlistIds = 그 분류의 카테고리에 담은 재생목록(categoryPlaylistIds — 두 목록에 같은 영상이 있으면 값 · 순서는 앞 목록 것).
 */
export const syncVideoPage = async (
  db: Db,
  page: string,
  playlistIds: readonly string[],
  every: string
): Promise<SyncResult> => {
  try {
    const claim = await db.rpc('claim_youtube_sync', { p_page: page, p_every: every });
    if (claim.error) throw new Error(claim.error.message);
    if (!claim.data) return { status: 'skipped' };
    if (playlistIds.length === 0) throw new Error(`연결한 재생목록이 없습니다(${page})`);

    const [counts, saved] = await Promise.all([
      fetchPlaylistCounts(playlistIds),
      readSavedCounts(db, page),
    ]);
    if (!playlistsChanged(playlistIds, counts, saved, every === NOW)) {
      // 모두 그대로 — 받은 때만 남겨 10분 동안 다시 묻지 않는다(차례 표시도 푼다)
      const done = await db
        .from('youtube_sync')
        .update({ synced_at: new Date().toISOString(), claimed_at: null })
        .eq('page', page);
      if (done.error) throw new Error(done.error.message);
      return { status: 'unchanged' };
    }

    // 연결 순서대로 모두 받는다 — 순서는 페이지 안에서 다시 매긴다(같은 날짜 영상의 순서가 그릴 때마다 바뀌지 않게)
    const rows: PlaylistRow[] = [];
    for (const id of playlistIds) {
      for (const r of await fetchPlaylistRows([id]))
        rows.push({ ...r, playlist_id: id, position: rows.length });
    }
    // 0편이면 바꾸지 않는다 — 재생목록을 실수로 비웠거나 유튜브 응답 모양이 바뀌어 모두 걸러졌을 때 사이트 목록이 통째로
    // 지워지지 않게(한두 편 빠짐은 반영한다). DB 함수도 빈 목록을 거절한다
    if (rows.length === 0) throw new Error(`재생목록에서 받은 영상이 없습니다(${page})`);
    const replaced = await db.rpc('replace_youtube_videos', {
      p_page: page,
      p_rows: rows,
      p_counts: Object.fromEntries(counts),
    });
    if (replaced.error) throw new Error(replaced.error.message);
    return { status: 'synced', count: rows.length };
  } catch (error) {
    return { status: 'failed', error };
  }
};

/**
 * 받아도 되는 곳에서만 — 받지 않는 때:
 *  · 운영도 로컬 개발도 아닐 때(mayWriteSharedDb — preview 배포 · 운영 키로 띄운 로컬 서버는 읽기만 한다)
 *  · 빌드 중 — 빌드는 캐시 설정이 없는 fetch 를 몰래 캐시해 worker 끼리 나눈다(Next): 차례 잡기 · 바꾸기 RPC 가 실제로
 *    돌지 않고 캐시된 답만 받을 수 있다. 빌드는 DB 에 있는 줄로 그리고, 받기는 첫 다시 그리기 · 예약 작업이 한다
 *  · 서버 설정(만능 키)이 없을 때(개발 · 시험)
 */
const syncIfAllowed = async (
  page: string,
  playlistIds: readonly string[],
  every: string
): Promise<SyncResult> => {
  if (!mayWriteSharedDb()) return { status: 'skipped' };
  if (process.env.NEXT_PHASE === 'phase-production-build') return { status: 'skipped' };
  const db = createSupabaseAdminClient();
  if (!db) return { status: 'skipped' };
  const result = await syncVideoPage(db, page, playlistIds, every);
  if (result.status === 'failed') console.error('[youtube sync]', page, result.error);
  return result;
};

/** 영상 페이지가 다시 그려질 때 — 10분이 지났으면 바뀐 재생목록을 받는다 */
export const syncVideoPageIfDue = (page: string, playlistIds: readonly string[]) =>
  syncIfAllowed(page, playlistIds, EVERY);

/** 관리자가 영상 분류(카테고리)를 저장한 직후 — 간격과 상관없이 카테고리의 재생목록(categoryPlaylistIds)을 모두 받는다 */
export const syncVideoPageNow = (page: string, playlistIds: readonly string[]) =>
  syncIfAllowed(page, playlistIds, NOW);

/**
 * 교회 채널의 재생목록 목록을 받아 DB 사본(youtube_channel_playlists)을 통째로 바꾼다 — 채널 순서대로. 받은 재생목록 수.
 * 예약 작업(syncAllVideoPages) · 관리자 [새로 고침]이 부른다. 유튜브 · DB 실패는 던진다. 받은 것이 없으면 바꾸지 않는다
 * (유튜브 응답이 비어 고를 목록이 통째로 지워지지 않게 — DB 함수도 거절한다). 쿼터: 50개마다 1.
 */
export const syncChannelPlaylists = async (db: Db): Promise<number> => {
  const playlists = await fetchChannelPlaylists(CHANNEL_ID);
  if (playlists.length === 0) throw new Error('채널에서 받은 재생목록이 없습니다');
  const { error } = await db.rpc('replace_channel_playlists', {
    p_rows: playlists.map(p => ({
      playlist_id: p.id,
      title: p.title,
      item_count: p.count,
      thumbnail: p.thumbnail,
    })),
  });
  if (error) throw new Error(error.message);
  return playlists.length;
};

/**
 * 하루 한 번 예약 작업 — 켜진 영상 분류를 모두, 간격 없이 전부. 한 페이지가 실패해도 다음 페이지는 받는다.
 * 끝에 채널의 재생목록 목록도 한 번 새로 받는다(실패는 로그만 — 영상 받기 결과에 넣지 않는다).
 */
export const syncAllVideoPages = async (db: Db): Promise<Record<string, SyncResult['status']>> => {
  const { data, error } = await db
    .from('menus')
    .select('path, video_categories(sort, video_playlists(playlist_id, sort))')
    .eq('kind', 'VIDEO')
    .eq('is_active', true);
  if (error) throw new Error(`영상 분류를 읽지 못했습니다: ${error.message}`);
  const out: Record<string, SyncResult['status']> = {};
  for (const menu of data ?? []) {
    const page = menu.path?.split('/').at(-1);
    if (!page) continue;
    const result = await syncVideoPage(db, page, categoryPlaylistIds(menu.video_categories), NOW);
    if (result.status === 'failed') console.error('[youtube sync]', page, result.error);
    out[page] = result.status;
  }
  await syncChannelPlaylists(db).catch(e => console.error('[youtube sync] 채널 재생목록', e));
  return out;
};
