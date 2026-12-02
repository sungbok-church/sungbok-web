// 묶음(file_lists)의 파일 줄 → 관리자 폼의 파일 목록 — 관리자 읽기(주보 · 앨범 · 시트지 · 부서 · 히어로 · 로고)가 함께 쓴다. 순수.
// 공개 화면 쪽 변환은 shared/lib/uploadedPhoto(toUploadedPhoto — 공개 주소 · 폭별 파일).
import type { FileItem } from './input/fileInput';

export type FileRow = {
  path: string;
  kind: FileItem['kind'];
  width: number | null;
  height: number | null;
  bytes: number;
  original_name: string;
  alt: string | null;
  sort: number;
  /** 폭별 파일 — 부서 · 히어로 사진만 읽는다 */
  variants?: unknown;
};

/** 묶음의 파일 줄(순서 무관) → 화면의 파일 목록(순서대로) */
export const toFileItems = (rows: readonly FileRow[]): FileItem[] =>
  [...rows]
    .sort((a, b) => a.sort - b.sort)
    .map(f => ({
      path: f.path,
      kind: f.kind,
      width: f.width,
      height: f.height,
      bytes: f.bytes,
      originalName: f.original_name,
      alt: f.alt,
      ...(Array.isArray(f.variants) && f.variants.length > 0
        ? { variants: f.variants as [number, string][] }
        : {}),
    }));
