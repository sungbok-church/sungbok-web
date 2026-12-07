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

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
};

// 영상 분류 고치기 · 지우기(ADR 0034) — 메뉴 관리에서 분류 이름을 누르면 온다. 메뉴 수정 권한이 없으면 메뉴 관리로.
export default function AdminVideoMenuEditPage({ params, searchParams }: Props) {
  return <Deferred content={screen(params, searchParams)} fallback={<FormScreenSkeleton />} />;
}

const screen = async (params: Props['params'], searchParams: Props['searchParams']) => {
  const [{ id }, { from }] = await Promise.all([params, searchParams]);
  // «예배 영상» 목록의 «⋯ › 수정» 으로 왔으면 끝나면 그 목록으로
  const back = from === 'worship-videos' ? '/admin/worship-videos' : '/admin/menus';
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
      <PageHeader title={menu.label} />
      <VideoMenuForm
        // 고친 뒤 다시 열면 새 값으로 새로 그린다 — Next 가 전에 연 화면의 상태를 남겨 두어, 옛 수정 시각으로 저장하면
        // «다른 사람이 먼저 고쳤습니다» 로 거절됐다(2026-12-07 확인)
        key={menu.updatedAt}
        initial={menu}
        cancelHref={back}
      />
    </>
  );
};
