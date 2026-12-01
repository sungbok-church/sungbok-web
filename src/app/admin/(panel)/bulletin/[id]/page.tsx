import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { actorNameMap } from '@/domains/admin/api/server/auditRows.server';
import { loadBulletin } from '@/domains/admin/api/server/bulletin.server';
import { ListNav } from '@/domains/admin/components/features/Detail/ListNav';
import { DetailWithPreview } from '@/domains/admin/components/features/Detail/DetailWithPreview';
import { RecordMeta } from '@/domains/admin/components/features/Detail/RecordMeta';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { DetailScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { ContentStatusBadge } from '@/domains/admin/components/features/StatusBadge';
import { ContentDetailActions } from '@/domains/admin/components/widgets/ContentDetailActions';
import { can } from '@/domains/admin/lib/adminNav';
import { MEDIA_BUCKET } from '@/domains/admin/lib/fileUpload';
import { issueLongDate } from '@/domains/news/api/bulletinList';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { storagePublicUrl } from '@/shared/lib/storageUrl';
import { ExternalLinkIcon, PencilIcon } from 'lucide-react';
import { notFound } from 'next/navigation';
import { z } from 'zod';

// 머리(제목 · 상태 · 단추)부터 항목마다 달라 화면 전체를 서버에서 오는 대로 그린다 — 오기 전에는 상세 뼈대(Deferred — ADR 0027)
export const instant = true;

type Params = Promise<{ id: string }>;

const PATH = '/admin/bulletin';

// 주보 상세(설계 6.10 «콘텐츠 상세») — 머리: [목록] · 이전/다음 · [복제해서 새로 쓰기] · (공개면) [사이트에서 보기] · [수정] · «더 보기».
// 본문(2026-11-30 C안): 왼쪽은 공개 주보 화면 그대로, 오른쪽 «기록»(장수 · 파일 · 주소 · 수정).
export default function AdminBulletinDetailPage({ params }: { params: Params }) {
  return <Deferred content={bulletinDetail(params)} fallback={<DetailScreenSkeleton />} />;
}

/** 화면 전체(머리 · 상세) — 권한을 확인하고(없으면 «없음») 읽어 그린다 */
const bulletinDetail = async (params: Params) => {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createSupabaseServerClient();
  const [ctx, bulletin] = await Promise.all([
    requirePermission('bulletin', 'READ'),
    loadBulletin(supabase, id),
  ]);
  if (!bulletin) notFound();
  const names = await actorNameMap(supabase, [bulletin.createdBy, bulletin.updatedBy]);
  const title = `${issueLongDate(bulletin.date)} 주보`;
  const live = bulletin.status === 'PUBLISHED' && !bulletin.trashed;
  const baseUrl = readSupabaseEnv()?.url ?? '';

  return (
    <>
      <PageHeader
        title={title}
        badge={<ContentStatusBadge status={bulletin.status} deletedAt={bulletin.deletedAt} />}
        actions={
          <>
            <ListNav listPath={PATH} id={bulletin.id} />
            <ContentDetailActions
              kind="bulletin"
              id={bulletin.id}
              subject={title}
              trashed={bulletin.trashed}
              canCreate={can(ctx.permissions, 'bulletin', 'CREATE')}
              canUpdate={can(ctx.permissions, 'bulletin', 'UPDATE')}
              canTrash={can(ctx.permissions, 'bulletin', 'DELETE')}
              canPurge={can(ctx.permissions, 'bulletin', 'PURGE')}
              canHistory={can(ctx.permissions, 'bulletin', 'HISTORY')}
            >
              {live && (
                <Button
                  variant="outline"
                  nativeButton={false}
                  render={
                    <a href={`/news/bulletin/${bulletin.date}`} target="_blank" rel="noreferrer" />
                  }
                >
                  <ExternalLinkIcon data-icon="inline-start" />
                  사이트에서 보기
                </Button>
              )}
              {!bulletin.trashed && can(ctx.permissions, 'bulletin', 'UPDATE') && (
                <Button
                  variant="accent"
                  nativeButton={false}
                  render={<Link href={`${PATH}/${bulletin.id}/edit`} />}
                >
                  <PencilIcon data-icon="inline-start" />
                  수정
                </Button>
              )}
            </ContentDetailActions>
          </>
        }
      />

      <DetailWithPreview
        title={title}
        payload={{ menu: 'bulletin', values: { date: bulletin.date, pages: bulletin.pages } }}
        items={[
          { label: '장수', value: `${bulletin.pages.length}장` },
          {
            label: '파일',
            value: (
              <ol className="m-0 flex list-none flex-col gap-0.5 p-0">
                {bulletin.pages.map((p, i) => (
                  <li key={p.path}>
                    <a
                      href={storagePublicUrl(baseUrl, MEDIA_BUCKET, p.path)}
                      target="_blank"
                      rel="noreferrer"
                      className="break-all underline-offset-4 hover:underline"
                    >
                      {i + 1}. {p.originalName}
                    </a>
                  </li>
                ))}
              </ol>
            ),
          },
          { label: '주소', value: `/news/bulletin/${bulletin.date}` },
        ]}
        meta={
          <RecordMeta
            createdAt={bulletin.createdAt}
            createdBy={bulletin.createdBy ? names[bulletin.createdBy] : '시스템'}
            updatedAt={bulletin.updatedAt}
            updatedBy={bulletin.updatedBy ? names[bulletin.updatedBy] : '시스템'}
          />
        }
      />
    </>
  );
};
