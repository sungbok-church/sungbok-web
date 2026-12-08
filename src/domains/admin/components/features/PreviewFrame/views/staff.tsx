'use client';

// 미리보기 틀의 한 메뉴 화면 — 메뉴마다 파일을 나눠 그 메뉴의 공개 부품만 받는다(PreviewFrame 의 useView, 2026-12-08 점검 — 전에는
// 틀 하나가 13종을 모두 받았다). 저장 전 값을 공개 화면과 같은 변환으로 그린다.
import type { PreviewPayload } from '@/domains/admin/lib/preview';
import { staffMembers } from '@/domains/about/api/staff';
import { StaffGrid } from '@/domains/about/components/widgets/StaffList';
import { readSupabaseEnv } from '@/shared/api/supabase/env';

export default function StaffPreview({
  payload,
}: {
  payload: Extract<PreviewPayload, { menu: 'staff' }>;
}) {
  // 섬기는 이들의 명단(맨 위 담임목사 칸은 «원로 · 담임목사» 에서 — 그리지 않는다). 공개 화면과 같은 변환(staffMembers) —
  // 직분 순서 · 이름은 수정 화면의 탭(공통코드 STAFF_ROLE)
  const v = payload.values.members;
  const members = staffMembers(
    v.map(m => ({
      role_id: m.roleId,
      name: m.name,
      duties: m.duties.split('\n').map(l => l.trim()),
      photo: m.photo?.path ?? null,
      legacy: m.photo ? null : m.legacy,
    })),
    payload.values.roles,
    v.flatMap(m => (m.photo ? [{ ...m.photo, variants: m.photo.variants ?? null }] : [])),
    readSupabaseEnv()?.url ?? ''
  );
  return <StaffGrid members={members} />;
}
