import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { loadVideoParent } from '@/domains/admin/api/server/videoMenu.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { ResetAfterSave } from '@/domains/admin/components/features/ResetAfterSave';
import { FormScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { VideoMenuForm } from '@/domains/admin/components/widgets/VideoMenuForm';
import { can } from '@/domains/admin/lib/adminNav';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { notFound, redirect } from 'next/navigation';

export const instant = true;

type Props = { searchParams: Promise<{ parent?: string; from?: string }> };

// 영상 분류 더하기(ADR 0034) — 메뉴 관리의 [분류 더하기](예배)로 온다. 메뉴 수정 권한이 없으면 메뉴 관리로.
export default function AdminVideoMenuNewPage({ searchParams }: Props) {
  return <Deferred content={screen(searchParams)} fallback={<FormScreenSkeleton />} />;
}

const screen = async (searchParams: Props['searchParams']) => {
  const { parent: key = 'worship', from } = await searchParams;
  // «예배 영상» 목록의 [분류 더하기] 로 왔으면 취소하면 그 목록으로
  const back = from === 'worship-videos' ? '/admin/worship-videos' : '/admin/menus';
  const supabase = await createSupabaseServerClient();
  const [ctx, parent] = await Promise.all([
    requirePermission('menus', 'READ'),
    loadVideoParent(supabase, key),
  ]);
  if (!can(ctx.permissions, 'menus', 'UPDATE')) redirect('/admin/menus');
  if (!parent) notFound();
  return (
    <>
      <PageHeader title="분류 더하기" />
      {/* 만든 뒤 떠나면 다음에 올 때 빈 폼(ResetAfterSave) */}
      <ResetAfterSave>
        <VideoMenuForm
          initial={{
            id: null,
            updatedAt: null,
            parent: parent.key,
            parentPath: parent.path,
            slug: '',
            label: '',
            locked: false,
          }}
          cancelHref={back}
          // 만들면 바로 그 분류의 카테고리 · 재생목록 화면으로(예배 영상 수정 권한이 있을 때)
          categoriesBase={
            can(ctx.permissions, 'worship-videos', 'UPDATE') ? '/admin/worship-videos' : undefined
          }
        />
      </ResetAfterSave>
    </>
  );
};
