// 문서·그림 열람기의 확대 단계(순수) — 자료실 열람기와 주보·앨범의 «크게 보기» 가 같이 쓴다.

/** «맞춤» — 종이 전체가 칸에 꼭 들어가는 배율(fitWidth) */
export const ZOOM_FIT = 1;
export const ZOOM_MAX = 3;
const ZOOM_STEP = 0.5;

/** 한 단계(50%) 확대·축소 — 100%~300% 를 벗어나지 않는다. */
export const stepZoom = (zoom: number, dir: 1 | -1): number =>
  Math.min(ZOOM_MAX, Math.max(ZOOM_FIT, zoom + dir * ZOOM_STEP));

export const zoomLabel = (zoom: number): string => `${Math.round(zoom * 100)}%`;

/**
 * «맞춤»(100%) 의 종이 폭 — 종이 전체(가로 · 세로)가 칸에 들어가는 가장 큰 폭. aspect 는 종이의 가로 ÷ 세로.
 * 칸을 아직 재지 못했으면 0(부르는 쪽이 폭 100% 로 둔다)
 */
export const fitWidth = (area: { width: number; height: number }, aspect: number): number =>
  Math.max(0, Math.floor(Math.min(area.width, area.height * aspect)));

/**
 * 배율을 바꿀 때 «보던 곳» — 기준점(칸 안의 위치: 가운데 또는 두 번 누른 곳)이 종이의 어디(0~1)인지. 한 축.
 * viewStart 는 지금 스크롤, paperStart 는 스크롤 내용 안에서 종이가 시작하는 곳
 */
export const paperRatio = (
  anchor: number,
  viewStart: number,
  paperStart: number,
  paperSize: number
): number =>
  paperSize > 0 ? Math.min(1, Math.max(0, (anchor + viewStart - paperStart) / paperSize)) : 0.5;

/** 바뀐 종이에서 그 비율의 자리를 기준점에 두는 스크롤(한 축) */
export const scrollToRatio = (
  ratio: number,
  paperStart: number,
  paperSize: number,
  anchor: number
): number => Math.max(0, paperStart + ratio * paperSize - anchor);
