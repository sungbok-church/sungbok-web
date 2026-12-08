import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import { loadAdminNav, requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { loadAdminNewcomerGuide } from '@/domains/admin/api/server/newcomerGuide.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { FormScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { NewcomerGuideForm } from '@/domains/admin/components/widgets/NewcomerGuideForm';
import { can, screenLabel } from '@/domains/admin/lib/adminNav';
import { loadChurchLocation } from '@/shared/api/churchLocationLoad.server';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { redirect } from 'next/navigation';

// 폼은 원래 값이 있어야 그릴 수 있어 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027), 오기 전에는 폼 뼈대
export const instant = true;

// 새가족 안내 고치기(2026-12-07) — 보기 화면의 [수정] 으로 온다. 저장하면 바로 공개되고 보기 화면으로. 조회만이면 보기 화면으로.
export default function AdminNewcomerGuideEditPage() {
  return <Deferred content={guideScreen()} fallback={<FormScreenSkeleton />} />;
}

const guideScreen = async () => {
  const supabase = await createSupabaseServerClient();
  const [ctx, nav, guide, location] = await Promise.all([
    requirePermission('newcomer-guide', 'READ'),
    loadAdminNav(),
    loadAdminNewcomerGuide(supabase),
    // 미리보기 카드 아래 주소 한 줄 — 못 읽어도 화면이 열리게 기본값(관리자 화면은 «직전 페이지» 가 없다)
    loadChurchLocation({ keepPrevious: false }),
  ]);
  if (!can(ctx.permissions, 'newcomer-guide', 'UPDATE')) redirect('/admin/newcomer-guide');
  if (!guide) return <MissingItem back={{ href: '/admin', label: '대시보드로' }} />;
  return (
    <>
      <PageHeader title={screenLabel(nav, 'newcomer-guide', '새가족 안내')} />
      <NewcomerGuideForm
        key={guide.updatedAt}
        userId={ctx.user.id}
        updatedAt={guide.updatedAt}
        cancelHref="/admin/newcomer-guide"
        address={location.address}
        initial={{
          bg: guide.bg,
          eyebrow: guide.eyebrow,
          heading: guide.heading,
          lead: guide.lead,
          // 줄을 가르는 key — 저장하지 않는다(순서가 곧 번호 · 주 이름)
          steps: guide.steps.map((s, i) => ({ key: `step-${i}`, ...s })),
          weeks: guide.weeks.map((w, i) => ({ key: `week-${i}`, ...w })),
        }}
      />
    </>
  );
};
