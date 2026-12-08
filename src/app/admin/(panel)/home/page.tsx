import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { loadAdminHomeHeroes } from '@/domains/admin/api/server/homeHero.server';
import { loadAdminHomePage } from '@/domains/admin/api/server/homePage.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { ScreenHeader, ScreenHistory } from '@/domains/admin/components/features/AdminSession';
import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import { FormScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { type HeroSummary, HomePageForm } from '@/domains/admin/components/widgets/HomePageForm';
import { can } from '@/domains/admin/lib/adminNav';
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
  const [ctx, page, heroRows] = await Promise.all([
    requirePermission('home', 'READ'),
    loadAdminHomePage(supabase),
    loadAdminHomeHeroes(supabase),
  ]);
  if (!page) return <MissingItem back={{ href: '/admin', label: '대시보드로' }} />;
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
      {/* 제목 · 이력 창 이름은 메뉴 관리에서 바꾼 이름 — 틀이 받은 메뉴로(서버가 메뉴를 다시 읽지 않는다) */}
      <ScreenHeader
        menuKey="home"
        fallback="홈"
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
              <ScreenHistory menuKey="home" fallback="홈" table="home_page" rowId={page.id} />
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
