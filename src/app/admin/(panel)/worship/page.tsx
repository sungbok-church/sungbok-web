import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { loadWorshipGroups } from '@/domains/admin/api/server/worship.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { FormScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import {
  type WorshipGroup,
  WorshipScheduleForm,
} from '@/domains/admin/components/widgets/WorshipScheduleForm';
import { can, screenLabel } from '@/domains/admin/lib/adminNav';
import { DEPARTMENT_INFO } from '@/domains/next-generation/config/departmentInfo';
import { DEPARTMENT_SLUGS, fromDbSlug } from '@/domains/next-generation/config/departmentSlug';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { ExternalLinkIcon } from 'lucide-react';
import { redirect } from 'next/navigation';

// 줄과 수정 시각을 서버에서 읽어야 해 화면 전체가 오는 대로(Deferred — ADR 0027), 오기 전에는 폼 뼈대
export const instant = true;

// 예배 시간표(2026-11-30) — 홈 «이번 주 예배» · 찾아오시는 길 · 다음세대 부서 페이지가 읽는 값. 장년 · 부서 무리마다 고쳐
// 저장한다(저장하면 바로 공개). 조회만이면 공개 시간표. 부서 범위가 정해진 사람은 자기 부서 무리만.
export default function AdminWorshipPage() {
  return <Deferred content={worshipScreen()} fallback={<FormScreenSkeleton />} />;
}

const worshipScreen = async () => {
  const supabase = await createSupabaseServerClient();
  const [ctx, limit, groups] = await Promise.all([
    requirePermission('worship', 'READ'),
    supabase.rpc('my_department_limit'),
    loadWorshipGroups(supabase),
  ]);
  if (!can(ctx.permissions, 'worship', 'UPDATE')) redirect('/location#worship-times');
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
      <PageHeader
        title={screenLabel(ctx.nav, 'worship', '예배 시간표')}
        actions={
          <Button
            variant="outline"
            nativeButton={false}
            render={<a href="/location#worship-times" target="_blank" rel="noreferrer" />}
          >
            <ExternalLinkIcon data-icon="inline-start" />
            사이트에서 보기
          </Button>
        }
      />
      <WorshipScheduleForm groups={list} />
    </>
  );
};
