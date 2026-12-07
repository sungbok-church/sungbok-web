import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { loadAdminHomeHero, loadAdminHomeHeroes } from '@/domains/admin/api/server/homeHero.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { FormScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { YOUTH_LABELS_DEFAULT } from '@/domains/home/api/homeHero';
import { HomeHeroForm } from '@/domains/admin/components/widgets/HomeHeroForm';
import { can } from '@/domains/admin/lib/adminNav';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';

// 폼은 원래 값이 있어야 그릴 수 있어 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027), 오기 전에는 폼 뼈대
export const instant = true;

type Params = Promise<{ id: string }>;

// 홈 히어로 한 모습 고치기(설계 6.12) — 보기 화면의 [수정] 으로 온다(2026-12-01 사용자 — 보기 → 수정). 저장하면 바로 공개되고
// 그 모습의 보기 화면으로 돌아간다. 수정 권한이 없으면 보기 화면으로.
export default function AdminHomeHeroEditPage({ params }: { params: Params }) {
  return <Deferred content={homeHeroScreen(params)} fallback={<FormScreenSkeleton />} />;
}

/** 머리 · 폼 — 권한을 확인하고(없으면 «없음», 조회만이면 보기 화면) 그 모습을 읽어 그린다 */
const homeHeroScreen = async (params: Params) => {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createSupabaseServerClient();
  const [ctx, hero, heroes] = await Promise.all([
    requirePermission('home-hero', 'READ'),
    loadAdminHomeHero(supabase, id),
    loadAdminHomeHeroes(supabase),
  ]);
  if (!can(ctx.permissions, 'home-hero', 'UPDATE')) redirect(`/admin/home-hero/${id}`);
  if (!hero) return <MissingItem back={{ href: '/admin/home-hero', label: '목록으로' }} />;
  // LP 영상은 사이트에 하나(«기본» 줄) — «기본» 이 아닌 모습은 «기본» 의 LP 를 보이고 그대로 보낸다
  const base = hero.isDefault ? hero : (heroes.find(h => h.isDefault) ?? hero);
  return (
    <>
      <PageHeader title={hero.name} />
      <HomeHeroForm
        key={hero.updatedAt}
        userId={ctx.user.id}
        heroId={hero.id}
        isDefault={hero.isDefault}
        updatedAt={hero.updatedAt}
        cancelHref={`/admin/home-hero/${hero.id}`}
        baseEditHref={hero.isDefault ? undefined : `/admin/home-hero/${base.id}/edit`}
        initial={{
          name: hero.name,
          periodOn: hero.showFrom !== null,
          showFrom: hero.showFrom ?? '',
          showUntil: hero.showUntil ?? '',
          kind: hero.kind,
          photo: hero.photo,
          video: hero.videoId ? `https://youtu.be/${hero.videoId}` : '',
          youthVideo: `https://youtu.be/${base.youthVideoId}`,
          youthEyebrow: base.youthEyebrow,
          youthTitle: base.youthTitle,
          // 칩을 꺼 둔 채면 켤 때 채울 글자 · 주소는 처음 값(청년부 채널)
          youthChannelOn: base.youthChannelLabel !== null,
          youthChannelLabel: base.youthChannelLabel ?? YOUTH_LABELS_DEFAULT.channel?.label ?? '',
          youthChannelHref: base.youthChannelHref ?? YOUTH_LABELS_DEFAULT.channel?.href ?? '',
        }}
      />
    </>
  );
};
