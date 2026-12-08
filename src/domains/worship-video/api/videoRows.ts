// 받아 둔 유튜브 영상 줄(DB youtube_videos — 묶음 E) → 설교 목록. 순수 함수 — 서버 · 시험이 같이 쓴다.
// DB 에는 유튜브 값(제목 · 설명 원문)만 있고, 시리즈 · 회차 · 본문 · 설교자 · 설교일은 여기서 뽑는다(sermonParse) —
// 읽는 규칙을 고치면 다시 받지 않아도 바로 반영된다.

import { sortSermons } from './sermonList';
import { dateInText, parseSermonDescription, parseSermonTitle } from './sermonParse';
import type { Sermon } from './worshipVideo.types';
import { seoulDate } from '@/shared/lib/seoulDate';

/** 재생목록에서 받은 영상 한 편 — 유튜브 값만(어느 재생목록인지는 받는 쪽이 붙인다) */
export type PlaylistVideo = {
  video_id: string;
  /** 페이지 안의 순서(0 부터) */
  position: number;
  title: string;
  description: string;
  /** 영상을 올린(공개한) 시각 */
  published_at: string | null;
  /** 재생목록에 넣은 시각 — 올린 시각이 없을 때만 쓴다 */
  added_at: string | null;
  thumbnail: string;
  poster: string;
};

/**
 * DB youtube_videos 한 줄(페이지 칸 제외) — 동기화(youtubeSync.server)가 넣고 영상 페이지가 읽는다. 영상 하나에 한 줄이고,
 * playlist_ids 는 그 페이지의 재생목록 중 이 영상이 든 것 모두(DB 함수 replace_youtube_videos 가 모은다) — 카테고리를 찾는다
 */
export type VideoRow = PlaylistVideo & { playlist_ids: string[] };

/** 받기(youtubeSync.server)가 DB 함수에 보내는 줄 — (재생목록, 영상)마다 하나. DB 가 영상마다 playlist_ids 로 모은다 */
export type PlaylistRow = PlaylistVideo & { playlist_id: string };

/** 예배 분류의 카테고리 하나(관리자가 정한 이름 · 담은 재생목록) — 영상 목록 위 고르기 단추(ADR 0034) */
export type VideoCategory = { name: string; playlistIds: string[] };

type Sorted = { sort: number };
/** DB 의 sort 칸 순서로(DB 는 묶어 읽은 줄을 순서 없이 준다) */
export const bySort = <T extends Sorted>(list: readonly T[]): T[] =>
  [...list].sort((a, b) => a.sort - b.sort);

/**
 * 분류가 받을 재생목록 — 카테고리 순서 · 그 안의 재생목록 순서대로, 두 카테고리에 같은 재생목록은 한 번. 순수.
 * DB 의 video_categories(sort, video_playlists(playlist_id, sort)) 모양 그대로 받는다.
 */
export const categoryPlaylistIds = (
  categories: readonly (Sorted & {
    video_playlists: readonly (Sorted & { playlist_id: string })[];
  })[]
): string[] => [
  ...new Set(bySort(categories).flatMap(c => bySort(c.video_playlists).map(p => p.playlist_id))),
];

export type VideoLibrary = { sermons: Sermon[]; descriptions: Map<string, string> };

// 설교일은 «어느 주일»인지가 뜻이라 시각이 아닌 서울 달력 날짜로 다룬다(seoulDate — 토요일 밤 UTC 에 올린 주일 새벽 영상).

// 띄어쓰기만 다른 시리즈 이름(«마태복음 강해»·«마태복음강해»)은 한 시리즈다 — 가장 최근 편의 표기로 맞춘다.
// 맞추지 않으면 칩이 둘로 갈리고 편수·이전/다음 편이 반쪽씩 나뉜다. sorted 는 최신순.
const unifySeriesNames = (sorted: Sermon[]): Sermon[] => {
  const names = new Map<string, string>();
  return sorted.map(s => {
    const key = s.series.replace(/\s+/g, '');
    const name = names.get(key) ?? s.series;
    names.set(key, name);
    return name === s.series ? s : { ...s, series: name };
  });
};

// 화면은 설교의 묶음(series) 칸으로 옆 목록 · 이전/다음을 정한다 — 카테고리 페이지는 첫 카테고리로 채운다(칩 · 거르기는
// categories 칸 — 한 영상이 두 카테고리에 들 수 있다). 시리즈가 아닌 칸으로 묶으니 회차를 빼고(묶음 안의 회차 순서가 섞이지
// 않게) «시리즈 N편» 은 절기·주제 칸에 남겨 표시한다. 어느 카테고리에도 없는 영상은 null(뺀다).
const inCategories = (
  s: Sermon,
  playlistIds: readonly string[],
  categories: readonly VideoCategory[]
): Sermon | null => {
  const names = [
    ...new Set(
      categories.filter(c => c.playlistIds.some(id => playlistIds.includes(id))).map(c => c.name)
    ),
  ];
  if (names.length === 0) return null;
  const { no, occasion, ...rest } = s;
  const tag = no !== undefined ? `${s.series} ${no}편` : occasion;
  return { ...rest, series: names[0], categories: names, ...(tag && { occasion: tag }) };
};

/**
 * 영상 줄 → 설교 목록(날짜 최신순) + 설명 본문(설교일 줄을 뺀 것). 날짜를 알 수 없는 영상은 뺀다(정렬할 수 없다).
 * categories(예배 분류의 카테고리, 관리자 순서)를 주면 영상마다 든 카테고리를 채우고 어느 카테고리에도 없는 영상은 뺀다
 * (없으면 — 교회소식 — 제목의 시리즈로 묶는다).
 */
export const rowsToLibrary = (
  rows: readonly VideoRow[],
  categories?: readonly VideoCategory[]
): VideoLibrary => {
  const playlistsOf = new Map(rows.map(r => [r.video_id, r.playlist_ids]));
  const sermons: Sermon[] = [];
  const descriptions = new Map<string, string>();
  for (const r of rows) {
    const description = parseSermonDescription(r.description);
    const sermonDate = description.date ?? dateInText(r.title);
    const date = sermonDate ?? seoulDate(r.published_at) ?? seoulDate(r.added_at);
    if (!date) continue;
    const { series, no, occasion, title, passage, preacher } = parseSermonTitle(r.title);
    descriptions.set(r.video_id, description.body);
    sermons.push({
      id: r.video_id,
      title,
      series,
      ...(no !== undefined && { no }),
      ...(occasion && { occasion }),
      ...(passage && { passage }),
      ...(preacher && { preacher }),
      date,
      dateFrom: sermonDate ? 'sermon' : 'upload',
      thumbnail: r.thumbnail,
      poster: r.poster,
    });
  }
  // 제목의 시리즈 띄어쓰기를 먼저 맞춘다(«시리즈 N편» 표시도 맞춘 이름으로). 카테고리 이름은 관리자가 정한 그대로
  const unified = unifySeriesNames(sortSermons(sermons));
  if (!categories) return { sermons: unified, descriptions };
  const grouped: Sermon[] = [];
  for (const s of unified) {
    const c = inCategories(s, playlistsOf.get(s.id) ?? [], categories);
    if (c) grouped.push(c);
    // 목록에서 뺀 영상은 설명도 주지 않는다(목록에 없는 id 는 null — fetchSermonDescription)
    else descriptions.delete(s.id);
  }
  return { sermons: grouped, descriptions };
};
