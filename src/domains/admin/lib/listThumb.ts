// 콘텐츠 목록의 썸네일(2026-11-30 C안) — 파일 묶음의 첫 그림 한 장과 파일 수. 묶음의 파일 줄을 다 읽지 않게
// 표지는 DB 가 순서대로 한 장만(LIST_COVER_TABLE 에 order · limit), 장수는 따로 센다. 순수 데이터 · 함수.

/** 목록 select 에 넣는 칸 — 표지(cover, 한 장) · 장수(pages, 개수만) */
export const LIST_COVER =
  'cover:file_lists(files(path, kind, width, height, sort, variants)), pages:file_lists(files(count))';

/** 표지 묶음 — `.order('sort', { referencedTable })` · `.limit(1, { referencedTable })` 에 넘긴다 */
export const LIST_COVER_TABLE = 'cover.files';

export type ListFile = {
  path: string;
  kind: string;
  width: number | null;
  height: number | null;
  sort: number;
  variants: unknown;
};

export const coverFile = (
  cover: { files: ListFile[] } | null | undefined,
  pages: { files: { count: number }[] } | null | undefined
): { cover: ListFile | null; count: number } => {
  const first = cover?.files?.[0];
  return { cover: first?.kind === 'IMAGE' ? first : null, count: pages?.files?.[0]?.count ?? 0 };
};
