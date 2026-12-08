// 설교 시트지 한 건의 화면 모델 — 공개 로더(resourcesLoad, DB 의 줄)와 관리자 미리보기(폼의 지금 값)가 같은 함수를 쓴다
// (미리보기가 공개 화면과 어긋나지 않게). 순수 — 서버 전용이 아니어서 브라우저의 미리보기도 가져다 쓴다.
import { MEDIA_BUCKET, storagePublicUrl } from '@/shared/lib/storageUrl';
import { toUploadedPhoto } from '@/shared/lib/uploadedPhoto';

import type { Resource, ResourceRef, ResourceSection } from './resource.types';

type ModelFile = {
  kind: string;
  path: string;
  width?: number | null;
  height?: number | null;
  /** 폭별 파일 [[가로, 경로], …] — 페이지의 문서 칸이 쓴다(«크게 보기» 는 원본) */
  variants?: unknown;
};

export type ResourceModelInput = {
  id: string;
  section: ResourceSection;
  group: string;
  /** 회차 — 1 이상의 정수일 때만 */
  episode?: number;
  title: string;
  /** 사용 날짜(YYYY-MM-DD) — 있으면 연도는 쓰지 않는다 */
  date?: string;
  year?: string;
  passage?: string;
  /** 원본 파일(첫 파일) — PDF · 한글이면 내려받기 파일이 된다 */
  original?: { kind: string; path: string; name: string };
  /** 미리보기 쪽 그림 — 순서대로(DB 는 sort, 폼은 목록 순서) */
  pages: readonly ModelFile[];
  videoIds: readonly string[];
};

export const toResource = (r: ResourceModelInput, baseUrl: string): Resource => {
  const url = (path: string) => storagePublicUrl(baseUrl, MEDIA_BUCKET, path);
  const { original } = r;
  return {
    id: r.id,
    status: 'published',
    section: r.section,
    group: r.group,
    ...(r.episode && Number.isInteger(r.episode) && r.episode > 0 ? { episode: r.episode } : {}),
    title: r.title,
    ...(r.date ? { date: r.date } : r.year ? { year: r.year } : {}),
    ...(r.passage ? { passage: r.passage } : {}),
    ...(original && original.kind !== 'IMAGE'
      ? {
          file: {
            url: url(original.path),
            name: original.name,
            kind: original.kind === 'PDF' ? ('pdf' as const) : ('hwp' as const),
          },
        }
      : {}),
    pages: r.pages
      .filter(p => p.kind === 'IMAGE')
      .flatMap(
        p =>
          toUploadedPhoto(baseUrl, { ...p, width: p.width ?? null, height: p.height ?? null }) ?? []
      ),
    videoIds: r.videoIds,
  };
};

/** 목록에 싣는 요약 — 쪽 그림 · 영상 id 를 뺀다(ResourceRef) */
export const toResourceRef = (r: Resource): ResourceRef => {
  const ref: ResourceRef & Partial<Pick<Resource, 'pages' | 'videoIds'>> = { ...r };
  delete ref.pages;
  delete ref.videoIds;
  return ref;
};
