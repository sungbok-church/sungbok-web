import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { actorNameMap } from '@/domains/admin/api/server/auditRows.server';
import { loadAdminHomeHero, loadAdminHomeHeroes } from '@/domains/admin/api/server/homeHero.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { DetailWithPreview } from '@/domains/admin/components/features/Detail/DetailWithPreview';
import { RecordMeta } from '@/domains/admin/components/features/Detail/RecordMeta';
import { HistorySheet } from '@/domains/admin/components/features/HistorySheet';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { DetailScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { HomeHeroActions } from '@/domains/admin/components/widgets/HomeHeroActions';
import { can } from '@/domains/admin/lib/adminNav';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { ExternalLinkIcon, PencilIcon } from 'lucide-react';
import { notFound } from 'next/navigation';
import { z } from 'zod';

// 머리 · 미리보기 · 기록이 그 줄을 알아야 해 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027), 오기 전에는 상세 뼈대
export const instant = true;

type Params = Promise<{ id: string }>;

// 홈 히어로 한 모습 보기(2026-12-01 사용자 — 시안 B: 여러 모습 중 하나). 왼쪽은 공개 홈의 히어로 · LP 그대로, 오른쪽 «기록»
// (언제 보이는지 · 종류 · 영상 · LP). 머리: [사이트에서 보기] · [변경 이력] · «작업»(기본으로 정하기 · 복제 · 지우기) · [수정].
export default function AdminHomeHeroPage({ params }: { params: Params }) {
  return <Deferred content={homeHeroView(params)} fallback={<DetailScreenSkeleton />} />;
}

const homeHeroView = async (params: Params) => {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createSupabaseServerClient();
  const [ctx, hero, heroes] = await Promise.all([
    requirePermission('home-hero', 'READ'),
    loadAdminHomeHero(supabase, id),
    loadAdminHomeHeroes(supabase),
  ]);
  if (!hero) notFound();
  // LP 영상은 사이트에 하나(«기본» 줄) — 미리보기 · 기록은 «기본» 의 LP
  const base = hero.isDefault ? hero : (heroes.find(h => h.isDefault) ?? hero);
  const names = await actorNameMap(supabase, [hero.createdBy, hero.updatedBy]);
  const title = hero.name;
  const when = hero.isDefault
    ? '기본 — 기간을 정한 모습이 없을 때 늘 보임'
    : hero.showFrom && hero.showUntil
      ? `${hero.showFrom} ~ ${hero.showUntil}`
      : '준비 중 — 보이지 않음(기간을 정하거나 «기본으로 정하기» 하면 보입니다)';
  const channel =
    base.youthChannelLabel && base.youthChannelHref
      ? { label: base.youthChannelLabel, href: base.youthChannelHref }
      : null;
  const link = (id: string) => (
    <a
      href={`https://www.youtube.com/watch?v=${id}`}
      target="_blank"
      rel="noreferrer"
      className="underline-offset-4 hover:underline"
    >
      youtu.be/{id}
    </a>
  );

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
            {can(ctx.permissions, 'home-hero', 'HISTORY') && (
              <HistorySheet table="home_hero" rowId={hero.id} subject={hero.name} />
            )}
            <HomeHeroActions
              id={hero.id}
              name={hero.name}
              isDefault={hero.isDefault}
              canCreate={can(ctx.permissions, 'home-hero', 'CREATE')}
              canUpdate={can(ctx.permissions, 'home-hero', 'UPDATE')}
              canDelete={can(ctx.permissions, 'home-hero', 'DELETE')}
              afterDeleteHref="/admin/home-hero"
            />
            {can(ctx.permissions, 'home-hero', 'UPDATE') && (
              <Button
                variant="accent"
                nativeButton={false}
                render={<Link href={`/admin/home-hero/${hero.id}/edit`} />}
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
        payload={
          hero.photo[0]
            ? {
                menu: 'home-hero',
                values: {
                  kind: hero.kind,
                  photo: hero.photo[0],
                  video: hero.videoId ?? '',
                  youthVideo: base.youthVideoId,
                  youthEyebrow: base.youthEyebrow,
                  youthTitle: base.youthTitle,
                  youthChannel: channel,
                },
              }
            : null
        }
        empty="대표 사진이 없어 홈 화면을 그릴 수 없습니다."
        items={[
          { label: '보이는 때', value: when },
          { label: '종류', value: hero.kind === 'YOUTUBE' ? '유튜브 영상' : '사진' },
          ...(hero.videoId ? [{ label: '첫 화면 영상', value: link(hero.videoId) }] : []),
          {
            label: 'LP 영상',
            value: hero.isDefault ? link(base.youthVideoId) : '기본 모습의 LP 를 함께 씁니다',
          },
          ...(hero.isDefault
            ? [
                { label: 'LP 윗줄', value: base.youthEyebrow || '없음' },
                { label: 'LP 제목', value: base.youthTitle },
              ]
            : []),
          ...(hero.isDefault
            ? [
                {
                  label: '채널 칩',
                  value: channel ? (
                    <a
                      href={channel.href}
                      target="_blank"
                      rel="noreferrer"
                      className="break-all underline-offset-4 hover:underline"
                    >
                      {channel.label}
                    </a>
                  ) : (
                    '끔'
                  ),
                },
              ]
            : []),
        ]}
        meta={
          <RecordMeta
            createdAt={hero.createdAt}
            createdBy={hero.createdBy ? names[hero.createdBy] : '시스템'}
            updatedAt={hero.updatedAt}
            updatedBy={hero.updatedBy ? names[hero.updatedBy] : '시스템'}
          />
        }
      />
    </>
  );
};
