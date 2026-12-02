// 붙어 있는 부드러운 스크롤(Lenis) — 마우스 기기에서만 늦게 붙으므로(app/_smoothScroll) 화면들은 라이브러리를 직접 가져오지 않고
// 여기서 받는다(가져오면 폰도 라이브러리를 받는다). 없으면 null — 기본 스크롤(window.scrollTo · scrollIntoView)로 한다.
// 구독하지 않고 쓸 때 읽는다 — 붙고 떨어질 때마다 화면의 스크롤 효과가 다시 돌아 사용자가 옮긴 위치를 되돌리지 않게.

/** 화면이 쓰는 기능만 — Lenis 인스턴스가 이 모양을 갖는다. 요소를 주면 헤더 보정(scroll-padding · scroll-margin)까지 읽는다 */
export type SmoothScroller = {
  scrollTo: (
    target: number | HTMLElement,
    options?: { immediate?: boolean; force?: boolean }
  ) => void;
  resize: () => void;
};

let current: SmoothScroller | null = null;

/** app/_smoothScroll 이 붙을 때 · 떨어질 때 부른다 */
export const setSmoothScroller = (scroller: SmoothScroller | null) => {
  current = scroller;
};

/** 지금 붙어 있는 부드러운 스크롤 — 없으면 null */
export const getSmoothScroller = (): SmoothScroller | null => current;
