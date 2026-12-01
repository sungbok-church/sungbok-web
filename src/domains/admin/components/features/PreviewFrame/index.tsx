'use client';

import {
  PREVIEW_READY,
  PREVIEW_SCROLL,
  PREVIEW_VALUES,
  type PreviewTarget,
  type PreviewMenu,
  type PreviewPayload,
  readPreviewMessage,
  toPreviewAlbum,
  toPreviewIssue,
  toPreviewResource,
  toPreviewSermon,
} from '@/domains/admin/lib/preview';
import { type HomeHeroData, YOUTH_VIDEO_DEFAULT_ID } from '@/domains/home/api/homeHero';
import { HomeLead } from '@/domains/home/components/widgets/HomeLead';
import { TurntableStage } from '@/domains/home/components/widgets/RecentSermons/TurntableStage';
import { formatKoTime, WORSHIP_DAY_LABEL } from '@/domains/home/api/worshipSchedule';
import { WorshipTimes } from '@/domains/home/components/widgets/WorshipTimes';
import type { WorshipServiceSummary } from '@/domains/home/data/worshipTimes';
import { toDepartmentPage } from '@/domains/next-generation/api/departmentPage';
import { parseYoutubeVideoId } from '@/domains/resources/api/resourceInput';
import { toUploadedPhoto } from '@/shared/lib/uploadedPhoto';
import { DepartmentPage } from '@/domains/next-generation/components/widgets/DepartmentPage';
import { ResourceViewPage } from '@/domains/resources/components/features/ResourceViewPage';
import { AlbumPage } from '@/domains/news/components/widgets/AlbumPage';
import { BulletinPage } from '@/domains/news/components/widgets/BulletinPage';
import { SermonWatchPage } from '@/domains/worship-video/components/features/SermonWatchPage';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { useEffect, useState } from 'react';

/** 저장 전 값을 공개 화면 부품 그대로 — 주보는 주보 화면, 교회앨범은 앨범 화면, 주일광고 · 성복의 뜰은 «영상 한 편» 화면 */
const Preview = ({
  payload,
  worship,
}: {
  payload: PreviewPayload;
  worship: readonly WorshipServiceSummary[];
}) => {
  if (payload.menu === 'home-hero') {
    const v = payload.values;
    const photo = v.photo ? toUploadedPhoto(readSupabaseEnv()?.url ?? '', v.photo) : null;
    if (!photo) return null;
    const videoId = v.kind === 'YOUTUBE' ? (parseYoutubeVideoId(v.video) ?? null) : null;
    const hero: HomeHeroData = {
      kind: videoId ? 'youtube' : 'photo',
      photo,
      alt: v.photo?.alt || '성복교회',
      videoId,
      youthVideoId: parseYoutubeVideoId(v.youthVideo) ?? YOUTH_VIDEO_DEFAULT_ID,
      youthLabels: { eyebrow: v.youthEyebrow, title: v.youthTitle, channel: v.youthChannel },
    };
    // 홈처럼 히어로 다음 섹션 · LP 턴테이블까지 — 스크롤하면 카드로 줄어들어 사진 띠에 내려앉는 것까지 본다
    return (
      <>
        <HomeLead hero={hero} />
        <div className="bg-b1-bg relative z-0">
          <WorshipTimes services={worship} />
          {/* LP 턴테이블 — 고친 영상 · 글자 · 채널 칩 그대로(홈처럼 넓은 화면에서만). 수정 화면의 «LP 영상» 탭이 이리로 옮긴다 */}
          <div data-preview-target="lp" className="hidden md:block">
            <TurntableStage
              key={hero.youthVideoId}
              videoId={hero.youthVideoId}
              labels={hero.youthLabels}
              endW={80}
              endH={45}
              endRadiusPx={16}
              darkHex="#0b0b0d" /* design-lint-ignore: 홈 LP 무대와 같은 어둠(홈 page.tsx 와 같은 값) */
            />
          </div>
        </div>
      </>
    );
  }
  if (payload.menu === 'departments') {
    const v = payload.values;
    // 예배 안내는 고치는 중인 줄(시각이 빈 줄은 뺀다)
    const deptWorship = v.worship.flatMap(w =>
      /^\d{2}:\d{2}$/.test(w.startsAt)
        ? [{ day: WORSHIP_DAY_LABEL[w.day], time: formatKoTime(w.startsAt), place: w.place }]
        : []
    );
    const page = toDepartmentPage(v.slug, readSupabaseEnv()?.url ?? '', deptWorship, {
      ...v,
      extra: v.extra.trim() || null,
      staff: v.staff.map(s => ({ ...s, greeting: s.greeting.trim() || null })),
    });
    return page.photos.length > 0 ? <DepartmentPage {...page} /> : null;
  }
  if (payload.menu === 'bulletin') {
    const issue = toPreviewIssue(payload.values, readSupabaseEnv()?.url ?? '');
    return issue.pages.length > 0 ? (
      <BulletinPage issues={[issue]} basePath="/news/bulletin" />
    ) : null;
  }
  if (payload.menu === 'resources') {
    const { resource, videoLinks } = toPreviewResource(
      payload.values,
      readSupabaseEnv()?.url ?? ''
    );
    return <ResourceViewPage resource={resource} videoLinks={videoLinks} />;
  }
  if (payload.menu === 'album') {
    const album = toPreviewAlbum(payload.values, readSupabaseEnv()?.url ?? '');
    return album.images.length > 0 ? <AlbumPage albums={[album]} basePath="/news/album" /> : null;
  }
  const sermon = toPreviewSermon(payload.values);
  return sermon ? (
    <SermonWatchPage
      page={payload.menu}
      videoId={sermon.id}
      sermons={[sermon]}
      description={payload.values.description}
    />
  ) : null;
};

