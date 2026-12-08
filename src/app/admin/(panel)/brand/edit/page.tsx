import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import { loadAdminNav, requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { loadAdminBrand } from '@/domains/admin/api/server/brand.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { FormScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { BrandForm } from '@/domains/admin/components/widgets/BrandForm';
import { can, screenLabel } from '@/domains/admin/lib/adminNav';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { redirect } from 'next/navigation';

// 폼은 원래 값이 있어야 그릴 수 있어 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027), 오기 전에는 폼 뼈대
export const instant = true;

// 로고 · 파비콘 고치기(2026-12-01) — 보기 화면의 [수정] 으로 온다. 저장하면 바로 공개되고 보기 화면으로. 고칠 수 없으면 보기로.
export default function AdminBrandEditPage() {
  return <Deferred content={brandScreen()} fallback={<FormScreenSkeleton />} />;
}

const brandScreen = async () => {
  const supabase = await createSupabaseServerClient();
  const [ctx, nav, brand] = await Promise.all([
    requirePermission('brand', 'READ'),
    loadAdminNav(),
    loadAdminBrand(supabase),
  ]);
  if (!can(ctx.permissions, 'brand', 'UPDATE')) redirect('/admin/brand');
  if (!brand) return <MissingItem back={{ href: '/admin/brand', label: '로고 · 파비콘으로' }} />;
  return (
    <>
      <PageHeader title={screenLabel(nav, 'brand', '로고 · 파비콘')} />
      <BrandForm key={brand.updatedAt} brand={brand} cancelHref="/admin/brand" />
    </>
  );
};
