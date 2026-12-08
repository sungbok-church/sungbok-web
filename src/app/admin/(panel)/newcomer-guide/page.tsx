import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import { loadAdminNav, requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { actorNameMap } from '@/domains/admin/api/server/auditRows.server';
import { loadAdminNewcomerGuide } from '@/domains/admin/api/server/newcomerGuide.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { DetailWithPreview } from '@/domains/admin/components/features/Detail/DetailWithPreview';
import { RecordMeta } from '@/domains/admin/components/features/Detail/RecordMeta';
import { HistorySheet } from '@/domains/admin/components/features/HistorySheet';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { DetailScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { actorLabel } from '@/domains/admin/lib/actorLabel';
import { can, screenLabel } from '@/domains/admin/lib/adminNav';
import { loadChurchLocation } from '@/shared/api/churchLocationLoad.server';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { ExternalLinkIcon, PencilIcon } from 'lucide-react';

// 머리 · 미리보기 · 기록이 그 줄을 알아야 해 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027)
export const instant = true;

// 새가족 안내 보기(2026-12-07 — ADR 0035 · 설계 2026-12-07 3.4). 왼쪽은 공개 홈 «처음 오신 분께» 와 등록·문의 창의 «새가족 과정
// 안내» 그대로, 오른쪽 «기록». 머리의 [수정] 으로 고친다(다른 설정 화면과 같다 — 보기 → 수정).
export default function AdminNewcomerGuidePage() {
  return <Deferred content={guideView()} fallback={<DetailScreenSkeleton />} />;
}

const guideView = async () => {
  const supabase = await createSupabaseServerClient();
  const [ctx, nav, guide, location] = await Promise.all([
    requirePermission('newcomer-guide', 'READ'),
    loadAdminNav(),
    loadAdminNewcomerGuide(supabase),
    // 미리보기 카드 아래 주소 한 줄 — 못 읽어도 화면이 열리게 기본값(관리자 화면은 «직전 페이지» 가 없다)
    loadChurchLocation({ keepPrevious: false }),
  ]);
  if (!guide) return <MissingItem back={{ href: '/admin', label: '대시보드로' }} />;
  const names = await actorNameMap(supabase, [guide.createdBy, guide.updatedBy]);

  return (
    <>
      <PageHeader
        title={screenLabel(nav, 'newcomer-guide', '새가족 안내')}
        actions={
          <>
            <Button
              variant="outline"
              nativeButton={false}
              render={<a href="/#first-visit" target="_blank" rel="noreferrer" />}
            >
              <ExternalLinkIcon data-icon="inline-start" />
              사이트에서 보기
            </Button>
            {can(ctx.permissions, 'newcomer-guide', 'HISTORY') && (
              <HistorySheet
                table="newcomer_guide"
                rowId={guide.id}
                subject={screenLabel(nav, 'newcomer-guide', '새가족 안내')}
              />
            )}
            {can(ctx.permissions, 'newcomer-guide', 'UPDATE') && (
              <Button
                variant="accent"
                nativeButton={false}
                render={<Link href="/admin/newcomer-guide/edit" />}
              >
                <PencilIcon data-icon="inline-start" />
                수정
              </Button>
            )}
          </>
        }
      />
      <DetailWithPreview
        title="처음 오신 분께"
        payload={{
          menu: 'newcomer-guide',
          values: {
            bg: guide.bg[0] ?? null,
            address: location.address,
            eyebrow: guide.eyebrow,
            heading: guide.heading,
            lead: guide.lead,
            steps: guide.steps,
            weeks: guide.weeks,
          },
        }}
        items={[
          { label: '보이는 곳', value: '홈 «처음 오신 분께» · 새가족 등록·문의 창' },
          { label: '배경 사진', value: guide.bg.length ? '올린 사진' : '기본 사진' },
          { label: '등록 절차', value: `${guide.steps.length}단계` },
          { label: '새가족 과정', value: `${guide.weeks.length}주` },
        ]}
        meta={
          <RecordMeta
            createdAt={guide.createdAt}
            createdBy={actorLabel(names, guide.createdBy)}
            updatedAt={guide.updatedAt}
            updatedBy={actorLabel(names, guide.updatedBy)}
          />
        }
      />
    </>
  );
};
