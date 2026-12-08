// 섬기는 이들의 값(2026-12-07 — 관리자 «교회소개 › 섬기는 이들», DB staff_page 한 줄): 직분별 명단 — 이름 · 담당 · 사진. 직분은
// 공통코드 STAFF_ROLE(다음세대 부서 담당자와 같은 코드 — «코드 관리» 에서 이름 · 순서를 고치면 여기도 바뀐다, 2026-12-08)의 id(role_id).
// 사진은 묶음(photos_list_id) 안의 그 경로, 올리지 않았으면 레포 사진(legacy), 그것도 없으면 null(빈 자리). 순수 함수.
import type { UploadedPhoto } from '@/shared/lib/photoVariant';
import { toUploadedPhoto } from '@/shared/lib/uploadedPhoto';
import type { StaticImageData } from 'next/image';

import { STAFF_LEGACY_PHOTOS } from './staffPhotos';

export { STAFF_LEGACY_PHOTOS };

/** 직분 — 공통코드 STAFF_ROLE 의 한 줄. 목록의 순서가 화면 순서(코드의 sort → 만든 때). code 는 옛 모양 줄을 읽을 때 */
export type StaffRoleDef = { id: string; label: string; code?: string };

/**
 * 명단 한 줄의 직분 id — role_id, 없으면 옛 모양(role: 코드 값 PASTOR …)을 그 코드의 id 로. DB 를 먼저 옮기고(role_id 를 더함) 코드를
 * 나중에 배포하는 사이 옛 코드가 저장한 줄도 읽히게(ADR 0037 — role 은 다음 DB 변경에서 지운다). 모르면 ''.
 */
export const memberRoleId = (o: Record<string, unknown>, roles: readonly StaffRoleDef[]) => {
  if (typeof o.role_id === 'string' && o.role_id) return o.role_id;
  return (typeof o.role === 'string' && roles.find(r => r.code === o.role)?.id) || '';
};

/**
 * DB 를 한 번도 읽지 못했을 때(장애 대비 · 빌드)만 쓰는 직분 — reference.sql 의 STAFF_ROLE 처음 값과 같은 이름 · 순서. 진짜 id 를
 * 모르니 id 는 코드 값(기본값 명단 STAFF_DEFAULTS 만 이것을 가리킨다)
 */
export const STAFF_DEFAULT_ROLES: readonly StaffRoleDef[] = [
  { id: 'PASTOR', code: 'PASTOR', label: '목사' },
  { id: 'EVANGELIST', code: 'EVANGELIST', label: '전도사' },
  { id: 'COORDINATOR', code: 'COORDINATOR', label: '간사' },
];

export type StaffMemberData = {
  /** 직분(공통코드) id — 미리보기가 직분마다 첫 사람의 자리를 찾는다 */
  roleId: string;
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

/**
 * jsonb 명단 + 직분(코드 순서) + 사진 묶음의 파일 → 화면 값(직분 순서, 같은 직분 안은 적은 순서). 모양이 틀린 줄(이름 없음 · 직분
 * 목록에 없는 직분)은 뺀다
 */
export const staffMembers = (
  raw: unknown,
  roles: readonly StaffRoleDef[],
  files: readonly StaffFileRow[],
  baseUrl: string
): StaffMemberData[] => {
  const labelOf = new Map(roles.map(r => [r.id, r.label]));
  const rows = Array.isArray(raw)
    ? raw.filter(
        (o): o is Record<string, unknown> =>
          !!o &&
          typeof o === 'object' &&
          labelOf.has(memberRoleId(o as Record<string, unknown>, roles)) &&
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
    const roleId = memberRoleId(o, roles);
    return {
      roleId,
      roleLabel: labelOf.get(roleId) ?? '',
      name: o.name as string,
      duties: Array.isArray(o.duties)
        ? o.duties.filter((d): d is string => typeof d === 'string' && !!d)
        : [],
      photo: (file ? toUploadedPhoto(baseUrl, file) : null) ?? legacy ?? null,
    };
  });
  return roles.flatMap(r => members.filter(m => m.roleId === r.id));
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
  ).map(([role_id, name, duties, legacy]) => ({ role_id, name, duties, photo: null, legacy })),
  STAFF_DEFAULT_ROLES,
  [],
  ''
);
