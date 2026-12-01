import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { actorNameMap } from '@/domains/admin/api/server/auditRows.server';
import { loadAlbum } from '@/domains/admin/api/server/album.server';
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
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { ExternalLinkIcon, PencilIcon } from 'lucide-react';
import { notFound } from 'next/navigation';
import { z } from 'zod';

// 머리(제목 · 상태 · 단추)부터 항목마다 달라 화면 전체를 서버에서 오는 대로 그린다 — 오기 전에는 상세 뼈대(Deferred — ADR 0027)
export const instant = true;

type Params = Promise<{ id: string }>;

const PATH = '/admin/album';

// 앨범 상세(설계 6.10 «콘텐츠 상세») — 머리: [목록] · 이전/다음 · [복제해서 새로 쓰기] · (공개면) [사이트에서 보기] · [수정] · «더 보기».
export default function AdminAlbumDetailPage({ params }: { params: Params }) {
  return <Deferred content={albumDetail(params)} fallback={<DetailScreenSkeleton />} />;
}

/** 화면 전체(머리 · 상세) — 권한을 확인하고(없으면 «없음») 읽어 그린다 */
const albumDetail = async (params: Params) => {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createSupabaseServerClient();
  const [ctx, album] = await Promise.all([
    requirePermission('album', 'READ'),
    loadAlbum(supabase, id),
  ]);
  if (!album) notFound();
  const names = await actorNameMap(supabase, [album.createdBy, album.updatedBy]);
  const live = album.status === 'PUBLISHED' && !album.trashed;

  return (
    <>
      <PageHeader
        title={album.title}
        badge={<ContentStatusBadge status={album.status} deletedAt={album.deletedAt} />}
        actions={
          <>
            <ListNav listPath={PATH} id={album.id} />
            <ContentDetailActions
              kind="album"
              id={album.id}
              subject={album.title}
              trashed={album.trashed}
              canCreate={can(ctx.permissions, 'album', 'CREATE')}
              canUpdate={can(ctx.permissions, 'album', 'UPDATE')}
              canTrash={can(ctx.permissions, 'album', 'DELETE')}
              canPurge={can(ctx.permissions, 'album', 'PURGE')}
              canHistory={can(ctx.permissions, 'album', 'HISTORY')}
            >
              {live && (
                <Button
                  variant="outline"
                  nativeButton={false}
                  render={<a href={`/news/album/${album.slug}`} target="_blank" rel="noreferrer" />}
                >
                  <ExternalLinkIcon data-icon="inline-start" />
                  사이트에서 보기
                </Button>
              )}
              {!album.trashed && can(ctx.permissions, 'album', 'UPDATE') && (
                <Button
                  variant="accent"
                  nativeButton={false}
                  render={<Link href={`${PATH}/${album.id}/edit`} />}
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
        title={album.title}
        payload={{
          menu: 'album',
          values: { title: album.title, categoryLabel: album.categoryLabel, images: album.images },
        }}
        items={[
          { label: '분류', value: album.categoryLabel },
          { label: '장수', value: `${album.images.length}장` },
          { label: '주소', value: `/news/album/${album.slug}` },
        ]}
        meta={
          <RecordMeta
            createdAt={album.createdAt}
            createdBy={album.createdBy ? names[album.createdBy] : '시스템'}
            updatedAt={album.updatedAt}
            updatedBy={album.updatedBy ? names[album.updatedBy] : '시스템'}
          />
        }
      />
    </>
  );
};
