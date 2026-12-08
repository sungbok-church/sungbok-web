import {
  loadMyDepartmentLimit,
  requirePermission,
} from '@/domains/admin/api/server/adminContext.server';
import { loadWorshipGroups } from '@/domains/admin/api/server/worship.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { ScreenHeader } from '@/domains/admin/components/features/AdminSession';
import { FormScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import {
  type WorshipGroup,
  WorshipScheduleForm,
} from '@/domains/admin/components/widgets/WorshipScheduleForm';
import { can } from '@/domains/admin/lib/adminNav';
import { DEPARTMENT_INFO } from '@/domains/next-generation/config/departmentInfo';
import { DEPARTMENT_SLUGS, fromDbSlug } from '@/domains/next-generation/config/departmentSlug';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { redirect } from 'next/navigation';

// 줄과 수정 시각을 서버에서 읽어야 해 화면 전체가 오는 대로(Deferred — ADR 0027), 오기 전에는 폼 뼈대
export const instant = true;

// 예배 시간표 고치기(2026-11-30) — 보기 화면의 [수정] 으로 온다(2026-12-01 사용자). 장년 · 부서 무리마다 카드, 아래 [저장] 하나로
// 바뀐 무리를 모두 저장하고 보기로(저장하면 바로 공개 — 홈 히어로 · 다음세대 부서와 같은 모양). 고칠 수 없으면 보기로. 부서 범위가 정해진 사람은 자기 부서 무리만.
export default function AdminWorshipEditPage() {
  return <Deferred content={worshipScreen()} fallback={<FormScreenSkeleton />} />;
}

const worshipScreen = async () => {
  const supabase = await createSupabaseServerClient();
  const [ctx, limit, groups] = await Promise.all([
    requirePermission('worship', 'READ'),
    // 왼쪽 메뉴(레이아웃)와 같은 읽기 — 한 요청 안에서 한 번
    loadMyDepartmentLimit(),
    loadWorshipGroups(supabase),
  ]);
  if (!can(ctx.permissions, 'worship', 'UPDATE')) redirect('/admin/worship');
  const mine = limit.data ? fromDbSlug(limit.data) : null;
  const list: WorshipGroup[] = [
    ...(mine ? [] : [{ department: null, title: '장년 예배', rows: groups.adult }]),
    ...DEPARTMENT_SLUGS.filter(s => !mine || s === mine).map(s => ({
      department: s,
      title: `${DEPARTMENT_INFO[s].name} 예배`,
      rows: groups.departments[s],
    })),
  ];
  return (
    <>
      <ScreenHeader menuKey="worship" fallback="예배 시간표" />
      <WorshipScheduleForm groups={list} cancelHref="/admin/worship" />
    </>
  );
};
