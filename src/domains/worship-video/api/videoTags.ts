// 영상 페이지(예배 · 주일광고 · 성복의 뜰)의 서버 캐시 태그 — 공개 읽기(worshipVideo.server 의 cacheTag)와
// 관리자 저장(NEWS_FEEDS.cacheTag → updateTag)이 같은 이름을 쓰게 한곳에 둔다. 순수.

/** 영상 페이지 하나(`sunday` · `announcements` · `garden` …)의 캐시 태그 */
export const videoPageTag = (page: string): string => `video-page-${page}`;
