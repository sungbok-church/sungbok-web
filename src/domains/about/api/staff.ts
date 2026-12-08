// 섬기는 이들의 값(2026-12-07 — 관리자 «교회소개 › 섬기는 이들», DB staff_page 한 줄): 직함(목사 · 전도사 · 간사)별 명단 — 이름 ·
// 담당 · 사진. 사진은 묶음(photos_list_id) 안의 그 경로, 올리지 않았으면 레포 사진(legacy), 그것도 없으면 null(빈 자리). 순수 함수.
import type { UploadedPhoto } from '@/shared/lib/photoVariant';
import { toUploadedPhoto } from '@/shared/lib/uploadedPhoto';
import type { StaticImageData } from 'next/image';

import { STAFF_LEGACY_PHOTOS } from './staffPhotos';

export { STAFF_LEGACY_PHOTOS };

export type StaffRole = 'PASTOR' | 'EVANGELIST' | 'COORDINATOR';
/** 화면 순서(목사 → 전도사 → 간사) */
export const STAFF_ROLES: readonly StaffRole[] = ['PASTOR', 'EVANGELIST', 'COORDINATOR'];
export const STAFF_ROLE_LABEL: Record<StaffRole, string> = {
  PASTOR: '목사',
  EVANGELIST: '전도사',
  COORDINATOR: '간사',
};

export type StaffMemberData = {
  role: StaffRole;
  roleLabel: string;
  name: string;
  duties: string[];
  photo: StaticImageData | UploadedPhoto | null;
};

/** 사진 묶음의 파일 줄(공개 로더도 같은 모양으로 읽는다) */
export type StaffFileRow = {
  path: string;
  kind: string;
  width: number | null;
  height: number | null;
  variants: unknown;
};

const isRole = (v: unknown): v is StaffRole => STAFF_ROLES.includes(v as StaffRole);

/** jsonb 명단 + 사진 묶음의 파일 → 화면 값(직함 순서, 같은 직함 안은 적은 순서). 모양이 틀린 줄은 뺀다 */
export const staffMembers = (
  raw: unknown,
  files: readonly StaffFileRow[],
  baseUrl: string
): StaffMemberData[] => {
  const rows = Array.isArray(raw)
    ? raw.filter(
        (o): o is Record<string, unknown> =>
          !!o &&
          typeof o === 'object' &&
          isRole((o as { role?: unknown }).role) &&
          typeof (o as { name?: unknown }).name === 'string' &&
          !!(o as { name: string }).name
      )
    : [];
  const byPath = new Map(files.filter(f => f.kind === 'IMAGE').map(f => [f.path, f]));
  const members = rows.map(o => {
    const file = typeof o.photo === 'string' ? byPath.get(o.photo) : undefined;
    // 목록에 있는 이름만(«constructor» 같은 값이 그대로 조회되어 사진으로 쓰이지 않게)
    const legacy =
      typeof o.legacy === 'string' && Object.hasOwn(STAFF_LEGACY_PHOTOS, o.legacy)
        ? STAFF_LEGACY_PHOTOS[o.legacy]
        : undefined;
    const role = o.role as StaffRole;
    return {
      role,
      roleLabel: STAFF_ROLE_LABEL[role],
      name: o.name as string,
      duties: Array.isArray(o.duties)
        ? o.duties.filter((d): d is string => typeof d === 'string' && !!d)
        : [],
      photo: (file ? toUploadedPhoto(baseUrl, file) : null) ?? legacy ?? null,
    };
  });
  return STAFF_ROLES.flatMap(r => members.filter(m => m.role === r));
};

/** DB 의 처음 값(reference.sql)과 같다 — DB 를 한 번도 읽지 못했을 때(장애 대비 · 빌드) */
export const STAFF_DEFAULTS: StaffMemberData[] = staffMembers(
  (
    [
      ['PASTOR', '이원효', ['수석목사', '4교구'], 'lee-wonhyo'],
      ['PASTOR', '조정한', ['5교구', '실버대학', '미디어'], 'cho-junghan'],
      ['PASTOR', '김정한', ['교육부 총괄', '청년부'], 'kim-junghan'],
      ['PASTOR', '김민기', ['2교구'], 'kim-minki'],
      ['PASTOR', '박병욱', ['3교구', '고등부'], 'park-byungwook'],
      ['PASTOR', '최원재', ['1교구', '중등부'], 'choi-wonjae'],
      ['PASTOR', '임경일', ['찬양 디렉터'], 'lim-kyungil'],
      ['EVANGELIST', '최미정', ['1-6교구'], 'choi-mijung'],
      ['EVANGELIST', '최주찬', ['초등부', '영어예배부'], 'choi-juchan'],
      ['COORDINATOR', '심흥숙', ['1교구'], 'shim-heungsook'],
      ['COORDINATOR', '양영복', ['2교구'], 'yang-youngbok'],
      ['COORDINATOR', '정화경', ['3교구'], 'jung-hwakyung'],
      ['COORDINATOR', '이옥근', ['4교구', '유치부 부장'], 'lee-okgeun'],
      ['COORDINATOR', '신미자', ['5교구'], 'shin-mija'],
      ['COORDINATOR', '이진희', ['영아부', '행정'], 'lee-jinhee'],
      ['COORDINATOR', '이명화', ['유치부'], 'lee-myunghwa'],
      ['COORDINATOR', '천지현', ['유년부', '예배지원'], 'chun-jihyun'],
    ] as const
  ).map(([role, name, duties, legacy]) => ({ role, name, duties, photo: null, legacy })),
  [],
  ''
);
