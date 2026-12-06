import type { NewsVideoFeed } from '@/domains/news/api/news.types';

// 영상 화면(목록 + 한 편)을 쓰는 페이지의 이름과 주소.
//
// 예배의 분류(주일예배 · 금요 …)는 관리자 «메뉴 관리» › 예배 › 분류에서 더하고 지운다(ADR 0034). 분류 하나 = 영상 페이지 하나,
// 페이지 이름 = 분류의 영문 주소(`/worship/<이름>`). 어느 유튜브 재생목록을 보일지 · 칩 방식은 DB(menus · video_playlists)가
// 정본이고, 여기서는 이름 모양만 본다 — 그런 분류가 있는지는 DB 를 읽는 쪽(worshipVideo.server · 메뉴 레이아웃)이 판정한다.
//
// 교회소식의 영상 메뉴(주일광고 · 성복의 뜰)도 같은 영상 화면을 쓴다(2026-11-13). 영상은 재생목록이 아니라
// 관리자가 등록한 게시글(게시글 하나 = 유튜브 영상 하나, domains/news)에서 온다.

/** 영상 화면을 쓰는 페이지 — 예배 분류(영문 주소) 또는 교회소식 영상 메뉴 */
export type VideoPage = string;

const NEWS_PATH: Record<NewsVideoFeed, string> = {
  announcements: '/news/announcements',
  garden: '/news/garden',
};

// DB guard_menus 의 영문 주소 규칙과 같다
const SLUG = /^[a-z][a-z0-9-]{0,29}$/;

/** 교회소식 영상 메뉴(등록한 게시글에서 오는 영상)인지 */
export const isNewsVideoPage = (v: unknown): v is NewsVideoFeed =>
  typeof v === 'string' && Object.hasOwn(NEWS_PATH, v);

/** 예배 분류(재생목록에서 오는 영상) 이름 모양인지 — Route Handler 가 임의 값으로 DB · 유튜브를 부르지 않게 */
export const isWorshipPage = (v: unknown): v is VideoPage =>
  typeof v === 'string' && SLUG.test(v) && !isNewsVideoPage(v);

/** 영상 페이지 이름 모양인지(예배 분류 또는 교회소식 영상 메뉴) */
export const isVideoPage = (v: unknown): v is VideoPage => isNewsVideoPage(v) || isWorshipPage(v);

/** 영상 페이지 주소 — 영상 id 가 없으면 목록(/worship/sunday), 있으면 그 한 편(/worship/sunday/영상id). */
export const sermonPath = (page: VideoPage, videoId?: string): string => {
  const base = isNewsVideoPage(page) ? NEWS_PATH[page] : `/worship/${page}`;
  return videoId ? `${base}/${encodeURIComponent(videoId)}` : base;
};
