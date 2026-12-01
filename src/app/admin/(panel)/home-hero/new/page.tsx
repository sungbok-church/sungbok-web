import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { loadAdminHomeHeroes } from '@/domains/admin/api/server/homeHero.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { FormScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { HomeHeroForm } from '@/domains/admin/components/widgets/HomeHeroForm';
import { YOUTH_LABELS_DEFAULT, YOUTH_VIDEO_DEFAULT_ID } from '@/domains/home/api/homeHero';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';

// 권한을 서버에서 확인해야 해 화면 전체가 오는 대로(Deferred — ADR 0027)
export const instant = true;

// 새 홈 히어로 모습(2026-12-01 시안 B) — 만든 모습은 «기본» 이 아니다. 홈에 보이려면 기간을 정하거나 목록 · 상세의 «기본으로 정하기».
export default function AdminHomeHeroNewPage() {
  return <Deferred content={newScreen()} fallback={<FormScreenSkeleton />} />;
}

const newScreen = async () => {
  const supabase = await createSupabaseServerClient();
  const [ctx, heroes] = await Promise.all([
    requirePermission('home-hero', 'CREATE'),
    loadAdminHomeHeroes(supabase),
  ]);
  // LP 영상(홈 턴테이블)은 사이트에 하나(«기본» 줄) — 새 모습에는 «기본» 의 값을 그대로 싣는다(«기본» 이 없으면 처음 값)
  const base = heroes.find(h => h.isDefault);
  const channel = base
    ? base.youthChannelLabel && base.youthChannelHref
      ? { label: base.youthChannelLabel, href: base.youthChannelHref }
      : null
    : YOUTH_LABELS_DEFAULT.channel;
  return (
    <>
      <PageHeader title="새 홈 히어로" />
      <HomeHeroForm
        userId={ctx.user.id}
        heroId={null}
        isDefault={false}
        updatedAt=""
        cancelHref="/admin/home-hero"
        baseEditHref={base ? `/admin/home-hero/${base.id}/edit` : undefined}
        initial={{
          name: '',
          periodOn: false,
          showFrom: '',
          showUntil: '',
          kind: 'PHOTO',
          photo: [],
          video: '',
          youthVideo: `https://youtu.be/${base?.youthVideoId ?? YOUTH_VIDEO_DEFAULT_ID}`,
          youthEyebrow: base?.youthEyebrow ?? YOUTH_LABELS_DEFAULT.eyebrow,
          youthTitle: base?.youthTitle ?? YOUTH_LABELS_DEFAULT.title,
          youthChannelOn: channel !== null,
          // 칩을 꺼 둔 채면 켤 때 채울 글자 · 주소는 처음 값(청년부 채널)
          youthChannelLabel: channel?.label ?? YOUTH_LABELS_DEFAULT.channel?.label ?? '',
          youthChannelHref: channel?.href ?? YOUTH_LABELS_DEFAULT.channel?.href ?? '',
        }}
      />
    </>
  );
};
