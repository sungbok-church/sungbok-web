import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import { loadAdminNav, requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { rowActorNameMap } from '@/domains/admin/api/server/auditRows.server';
import { loadAdminStaff } from '@/domains/admin/api/server/aboutLists.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { DetailWithPreview } from '@/domains/admin/components/features/Detail/DetailWithPreview';
import { RecordMeta } from '@/domains/admin/components/features/Detail/RecordMeta';
import { HistorySheet } from '@/domains/admin/components/features/HistorySheet';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { DetailScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { actorLabel } from '@/domains/admin/lib/actorLabel';
import { can, screenLabel } from '@/domains/admin/lib/adminNav';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { ExternalLinkIcon, PencilIcon } from 'lucide-react';

// 머리 · 미리보기 · 기록이 그 줄을 알아야 해 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027)
export const instant = true;

// 섬기는 이들 보기(2026-12-07 — ADR 0035 · 설계 2026-12-07 3.5). 왼쪽은 공개 화면 그대로, 오른쪽 «기록». 머리의 [수정] 으로 고친다.
export default function Page() {
  return <Deferred content={view()} fallback={<DetailScreenSkeleton />} />;
}

const view = async () => {
  const supabase = await createSupabaseServerClient();
  const [ctx, nav, page, names] = await Promise.all([
    requirePermission('staff', 'READ'),
    loadAdminNav(),
    loadAdminStaff(supabase),
    // 등록 · 수정한 사람 이름 — 본문과 동시에(본문을 읽은 뒤 따로 부르면 왕복이 한 번 더)
    rowActorNameMap(supabase, 'staff_page'),
  ]);
  if (!page) return <MissingItem back={{ href: '/admin', label: '대시보드로' }} />;
  const title = screenLabel(nav, 'staff', '섬기는 이들');

  return (
    <>
      <PageHeader
        title={title}
        actions={
          <>
            <Button
              variant="outline"
              nativeButton={false}
              render={<a href="/about/staff" target="_blank" rel="noreferrer" />}
            >
              <ExternalLinkIcon data-icon="inline-start" />
              사이트에서 보기
            </Button>
            {can(ctx.permissions, 'staff', 'HISTORY') && (
              <HistorySheet table="staff_page" rowId={page.id} subject={title} />
            )}
            {can(ctx.permissions, 'staff', 'UPDATE') && (
              <Button
                variant="accent"
                nativeButton={false}
                render={<Link href="/admin/staff/edit" />}
              >
                <PencilIcon data-icon="inline-start" />
                수정
              </Button>
            )}
          </>
        }
      />
      <DetailWithPreview
        title={title}
        payload={{
          menu: 'staff',
          values: {
            roles: page.roles.map(r => ({ id: r.id, label: r.label })),
            members: page.members.map(m => ({
              roleId: m.roleId,
              name: m.name,
              duties: m.duties,
              photo: m.photo[0] ?? null,
              legacy: m.legacy,
            })),
          },
        }}
        items={[
          { label: '보이는 곳', value: '교회소개 › 섬기는 이들' },
          {
            label: '명단',
            // 직분(공통코드 STAFF_ROLE)의 순서 · 이름 그대로
            value: page.roles
              .map(r => `${r.label} ${page.members.filter(m => m.roleId === r.id).length}명`)
              .join(' · '),
          },
        ]}
        meta={
          <RecordMeta
            createdAt={page.createdAt}
            createdBy={actorLabel(names, page.createdBy)}
            updatedAt={page.updatedAt}
            updatedBy={actorLabel(names, page.updatedBy)}
          />
        }
      />
    </>
  );
};
