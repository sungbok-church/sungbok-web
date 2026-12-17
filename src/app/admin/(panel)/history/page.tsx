import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { rowActorNameMap } from '@/domains/admin/api/server/auditRows.server';
import { loadAdminHistory } from '@/domains/admin/api/server/aboutLists.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { DetailWithPreview } from '@/domains/admin/components/features/Detail/DetailWithPreview';
import { RecordMeta } from '@/domains/admin/components/features/Detail/RecordMeta';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { ScreenHeader, ScreenHistory } from '@/domains/admin/components/features/AdminSession';
import { DetailScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { actorLabel } from '@/domains/admin/lib/actorLabel';
import { can } from '@/domains/admin/lib/adminNav';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { ExternalLinkIcon, PencilIcon } from 'lucide-react';

// 머리 · 미리보기 · 기록이 그 줄을 알아야 해 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027)
export const instant = true;

// 연혁 보기(2026-12-17 — 설계 2026-12-07 3.5 · 7단계). 왼쪽은 공개 화면 그대로, 오른쪽 «기록». 머리의 [수정] 으로 고친다.
export default function Page() {
  return <Deferred content={view()} fallback={<DetailScreenSkeleton />} />;
}

const TITLE = '연혁';

const view = async () => {
  const supabase = await createSupabaseServerClient();
  const [ctx, page, names] = await Promise.all([
    requirePermission('history', 'READ'),
    loadAdminHistory(supabase),
    // 등록 · 수정한 사람 이름 — 본문과 동시에(본문을 읽은 뒤 따로 부르면 왕복이 한 번 더)
    rowActorNameMap(supabase, 'history_page'),
  ]);
  if (!page) return <MissingItem back={{ href: '/admin', label: '대시보드로' }} />;

  return (
    <>
      {/* 제목 · 이력 창 이름은 메뉴 관리에서 바꾼 이름 — 틀이 받은 메뉴로(서버가 메뉴를 다시 읽지 않는다) */}
      <ScreenHeader
        menuKey="history"
        fallback={TITLE}
        actions={
          <>
            <Button
              variant="outline"
              nativeButton={false}
              render={<a href="/about/history" target="_blank" rel="noreferrer" />}
            >
              <ExternalLinkIcon data-icon="inline-start" />
              사이트에서 보기
            </Button>
            {can(ctx.permissions, 'history', 'HISTORY') && (
              <ScreenHistory
                menuKey="history"
                fallback={TITLE}
                table="history_page"
                rowId={page.id}
              />
            )}
            {can(ctx.permissions, 'history', 'UPDATE') && (
              <Button
                variant="accent"
                nativeButton={false}
                render={<Link href="/admin/history/edit" />}
              >
                <PencilIcon data-icon="inline-start" />
                수정
              </Button>
            )}
          </>
        }
      />
      <DetailWithPreview
        title={TITLE}
        payload={{
          menu: 'history',
          values: {
            pages: page.pages.map(p => ({
              photo: p.photo[0] ?? null,
              legacy: p.legacy,
              era: p.era,
              alt: p.alt,
              years: p.years.map(({ year, joined, content }) => ({ year, joined, content })),
            })),
          },
        }}
        items={[
          { label: '보이는 곳', value: '교회소개 › 연혁' },
          {
            label: '쪽',
            // 쪽마다 첫 해 — 끝 해
            value: page.pages
              .map(p => {
                const ys = p.years.map(y => y.year);
                return ys.length > 1 ? `${ys[0]} — ${ys[ys.length - 1]}` : (ys[0] ?? '');
              })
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
