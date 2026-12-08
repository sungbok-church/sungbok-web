import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { loadAdminPastor } from '@/domains/admin/api/server/pastor.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { FormScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { PastorForm } from '@/domains/admin/components/widgets/PastorForm';
import { can } from '@/domains/admin/lib/adminNav';
import { pastorRoleSchema } from '@/domains/admin/lib/input/pastorInput';
import { PASTOR_ROLE_LABEL } from '@/domains/about/api/pastors';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { notFound, redirect } from 'next/navigation';

// 폼은 원래 값이 있어야 그릴 수 있어 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027), 오기 전에는 폼 뼈대
export const instant = true;

type Params = Promise<{ role: string }>;

// 원로목사 · 담임목사 고치기(2026-12-07) — 보기 화면의 [수정] 으로 온다. 저장하면 바로 공개되고 보기 화면으로. 조회만이면 보기로.
export default function AdminPastorEditPage({ params }: { params: Params }) {
  return <Deferred content={pastorScreen(params)} fallback={<FormScreenSkeleton />} />;
}

const pastorScreen = async (params: Params) => {
  const path = (await params).role;
  const role = pastorRoleSchema.safeParse(path);
  if (!role.success) notFound();
  const supabase = await createSupabaseServerClient();
  const [ctx, pastor] = await Promise.all([
    requirePermission('pastors', 'READ'),
    loadAdminPastor(supabase, role.data),
  ]);
  if (!can(ctx.permissions, 'pastors', 'UPDATE')) redirect(`/admin/pastors/${path}`);
  if (!pastor) return <MissingItem back={{ href: '/admin', label: '대시보드로' }} />;
  return (
    <>
      <PageHeader title={PASTOR_ROLE_LABEL[role.data]} />
      <PastorForm
        key={pastor.updatedAt}
        userId={ctx.user.id}
        role={role.data}
        rolePath={path}
        updatedAt={pastor.updatedAt}
        initial={pastor.values}
      />
    </>
  );
};
