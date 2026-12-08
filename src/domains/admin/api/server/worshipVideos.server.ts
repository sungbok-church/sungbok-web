// 관리자 «예배 영상» 화면이 읽는 값(ADR 0034) — 분류 목록 · 분류 하나의 카테고리 · 미리보기용 영상 줄 · 채널 재생목록.
// 모두 DB 에서 읽는다(유튜브를 부르지 않는다 — 영상 줄은 받기가, 채널 재생목록은 매일 받기 · [새로 고침]이 넣어 둔다). 서버 전용.
import 'server-only'; // 화면(클라이언트) 코드가 가져다 쓰면 빌드가 실패한다

import type { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';

type Db = Awaited<ReturnType<typeof createSupabaseServerClient>>;

/** 카테고리 하나 — DB 의 모양(video_categories_state)과 같다. 화면이 연 때의 모양을 그대로 돌려보낸다(충돌 막기) */
export type VideoCategory = { id: string; name: string; playlists: string[] };

export type VideoSection = {
  /** 분류(menus.id) */
  id: string;
  /** 영문 주소 = 영상 페이지 이름(youtube_videos.page) */
  slug: string;
  path: string;
  name: string;
  categories: VideoCategory[];
  createdAt: string;
  /** 분류 · 카테고리 · 재생목록 연결 중 가장 늦게 고친 것 */
  updatedAt: string;
  updatedBy: string | null;
  /** 분류 줄(menus)의 수정 시각 — 메뉴 관리의 이름 · 지우기가 충돌을 막는 값 */
  menuUpdatedAt: string;
  /** 잠긴 분류(홈이 가리키는 주일예배) — 지우지 못한다 */
  locked: boolean;
};

/** 미리보기용 영상 한 줄 — 설명은 빼서 가볍게 */
export type PreviewVideo = {
  video_id: string;
  playlist_ids: string[];
  title: string;
  thumbnail: string;
  published_at: string | null;
};

export type ChannelPlaylist = { id: string; title: string; count: number; thumbnail: string };

const SECTION_COLUMNS =
  'id, path, label, default_label, is_locked, created_at, updated_at, updated_by, ' +
  'video_categories(id, name, sort, updated_at, updated_by, ' +
  'video_playlists(playlist_id, sort, updated_at, updated_by))';

type Stamp = { updated_at: string; updated_by: string | null };
type SectionRow = Stamp & {
  id: string;
  path: string | null;
  label: string | null;
  default_label: string;
  is_locked: boolean;
  created_at: string;
  video_categories: (Stamp & {
    id: string;
    name: string;
    sort: number;
    video_playlists: (Stamp & { playlist_id: string; sort: number })[];
  })[];
};

const bySort = <T extends { sort: number }>(list: readonly T[]) =>
  [...list].sort((a, b) => a.sort - b.sort);

const toSection = (m: SectionRow): VideoSection => {
  const stamps: Stamp[] = [m, ...m.video_categories.flatMap(c => [c, ...c.video_playlists])];
  const last = stamps.reduce((a, b) => (b.updated_at > a.updated_at ? b : a));
  return {
    id: m.id,
    slug: m.path?.split('/').at(-1) ?? '',
    path: m.path ?? '',
    name: m.label ?? m.default_label,
    categories: bySort(m.video_categories).map(c => ({
      id: c.id,
      name: c.name,
      playlists: bySort(c.video_playlists).map(p => p.playlist_id),
    })),
    createdAt: m.created_at,
    updatedAt: last.updated_at,
    updatedBy: last.updated_by,
    menuUpdatedAt: m.updated_at,
    locked: m.is_locked,
  };
};

const SLUG = /^[a-z][a-z0-9-]{0,29}$/;

/** 영상 분류 모두(홈페이지 메뉴 순서) — 목록 화면 */
export const loadVideoSections = async (db: Db): Promise<VideoSection[]> => {
  const { data, error } = await db
    .from('menus')
    .select(SECTION_COLUMNS)
    .eq('area', 'SITE')
    .eq('kind', 'VIDEO')
    .order('sort');
  if (error) throw new Error(`영상 분류를 읽지 못했습니다: ${error.message}`);
  return (data as unknown as SectionRow[]).filter(m => m.path).map(toSection);
};

/** 영문 주소로 분류 하나 — 없으면 null(없는 화면) */
export const loadVideoSection = async (db: Db, slug: string): Promise<VideoSection | null> => {
  if (!SLUG.test(slug)) return null;
  const { data, error } = await db
    .from('menus')
    .select(SECTION_COLUMNS)
    .eq('area', 'SITE')
    .eq('kind', 'VIDEO')
    .like('path', `%/${slug}`);
  if (error) throw new Error(`영상 분류를 읽지 못했습니다: ${error.message}`);
  const hit = (data as unknown as SectionRow[]).find(m => m.path?.split('/').at(-1) === slug);
  return hit ? toSection(hit) : null;
};

const PAGE = 1000;

/**
 * 분류의 받아 둔 영상(미리보기) — 1,000줄씩 끝까지(DB 가 한 번에 1,000줄까지 준다). 첫 쪽에서 전체 줄 수를 함께 받아
 * 나머지 쪽은 한꺼번에 읽는다(쪽마다 기다리지 않게). 읽는 사이 줄이 늘었으면(받기가 도는 중) 이어서 끝까지
 */
export const loadPreviewVideos = async (db: Db, slug: string): Promise<PreviewVideo[]> => {
  const read = async (from: number, withCount = false) => {
    const { data, count, error } = await db
      .from('youtube_videos')
      .select(
        'video_id, playlist_ids, title, thumbnail, published_at',
        withCount ? { count: 'exact' } : undefined
      )
      .eq('page', slug)
      .order('position')
      .order('video_id')
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`영상을 읽지 못했습니다: ${error.message}`);
    return { data, count };
  };
  const first = await read(0, true);
  const out: PreviewVideo[] = [...first.data];
  if (first.data.length < PAGE) return out;
  const starts: number[] = [];
  for (let from = PAGE; from < (first.count ?? 0); from += PAGE) starts.push(from);
  const pages = await Promise.all(starts.map(from => read(from)));
  let last = first.data;
  for (const page of pages) {
    out.push(...page.data);
    last = page.data;
  }
  for (let from = PAGE * (starts.length + 1); last.length === PAGE; from += PAGE) {
    last = (await read(from)).data;
    out.push(...last);
  }
  return out;
};

/** 교회 채널의 재생목록(채널 순서) + 마지막으로 받은 때 — 카테고리에 넣을 재생목록 고르기 */
export const loadChannelPlaylists = async (
  db: Db
): Promise<{ list: ChannelPlaylist[]; syncedAt: string | null }> => {
  const { data, error } = await db
    .from('youtube_channel_playlists')
    .select('playlist_id, title, item_count, thumbnail, synced_at')
    .order('position');
  if (error) throw new Error(`채널 재생목록을 읽지 못했습니다: ${error.message}`);
  return {
    list: data.map(p => ({
      id: p.playlist_id,
      title: p.title,
      count: p.item_count,
      thumbnail: p.thumbnail ?? '',
    })),
    syncedAt: data.reduce<string | null>(
      (a, p) => (a === null || p.synced_at > a ? p.synced_at : a),
      null
    ),
  };
};
