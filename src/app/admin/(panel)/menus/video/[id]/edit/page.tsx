import { loadAdminNav, requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { loadVideoMenu } from '@/domains/admin/api/server/videoMenu.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { FormScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { VideoMenuForm } from '@/domains/admin/components/widgets/VideoMenuForm';
import { can } from '@/domains/admin/lib/adminNav';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { notFound, redirect } from 'next/navigation';

export const instant = true;

type Props = { params: Promise<{ id: string }> };

// 영상 분류 고치기 · 지우기(ADR 0034) — 메뉴 관리에서 분류 이름을 누르면 온다. 메뉴 수정 권한이 없으면 메뉴 관리로.
export default function AdminVideoMenuEditPage({ params }: Props) {
  return <Deferred content={screen(params)} fallback={<FormScreenSkeleton />} />;
}

const screen = async (params: Props['params']) => {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const [ctx, , menu] = await Promise.all([
    requirePermission('menus', 'READ'),
    loadAdminNav(),
    loadVideoMenu(supabase, id),
  ]);
  if (!can(ctx.permissions, 'menus', 'UPDATE')) redirect('/admin/menus');
  if (!menu) notFound();
  return (
    <>
      <PageHeader title={`${menu.label} — 영상 분류`} />
      <VideoMenuForm initial={menu} cancelHref="/admin/menus" />
    </>
  );
};
