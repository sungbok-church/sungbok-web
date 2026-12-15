// 홈 «최신 설교» · «주일 광고» 두 구역이 같이 쓰는 모양 · 값(2026-12-15 시안 R2) — 글 5 : 영상 8 로 좌우를 엇갈린다.

/** 두 구역의 칸 — 각자 `lg:grid-cols-[…]` 로 글 · 영상 비율과 좌우를 정한다 */
export const SPLIT_GRID = 'grid items-center gap-8 lg:gap-14';
export const SCREEN_CLASS =
  'bg-b1-text relative aspect-video w-full overflow-hidden rounded-2xl lg:rounded-3xl';
/** 영상 오른쪽 위 조작(일시정지 · 소리) 자리 */
export const CONTROL_BAR = 'absolute top-2.5 right-2.5 z-20 flex gap-2 lg:top-5 lg:right-5';
/** 영상 위 단추 — 어두운 유리(/60 — 흰 영상 위에서도 흰 글씨 대비 4.5:1 이상, 라이브와 같다) */
export const CONTROL_BTN =
  'text-caption inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-white/25 bg-black/60 font-medium text-white backdrop-blur-md transition-colors hover:bg-black/70 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none';
export const GO_CLASS =
  'bg-b1-text text-label hover:bg-b1-text/90 focus-visible:ring-b1-accent inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 font-medium text-white no-underline outline-none focus-visible:ring-2 focus-visible:ring-offset-2';
