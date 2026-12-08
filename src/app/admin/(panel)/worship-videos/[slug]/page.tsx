import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { actorNameMap } from '@/domains/admin/api/server/auditRows.server';
import {
  loadPreviewVideos,
  loadVideoSection,
} from '@/domains/admin/api/server/worshipVideos.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { RecordMeta } from '@/domains/admin/components/features/Detail/RecordMeta';
import { HistorySheet } from '@/domains/admin/components/features/HistorySheet';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { DetailScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { WorshipVideoDetail } from '@/domains/admin/components/widgets/WorshipVideoDetail';
import { actorLabel } from '@/domains/admin/lib/actorLabel';
import { can } from '@/domains/admin/lib/adminNav';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { ExternalLinkIcon, PencilIcon } from 'lucide-react';
import { notFound } from 'next/navigation';

// 머리 · 미리보기 · 기록이 주소의 분류를 알아야 해 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027)
export const instant = true;

type Params = Promise<{ slug: string }>;

// 예배 영상 › 분류 보기(ADR 0034) — 왼쪽 미리보기(카테고리 · 영상), 오른쪽 «기록». 머리에 [사이트에서 보기] [변경 이력] [수정].
export default function AdminWorshipVideoPage({ params }: { params: Params }) {
  return <Deferred content={sectionView(params)} fallback={<DetailScreenSkeleton />} />;
}

const sectionView = async (params: Params) => {
  const { slug } = await params;
  const supabase = await createSupabaseServerClient();
  // 영상 목록(가장 무거운 읽기)도 처음 묶음에 — 분류 · 권한을 기다린 뒤에 읽지 않게(2026-12-08 점검)
  const [ctx, section, rows] = await Promise.all([
    requirePermission('worship-videos', 'READ'),
    loadVideoSection(supabase, slug),
    loadPreviewVideos(supabase, slug),
  ]);
  if (!section) notFound();
  const history = can(ctx.permissions, 'worship-videos', 'HISTORY');
  // 마지막으로 고친 사람은 분류 · 카테고리 여러 줄에서 고른 값이라 그 값을 받은 뒤에 묻는다
  const names = history ? await actorNameMap(supabase, [section.updatedBy]) : {};

  return (
    <>
      <PageHeader
        title={section.name}
        actions={
          <>
            <Button
              variant="outline"
              nativeButton={false}
              render={<a href={section.path} target="_blank" rel="noreferrer" />}
            >
              <ExternalLinkIcon data-icon="inline-start" />
              사이트에서 보기
            </Button>
            {history && <HistorySheet table="menus" rowId={section.id} subject={section.name} />}
            {can(ctx.permissions, 'worship-videos', 'UPDATE') && (
              <Button
                variant="accent"
                nativeButton={false}
                render={<Link href={`/admin/worship-videos/${slug}/edit`} />}
              >
                <PencilIcon data-icon="inline-start" />
                수정
              </Button>
            )}
          </>
        }
      />
      <WorshipVideoDetail
        section={section}
        rows={rows}
        meta={
          <RecordMeta
            createdAt={section.createdAt}
            updatedAt={section.updatedAt}
            updatedBy={history ? actorLabel(names, section.updatedBy) : undefined}
          />
        }
      />
    </>
  );
};
