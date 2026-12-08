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
import { HOME_HERO_DEFAULT_ALT, type HomeHeroData } from '@/domains/home/api/homeHero';
import { HomeHero } from '@/domains/home/components/widgets/HomeHero';
import { FirstVisitSection } from '@/domains/home/components/widgets/FirstVisit';
import { GUIDE_TITLE, GuideLists } from '@/domains/home/components/widgets/FirstVisit/GuideLists';
import { formatKoTime, WORSHIP_DAY_LABEL } from '@/domains/home/api/worshipSchedule';
import { toDepartmentPage } from '@/domains/next-generation/api/departmentPage';
import { parseYoutubeVideoId } from '@/shared/lib/youtube';
import { toUploadedPhoto } from '@/shared/lib/uploadedPhoto';
import { DepartmentPage } from '@/domains/next-generation/components/widgets/DepartmentPage';
import { ResourceViewPage } from '@/domains/resources/components/features/ResourceViewPage';
import { AlbumPage } from '@/domains/news/components/widgets/AlbumPage';
import { BulletinPage } from '@/domains/news/components/widgets/BulletinPage';
import { SermonWatchPage } from '@/domains/worship-video/components/features/SermonWatchPage';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { toChurchLocation } from '@/shared/api/churchLocation';
import { Directions } from '@/domains/location/components/widgets/Directions';
import { toPastor } from '@/domains/about/api/pastors';
import { PastorIntro } from '@/domains/about/components/widgets/PastorIntro';
import { staffMembers } from '@/domains/about/api/staff';
import { trainingStages } from '@/domains/about/api/training';
import { StaffGrid } from '@/domains/about/components/widgets/StaffList';
import { TrainingPath } from '@/domains/about/components/widgets/TrainingPath';
import { startTransition, useEffect, useState } from 'react';
import { WorshipListPreview } from './WorshipListPreview';
import { toAlbumRef, toIssueRef } from '@/domains/news/api/newsModel';

