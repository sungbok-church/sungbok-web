'use server';

import { categoryPlaylistIds, type VideoRow } from '@/domains/worship-video/api/videoRows';
import { fetchPlaylistHead } from '@/domains/worship-video/api/youtubePlaylist.server';
import { videoPageTag } from '@/domains/worship-video/api/videoTags';
import {
  syncChannelPlaylists,
  syncVideoPageNow,
} from '@/domains/worship-video/api/youtubeSync.server';
import { fail } from '@/shared/api/result';
import { createSupabaseAdminClient } from '@/shared/api/supabase/adminClient.server';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { SITE_MENU_TAG } from '@/shared/config/siteMenu';
import { revalidatePath, updateTag } from 'next/cache';
import { after } from 'next/server';

import { type ActionResult, parseInput, toActionError } from '../../lib/actionResult';
import { videoCategoriesSaveSchema } from '../../lib/input/videoCategoriesInput';
import { actionPermission, NO_PERMISSION } from '../server/adminContext.server';

// 예배 영상 — 분류마다 카테고리 · 재생목록 저장, 채널 재생목록 [새로 고침], 넣은 재생목록 미리보기(ADR 0034).
// 권한은 «예배 영상» 수정. 유튜브를 부르는 것은 저장 뒤 받기 · [새로 고침] · 미리보기뿐 — 화면을 열 때는 부르지 않는다.

const PLAYLIST_ID = /^[A-Za-z0-9_-]{10,64}$/;
const ADMIN_PATH = '/admin/worship-videos';

/**
 * 카테고리 저장 — DB 가 한 번에 바꾸고(save_video_categories), 그사이 다른 사람이 저장했으면 충돌. 저장하면 그 분류의 공개
 * 영상 캐시를 지우고, 응답을 보낸 뒤 재생목록을 바로 받는다(새 재생목록이 10분을 기다리지 않게 — 실패는 서버 로그, 다음 방문 ·
 * 예약 작업이 다시 받는다).
 */
export const saveVideoCategories = async (raw: unknown): Promise<ActionResult> => {
  const input = parseInput(videoCategoriesSaveSchema, raw);
  if (!input.ok) return input;
  if (!(await actionPermission('worship-videos', 'UPDATE'))) return NO_PERMISSION;
  const d = input.data;
  const supabase = await createSupabaseServerClient();
  const { data: saved, error } = await supabase.rpc('save_video_categories', {
    p_menu: d.menuId,
    p_seen: d.seen,
    p_categories: d.categories.map(c => ({ id: c.id, name: c.name, playlists: c.playlists })),
  });
  if (error) return { ok: false, error: toActionError(error) };
  if (!saved) return fail('CONFLICT');
  // 페이지 이름은 저장된 줄에서(보낸 값을 믿지 않는다)
  const { data: menu } = await supabase
    .from('menus')
    .select('path')
    .eq('id', d.menuId)
    .maybeSingle();
  const slug = menu?.path?.split('/').at(-1);
  if (!slug) return fail('CONFLICT');
  revalidatePath(ADMIN_PATH, 'layout');
  updateTag(videoPageTag(slug));
  // 영상 분류는 재생목록이 있을 때만 홈페이지 메뉴에 보인다(siteNavLoad) — 넣거나 모두 빼면 메뉴가 바뀐다
  updateTag(SITE_MENU_TAG);
  after(async () => {
    // 받을 재생목록은 그때 DB 에서 — 두 사람이 잇달아 저장하면 늦게 돈 받기가 옛 목록으로 줄을 바꾸지 않게
    const { data: cats } = await supabase
      .from('video_categories')
      .select('sort, video_playlists(playlist_id, sort)')
      .eq('menu_id', d.menuId);
    await syncVideoPageNow(slug, categoryPlaylistIds(cats ?? []));
    // 받은 줄로 다시 그리게(받기 전에 누가 열어 옛 목록이 캐시됐을 수 있다)
    updateTag(videoPageTag(slug));
  });
  return { ok: true, message: '저장했습니다.' };
};

/** [새로 고침] — 채널의 재생목록을 지금 다시 받는다(유튜브 1단위 · 재생목록 50개마다). 유튜브에 방금 만든 재생목록을 고를 때 */
export const refreshChannelPlaylists = async (): Promise<ActionResult> => {
  if (!(await actionPermission('worship-videos', 'UPDATE'))) return NO_PERMISSION;
  // 서버 전용 키가 없으면(설정 빠짐) 받을 수 없다
  const db = createSupabaseAdminClient();
  if (!db) return fail('NOT_CONFIGURED');
  try {
    const n = await syncChannelPlaylists(db);
    revalidatePath(ADMIN_PATH, 'layout');
    return { ok: true, message: `재생목록 ${n}개를 받았습니다.` };
  } catch (e) {
    console.error('[channel playlists]', e);
    return fail('UPSTREAM_ERROR');
  }
};

/**
 * 넣은 재생목록의 최근 영상(앞 한 쪽, 유튜브 1단위) — 저장 전 미리보기. 받은 값 그대로(설명 · 표지 — [미리보기] 가 공개 화면으로
 * 그린다)에 재생목록 칸만 바꾼다. 못 받으면 빈 목록
 */
export const previewPlaylist = async (playlistId: string): Promise<VideoRow[]> => {
  if (!(await actionPermission('worship-videos', 'UPDATE'))) return [];
  if (!PLAYLIST_ID.test(playlistId)) return [];
  try {
    return (await fetchPlaylistHead(playlistId)).map(r => {
      const { playlist_id, ...rest } = r;
      void playlist_id;
      return { ...rest, playlist_ids: [playlistId] };
    });
  } catch (e) {
    console.error('[preview playlist]', e);
    return [];
  }
};

const SLUG = /^[a-z][a-z0-9-]{0,29}$/;
const PAGE = 1000;

/** [미리보기] 틀 — 그 분류의 받아 둔 영상을 모두(설명까지, 1,000줄씩). 조회 권한이 없거나 모양이 아닌 이름이면 빈 목록 */
export const loadVideoRows = async (page: string): Promise<VideoRow[]> => {
  if (!SLUG.test(page)) return [];
  if (!(await actionPermission('worship-videos', 'READ'))) return [];
  const supabase = await createSupabaseServerClient();
  const out: VideoRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('youtube_videos')
      .select(
        'video_id, playlist_ids, position, title, description, published_at, added_at, thumbnail, poster'
      )
      .eq('page', page)
      .order('position')
      .order('video_id')
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`영상을 읽지 못했습니다: ${error.message}`);
    out.push(...data);
    if (data.length < PAGE) return out;
  }
};
