import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import { loadAdminNav, requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { loadAdminTraining } from '@/domains/admin/api/server/aboutLists.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { FormScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { TrainingForm } from '@/domains/admin/components/widgets/TrainingForm';
import { can, screenLabel } from '@/domains/admin/lib/adminNav';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { redirect } from 'next/navigation';

// 폼은 원래 값이 있어야 그릴 수 있어 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027), 오기 전에는 폼 뼈대
export const instant = true;

// 양육·훈련 고치기(2026-12-07) — 보기 화면의 [수정] 으로 온다. 저장하면 바로 공개되고 보기 화면으로. 조회만이면 보기 화면으로.
export default function Page() {
  return <Deferred content={screen()} fallback={<FormScreenSkeleton />} />;
}

const screen = async () => {
  const supabase = await createSupabaseServerClient();
  const [ctx, nav, page] = await Promise.all([
    requirePermission('training', 'READ'),
    loadAdminNav(),
    loadAdminTraining(supabase),
  ]);
  if (!can(ctx.permissions, 'training', 'UPDATE')) redirect('/admin/training');
  if (!page) return <MissingItem back={{ href: '/admin', label: '대시보드로' }} />;
  return (
    <>
      <PageHeader title={screenLabel(nav, 'training', '양육·훈련')} />
      <TrainingForm
        key={page.updatedAt}
        userId={ctx.user.id}
        updatedAt={page.updatedAt}
        initial={page.stages}
      />
    </>
  );
};