/**
 * 미리보기 틀(iframe) 안 — 부모(등록 · 수정 화면)가 보낸 저장 전 값을 공개 화면 부품 그대로 그린다(설계 6.10).
 * 붙으면 부모에게 «준비됨» 을 알리고, 값이 올 때마다 다시 그린다. 같은 출처 · 이 틀의 메뉴 메시지만 받는다.
 */
export const PreviewFrame = ({
  menu,
  worship = [],
}: {
  menu: PreviewMenu;
  /** 저장된 예배 시간표(홈 히어로 미리보기가 히어로 아래에 그린다) */
  worship?: readonly WorshipServiceSummary[];
}) => {
  const [payload, setPayload] = useState<PreviewPayload | null>(null);
  const [target, setTarget] = useState<PreviewTarget | null>(null);
  // 값이 처음 왔는지만 본다 — 값이 바뀔 때마다 옮기면 글자를 칠 때마다 보던 자리에서 튕긴다(자리는 탭을 바꿀 때만)
  const hasPayload = payload !== null;

  // 틀 안의 링크(헤더 메뉴 · 섹션 탭 · 다른 글)는 따라가지 않는다 — 공개 주소는 이 사이트의 iframe 안에 들어갈 수 없어(CSP)
  // 틀이 깨진다. 미리보기는 보여 주기만 한다
  useEffect(() => {
    const stay = (event: MouseEvent) => {
      if ((event.target as Element | null)?.closest?.('a[href]')) event.preventDefault();
    };
    document.addEventListener('click', stay, true);
    return () => document.removeEventListener('click', stay, true);
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent) return;
      const message = readPreviewMessage(event, window.location.origin);
      if (message?.type === PREVIEW_VALUES && message.menu === menu) setPayload(message);
      if (message?.type === PREVIEW_SCROLL) setTarget(message.target);
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: PREVIEW_READY }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, [menu]);

  // 고치는 자리로 — 값이 그려진 뒤에(LP · 부서 정보는 펼쳐진 끝, 사진은 시작, 맨 위는 처음으로). 틀의 폭이 바뀌면(PC · 태블릿 ·
  // 휴대폰) 다시 — 좁은 폭에서 숨었던 자리가 넓은 폭에서 나타나도 그리로 간다
  useEffect(() => {
    if (!hasPayload || !target) return;
    const go = () => {
      if (target === 'top') {
        window.scrollTo({ top: 0 });
        return;
      }
      // 공개 화면이 data-preview-target 으로 표시한 자리. 정보(부서 예배 · 소개 · 담당자) · LP 글자는 스크롤로 펼쳐진다 —
      // 다 보이는 곳(그 구역의 끝, 그 안에 사진 쇼케이스가 이어지면 쇼케이스가 화면 아래에 닿기 직전)까지 내린다. 사진은 그 시작으로
      const at = (name: string) => document.querySelector(`[data-preview-target="${name}"]`);
      const el = at(target);
      // 숨은 구역(휴대폰 폭의 LP 무대 등)은 크기가 없다 — 옮기지 않는다
      if (!el || el.getClientRects().length === 0) return;
      const pageY = (r: DOMRect, edge: 'top' | 'bottom') => r[edge] + window.scrollY;
      if (target === 'photos') window.scrollTo({ top: pageY(el.getBoundingClientRect(), 'top') });
      else {
        const photos = target === 'info' ? at('photos') : null;
        const end = Math.min(
          pageY(el.getBoundingClientRect(), 'bottom'),
          photos ? pageY(photos.getBoundingClientRect(), 'top') : Infinity
        );
        window.scrollTo({ top: Math.max(0, end - window.innerHeight) });
      }
    };
    go();
    window.addEventListener('resize', go);
    return () => window.removeEventListener('resize', go);
  }, [hasPayload, target]);

  return payload ? <Preview payload={payload} worship={worship} /> : null;
};
