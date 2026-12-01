import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { actorNameMap } from '@/domains/admin/api/server/auditRows.server';
import { loadResource } from '@/domains/admin/api/server/resource.server';
import { DetailWithPreview } from '@/domains/admin/components/features/Detail/DetailWithPreview';
import { ListNav } from '@/domains/admin/components/features/Detail/ListNav';
import { RecordMeta } from '@/domains/admin/components/features/Detail/RecordMeta';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { DetailScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { ContentStatusBadge } from '@/domains/admin/components/features/StatusBadge';
import { ContentDetailActions } from '@/domains/admin/components/widgets/ContentDetailActions';
import { can } from '@/domains/admin/lib/adminNav';
import { MEDIA_BUCKET } from '@/domains/admin/lib/fileUpload';
import { SECTION_CONFIG } from '@/domains/admin/lib/resourceSection';
import { resourcePath } from '@/domains/resources/config/resourceSections';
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

const PATH = '/admin/resources';

// 설교 시트지 상세(설계 6.10 «콘텐츠 상세») — 머리: [목록] · 이전/다음 · [복제해서 새로 쓰기] · (공개면) [사이트에서 보기] · [수정] · «더 보기».
// 본문(2026-11-30 C안): 왼쪽은 공개 시트지 화면 그대로, 오른쪽 «기록»(분류 · 원본 · 설교 영상 · 주소 · 수정).
export default function AdminResourceDetailPage({ params }: { params: Params }) {
  return <Deferred content={resourceDetail(params)} fallback={<DetailScreenSkeleton />} />;
}

/** 화면 전체(머리 · 상세) — 권한을 확인하고(없으면 «없음») 읽어 그린다 */
const resourceDetail = async (params: Params) => {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createSupabaseServerClient();
  const [ctx, r] = await Promise.all([
    requirePermission('resources', 'READ'),
    loadResource(supabase, id),
  ]);
  if (!r) notFound();
  const names = await actorNameMap(supabase, [r.createdBy, r.updatedBy]);
  const live = r.status === 'PUBLISHED' && !r.trashed;
  const baseUrl = readSupabaseEnv()?.url ?? '';
  const original = r.file[0];

  return (
    <>
      <PageHeader
        title={r.title}
        badge={<ContentStatusBadge status={r.status} deletedAt={r.deletedAt} />}
        actions={
          <>
            <ListNav listPath={PATH} id={r.id} />
            <ContentDetailActions
              kind="resources"
              id={r.id}
              subject={r.title}
              trashed={r.trashed}
              canCreate={can(ctx.permissions, 'resources', 'CREATE')}
              canUpdate={can(ctx.permissions, 'resources', 'UPDATE')}
              canTrash={can(ctx.permissions, 'resources', 'DELETE')}
              canPurge={can(ctx.permissions, 'resources', 'PURGE')}
              canHistory={can(ctx.permissions, 'resources', 'HISTORY')}
            >
              {live && (
                <Button
                  variant="outline"
                  nativeButton={false}
                  render={
                    <a
                      href={resourcePath(SECTION_CONFIG[r.section].publicSection, r.slug)}
                      target="_blank"
                      rel="noreferrer"
                    />
                  }
                >
                  <ExternalLinkIcon data-icon="inline-start" />
                  사이트에서 보기
                </Button>
              )}
              {!r.trashed && can(ctx.permissions, 'resources', 'UPDATE') && (
                <Button
                  variant="accent"
                  nativeButton={false}
                  render={<Link href={`${PATH}/${r.id}/edit`} />}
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
        title={r.title}
        payload={{
          menu: 'resources',
          values: {
            section: r.section,
            seriesLabel: r.seriesLabel,
            episode: r.episode,
            title: r.title,
            date: r.date,
            year: r.year,
            passage: r.passage,
            file: r.file,
            pages: r.pages,
            videoIds: r.videoIds,
          },
        }}
        items={[
          { label: '분류', value: SECTION_CONFIG[r.section].label },
          {
            label: '원본',
            value: original ? (
              <a
                href={storagePublicUrl(baseUrl, MEDIA_BUCKET, original.path)}
                target="_blank"
                rel="noreferrer"
                className="break-all underline-offset-4 hover:underline"
              >
                {original.originalName}
              </a>
            ) : (
              '없음'
            ),
          },
          {
            label: '설교 영상',
            value: r.videoIds.length ? (
              <span className="flex flex-col gap-0.5">
                {r.videoIds.map(v => (
                  <a
                    key={v}
                    href={`https://www.youtube.com/watch?v=${v}`}
                    target="_blank"
                    rel="noreferrer"
                    className="underline-offset-4 hover:underline"
                  >
                    youtu.be/{v}
                  </a>
                ))}
              </span>
            ) : (
              '없음'
            ),
          },
          {
            label: '주소',
            value: (
              <span className="break-all">
                {resourcePath(SECTION_CONFIG[r.section].publicSection, r.slug)}
              </span>
            ),
          },
        ]}
        meta={
          <RecordMeta
            createdAt={r.createdAt}
            createdBy={r.createdBy ? names[r.createdBy] : '시스템'}
            updatedAt={r.updatedAt}
            updatedBy={r.updatedBy ? names[r.updatedBy] : '시스템'}
          />
        }
      />
    </>
  );
};