/** 저장 전 값을 공개 화면 부품 그대로 — 주보는 주보 화면, 교회앨범은 앨범 화면, 주일광고 · 성복의 뜰은 «영상 한 편» 화면, 예배 영상은 «설교 목록» */
const Preview = ({ payload }: { payload: PreviewPayload }) => {
  if (payload.menu === 'home-hero') {
    const v = payload.values;
    const photo = v.photo ? toUploadedPhoto(readSupabaseEnv()?.url ?? '', v.photo) : null;
    if (!photo) return null;
    const videoId = v.kind === 'YOUTUBE' ? (parseYoutubeVideoId(v.video) ?? null) : null;
    const hero: HomeHeroData = {
      kind: videoId ? 'youtube' : 'photo',
      photo,
      alt: v.photo?.alt || HOME_HERO_DEFAULT_ALT,
      videoId,
    };
    // 첫 화면만(LP 턴테이블은 홈 화면 home_page 로 옮겼다 — 2026-12-07)
    return <HomeHero hero={hero} />;
  }
  if (payload.menu === 'staff') {
    // 섬기는 이들의 명단(맨 위 담임목사 칸은 «원로 · 담임목사» 에서 — 그리지 않는다). 공개 화면과 같은 변환(staffMembers) —
    // 직분 순서 · 이름은 수정 화면의 탭(공통코드 STAFF_ROLE)
    const v = payload.values.members;
    const members = staffMembers(
      v.map(m => ({
        role_id: m.roleId,
        name: m.name,
        duties: m.duties.split('\n').map(l => l.trim()),
        photo: m.photo?.path ?? null,
        legacy: m.photo ? null : m.legacy,
      })),
      payload.values.roles,
      v.flatMap(m => (m.photo ? [{ ...m.photo, variants: m.photo.variants ?? null }] : [])),
      readSupabaseEnv()?.url ?? ''
    );
    return <StaffGrid members={members} />;
  }
  if (payload.menu === 'training') {
    // 양육·훈련 — 주가 비었거나 숫자가 아닌 과정은 빠진다(저장 때 막힌다). 남는 것이 없으면 공개 화면처럼 기본값
    const stages = trainingStages(
      payload.values.stages.map(s => ({
        title: s.title,
        courses: s.courses.map(c => ({ ...c, weeks: c.weeks.trim() ? Number(c.weeks) : NaN })),
      }))
    );
    return <TrainingPath stages={stages} />;
  }
  if (payload.menu === 'pastors') {
    const v = payload.values;
    const base = readSupabaseEnv()?.url ?? '';
    // 교회소개 › 원로목사 · 담임목사의 편지지(사진 · 서명을 올리지 않았으면 레포의 그림)
    return (
      <PastorIntro
        pastor={toPastor({
          ...v,
          photo: v.photo ? toUploadedPhoto(base, v.photo) : null,
          sign: v.sign ? toUploadedPhoto(base, v.sign) : null,
        })}
      />
    );
  }
  if (payload.menu === 'location')
    // 찾아오시는 길 › 오시는 길 본문(지도 · 주소 · 주차 · 대중교통 · 전화)
    return <Directions location={toChurchLocation(payload.values)} />;
  if (payload.menu === 'newcomer-guide') {
    const v = payload.values;
    const bg = v.bg ? toUploadedPhoto(readSupabaseEnv()?.url ?? '', v.bg) : null;
    // 홈 «처음 오신 분께» 섹션 + 그 단추가 여는 창의 «새가족 과정 안내»(공개 홈에서는 떠 있는 창 — 여기서는 섹션 아래에 펼쳐 둔다)
    return (
      <>
        <FirstVisitSection guide={{ ...v, bg }} address={v.address} onOpen={() => {}} />
        <div className="bg-b1-bg px-[6vw] py-12">
          <div className="bg-b1-surface mx-auto flex max-w-[390px] flex-col overflow-hidden rounded-2xl shadow-2xl">
            <div className="border-b1-border text-b1-text text-body-sm flex min-h-[4.5rem] items-center border-b px-5 font-bold">
              {GUIDE_TITLE}
            </div>
            <div className="flex flex-col gap-6 px-5 py-5">
              <GuideLists steps={v.steps} weeks={v.weeks} />
            </div>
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
      <BulletinPage issues={[toIssueRef(issue)]} issue={issue} basePath="/news/bulletin" />
    ) : null;
  }
  if (payload.menu === 'resources') {
    const { resource, videoLinks } = toPreviewResource(
      payload.values,
      readSupabaseEnv()?.url ?? ''
    );
    return <ResourceViewPage resource={resource} videoLinks={videoLinks} backLink={false} />;
  }
  if (payload.menu === 'worship-videos') return <WorshipListPreview values={payload.values} />;
  if (payload.menu === 'album') {
    const album = toPreviewAlbum(payload.values, readSupabaseEnv()?.url ?? '');
    return album.images.length > 0 ? (
      <AlbumPage albums={[toAlbumRef(album)]} album={album} basePath="/news/album" />
    ) : null;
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
export const PreviewFrame = ({ menu }: { menu: PreviewMenu }) => {
  const [payload, setPayload] = useState<PreviewPayload | null>(null);
  const [target, setTarget] = useState<PreviewTarget | null>(null);
  // 값이 처음 왔는지만 본다 — 값이 바뀔 때마다 옮기면 글자를 칠 때마다 보던 자리에서 튕긴다(자리는 탭을 바꿀 때만)
  const hasPayload = payload !== null;

  // 틀 안의 링크(공개 화면 부품 안의 다른 글 · 오시는 길 등)는 따라가지 않는다 — 공개 주소는 이 사이트의 iframe 안에 들어갈 수 없어(CSP)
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
      // 전환으로 — 공개 화면을 통째로 다시 그리는 일이 같은 일꾼(메인 스레드)의 타이핑을 막지 않게 뒤로 미룬다(2026-12-08 점검)
      if (message?.type === PREVIEW_VALUES && message.menu === menu)
        startTransition(() => setPayload(message));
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
      // 숨은 구역은 크기가 없다 — 옮기지 않는다(LP 자리는 휴대폰 폭이면 안내 한 줄이라 그대로 맨 위)
      if (!el || el.getClientRects().length === 0) return;
      const pageY = (r: DOMRect, edge: 'top' | 'bottom') => r[edge] + window.scrollY;
      if (target === 'photos') window.scrollTo({ top: pageY(el.getBoundingClientRect(), 'top') });
      // 새가족 안내의 등록 절차 · 과정, 섬기는 이들의 직분, 양육·훈련의 코스는 그 시작으로(머리가 틀 끝에 붙지 않게 조금 위 여유)
      else if (
        target === 'steps' ||
        target === 'course' ||
        target.startsWith('staff-') ||
        target.startsWith('stage-')
      )
        window.scrollTo({ top: Math.max(0, pageY(el.getBoundingClientRect(), 'top') - 24) });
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

  return payload ? <Preview payload={payload} /> : null;
};
