// 이미 올린 주보 · 앨범 그림에 폭별 파일을 덧붙이는 일회 작업(scripts/backfill-variants.mjs)의 판단 — 순수 함수.
// 폭 · 이름 규칙은 관리자 화면이 올릴 때와 같다(src/domains/admin/lib/fileUpload.ts 의 VARIANT_WIDTHS · 경로 모양).

/** 폭별 파일을 덧붙일 메뉴(2026-12-01 사용자 — 주보 · 앨범도 공개 목록 · 썸네일이 작은 파일을 받게) */
export const BACKFILL_MENUS = ['bulletin', 'album'];

/** 올릴 때와 같은 폭 */
export const VARIANT_WIDTHS = [640, 960, 1280, 1920];

/** 이 파일 줄에 폭별 파일을 만들까 — 대상 메뉴의 그림이고, 아직 없고, 가장 작은 폭보다 넓을 때 */
export const needsVariants = row =>
  row.kind === 'IMAGE' &&
  BACKFILL_MENUS.includes(row.path.split('/')[0]) &&
  !(Array.isArray(row.variants) && row.variants.length > 0) &&
  Number.isInteger(row.width) &&
  Number.isInteger(row.height) &&
  row.width > VARIANT_WIDTHS[0];

/** 원본보다 좁은 폭마다의 크기 — 비율대로, 높이는 반올림 */
export const variantTargets = (width, height) =>
  VARIANT_WIDTHS.filter(w => w < width).map(w => ({
    width: w,
    height: Math.round((height * w) / width),
  }));

/** 원본과 같은 묶음 폴더에 새 파일 id 로(.webp) */
export const variantPath = (originalPath, fileId) =>
  `${originalPath.slice(0, originalPath.lastIndexOf('/'))}/${fileId}.webp`;
