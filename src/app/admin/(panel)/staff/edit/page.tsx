import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import { loadAdminNav, requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { loadAdminStaff } from '@/domains/admin/api/server/aboutLists.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { FormScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { StaffForm } from '@/domains/admin/components/widgets/StaffForm';
import { can, screenLabel } from '@/domains/admin/lib/adminNav';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/shared/components/ui/empty';
import { redirect } from 'next/navigation';

// 폼은 원래 값이 있어야 그릴 수 있어 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027), 오기 전에는 폼 뼈대
export const instant = true;

// 섬기는 이들 고치기(2026-12-07) — 보기 화면의 [수정] 으로 온다. 저장하면 바로 공개되고 보기 화면으로. 조회만이면 보기 화면으로.
export default function Page() {
  return <Deferred content={screen()} fallback={<FormScreenSkeleton />} />;
}

const screen = async () => {
  const supabase = await createSupabaseServerClient();
  const [ctx, nav, page] = await Promise.all([
    requirePermission('staff', 'READ'),
    loadAdminNav(),
    loadAdminStaff(supabase),
  ]);
  if (!can(ctx.permissions, 'staff', 'UPDATE')) redirect('/admin/staff');
  if (!page) return <MissingItem back={{ href: '/admin', label: '대시보드로' }} />;
  return (
    <>
      <PageHeader title={screenLabel(nav, 'staff', '섬기는 이들')} />
      {page.roles.length > 0 ? (
        <StaffForm
          key={page.updatedAt}
          userId={ctx.user.id}
          updatedAt={page.updatedAt}
          initial={page.members}
          roles={page.roles}
        />
      ) : (
        // 직분(공통코드 STAFF_ROLE)이 모두 꺼졌고 명단도 비었다 — 탭이 하나도 없다
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>쓰는 직분이 없습니다</EmptyTitle>
            <EmptyDescription>«코드 관리» 의 직분에서 켜거나 더한 뒤 고칩니다.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </>
  );
};
