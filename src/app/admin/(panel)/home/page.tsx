import { loadAdminNav, requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { loadAdminHomeHeroes } from '@/domains/admin/api/server/homeHero.server';
import { loadAdminHomePage } from '@/domains/admin/api/server/homePage.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { HistorySheet } from '@/domains/admin/components/features/HistorySheet';
import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { FormScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { type HeroSummary, HomePageForm } from '@/domains/admin/components/widgets/HomePageForm';
import { can, screenLabel } from '@/domains/admin/lib/adminNav';
import { MEDIA_BUCKET } from '@/domains/admin/lib/fileUpload';
import { pickHomeHero } from '@/domains/home/api/homeHero';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { seoulToday } from '@/shared/lib/seoulDate';
import { storagePublicUrl } from '@/shared/lib/storageUrl';
import { ExternalLinkIcon } from 'lucide-react';

// 권한 · 값이 사람마다 달라 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027)
export const instant = true;

// 홈 화면(2026-12-07 — ADR 0035 · 설계 2026-12-07 3.3): 홈의 구역 지도 + 고른 구역의 칸. 표어 · 사진 띠 · 청년 예배 LP 는 여기서
// 저장하고, 첫 화면은 모습마다(홈 히어로), 나머지는 그 화면으로 보낸다. 조회만이면 칸을 잠근다.
export default function AdminHomeScreenPage() {
  return <Deferred content={homeScreen()} fallback={<FormScreenSkeleton />} />;
}

const homeScreen = async () => {
  const supabase = await createSupabaseServerClient();
  const [ctx, nav, page, heroRows] = await Promise.all([
    requirePermission('home', 'READ'),
    loadAdminNav(),
    loadAdminHomePage(supabase),
    loadAdminHomeHeroes(supabase),
  ]);
  if (!page) return <MissingItem back={{ href: '/admin', label: '대시보드로' }} />;
  const title = screenLabel(nav, 'home', '홈');
  const allowed = (menu: string) => can(ctx.permissions, menu, 'READ');

  // 첫 화면의 모습들 — «지금 보임» 은 공개 홈과 같은 규칙(pickHomeHero)
  const baseUrl = readSupabaseEnv()?.url ?? '';
  const now = pickHomeHero(
    heroRows.map(h => ({
      id: h.id,
      is_default: h.isDefault,
      show_from: h.showFrom,
      show_until: h.showUntil,
    })),
    seoulToday(Date.now())
  );
  const heroes: HeroSummary[] | null = allowed('home-hero')
    ? heroRows.map(h => ({
        id: h.id,
        name: h.name,
        meta: [
          h.isDefault
            ? '기본'
            : h.showFrom && h.showUntil
              ? `${h.showFrom} ~ ${h.showUntil}`
              : '준비 중',
          h.kind === 'YOUTUBE' ? '유튜브' : '사진',
        ].join(' · '),
        thumb: h.photo[0] ? storagePublicUrl(baseUrl, MEDIA_BUCKET, h.photo[0].path) : null,
        current: h.id === now?.id,
      }))
    : null;

  return (
    <>
      <PageHeader
        title={title}
        actions={
          <>
            <Button
              variant="outline"
              nativeButton={false}
              render={<a href="/" target="_blank" rel="noreferrer" />}
            >
              <ExternalLinkIcon data-icon="inline-start" />
              사이트에서 보기
            </Button>
            {can(ctx.permissions, 'home', 'HISTORY') && (
              <HistorySheet table="home_page" rowId={page.id} subject={title} />
            )}
          </>
        }
      />
      <HomePageForm
        page={page}
        canUpdate={can(ctx.permissions, 'home', 'UPDATE')}
        heroes={heroes}
        links={{
          ...(allowed('home-hero') ? { hero: '/admin/home-hero' } : {}),
          ...(allowed('worship') ? { worship: '/admin/worship' } : {}),
          ...(allowed('announcements') ? { announcements: '/admin/announcements' } : {}),
          ...(allowed('departments') ? { departments: '/admin/departments' } : {}),
          ...(allowed('garden') ? { garden: '/admin/garden' } : {}),
          ...(allowed('album') ? { album: '/admin/album' } : {}),
          ...(allowed('newcomer-guide') ? { newcomerGuide: '/admin/newcomer-guide' } : {}),
          ...(allowed('pastors') ? { pastor: '/admin/pastors/lead' } : {}),
        }}
      />
    </>
  );
};
