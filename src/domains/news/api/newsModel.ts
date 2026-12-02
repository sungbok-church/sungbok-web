// 주보 한 호 · 교회앨범 한 건의 화면 모델 — 공개 로더(bulletinLoad · albumLoad, DB 의 줄)와 관리자 미리보기(폼의 지금 값)가
// 같은 함수를 쓴다(미리보기가 공개 화면과 어긋나지 않게). 순수 — 서버 전용이 아니어서 브라우저의 미리보기도 가져다 쓴다.
import { toUploadedPhoto } from '@/shared/lib/uploadedPhoto';

import type { Album, BulletinIssue, NewsImage } from './news.types';

/** 묶음의 파일 하나 — 순서는 부르는 쪽이 맞춰 준다(DB 는 sort, 폼은 목록 순서) */
export type ModelFile = {
  kind: string;
  path: string;
  width: number | null;
  height: number | null;
  variants?: unknown;
};

/** 그림만 순서대로 — 원본 + 폭별 파일. 크기를 모르는 그림 · PDF 는 뺀다 */
const photos = (files: readonly ModelFile[], baseUrl: string): NewsImage[] =>
  files.filter(f => f.kind === 'IMAGE').flatMap(f => toUploadedPhoto(baseUrl, f) ?? []);

/** 주보 한 호 — 주소 id 는 날짜 */
export const toIssue = (
  date: string,
  files: readonly ModelFile[],
  baseUrl: string
): BulletinIssue => ({ id: date, status: 'published', date, pages: photos(files, baseUrl) });

/** 교회앨범 한 건 — 폭별 파일은 표지(첫 장)만 쓴다(목록 표지 · 큰 표지). 크게 보기는 원본이라 나머지는 비워 넘기는 값을 줄인다 */
export const toAlbum = (
  album: { id: string; title: string; category: string },
  files: readonly ModelFile[],
  baseUrl: string
): Album => ({
  ...album,
  status: 'published',
  images: photos(files, baseUrl).map((img, i) => (i === 0 ? img : { ...img, variants: [] })),
});
