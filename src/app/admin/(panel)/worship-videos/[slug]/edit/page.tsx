import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import {
  loadChannelPlaylists,
  loadPreviewVideos,
  loadVideoSection,
} from '@/domains/admin/api/server/worshipVideos.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { FormScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { WorshipVideoForm } from '@/domains/admin/components/widgets/WorshipVideoForm';
import { can } from '@/domains/admin/lib/adminNav';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { notFound, redirect } from 'next/navigation';

// 폼은 원래 값이 있어야 그릴 수 있어 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027), 오기 전에는 폼 뼈대
export const instant = true;

type Params = Promise<{ slug: string }>;

// 예배 영상 › 분류 고치기(ADR 0034) — 보기 화면의 [수정] 으로 온다. 저장하면 바로 공개되고 보기 화면으로. 모두 DB 에서 읽는다
// (채널 재생목록도 DB 사본 — 화면을 열 때 유튜브를 부르지 않는다).
export default function AdminWorshipVideoEditPage({ params }: { params: Params }) {
  return <Deferred content={editScreen(params)} fallback={<FormScreenSkeleton />} />;
}

const editScreen = async (params: Params) => {
  const { slug } = await params;
  const supabase = await createSupabaseServerClient();
  const [ctx, section] = await Promise.all([
    requirePermission('worship-videos', 'READ'),
    loadVideoSection(supabase, slug),
  ]);
  // 조회만이면 보기 화면으로(다른 화면과 같다)
  if (!can(ctx.permissions, 'worship-videos', 'UPDATE')) redirect(`/admin/worship-videos/${slug}`);
  if (!section) notFound();
  const [rows, channel] = await Promise.all([
    loadPreviewVideos(supabase, slug),
    loadChannelPlaylists(supabase),
  ]);

  return (
    <>
      <PageHeader title={section.name} />
      <WorshipVideoForm
        // 그사이 저장된 값이 오면(다른 사람 · 새로 고침) 새로 그린다
        key={section.updatedAt}
        section={section}
        rows={rows}
        channel={channel.list}
        userId={ctx.user.id}
      />
    </>
  );
};
