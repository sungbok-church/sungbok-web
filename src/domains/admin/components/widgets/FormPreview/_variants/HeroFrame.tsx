'use client';

// 시안 전용 미리보기 틀 — /admin/preview/form-preview 가 그린다. 부모(시안 C 의 [미리보기] 창)가 보낸 저장 전 값으로
// 실제 홈 부품(HomeLead → 히어로 · 예배 시간 · LP 턴테이블)을 그대로 그린다. 사진은 시안의 레포 사진. 저장하지 않는다.
import { parseYoutubeVideoId } from '@/domains/resources/api/resourceInput';
import type { HomeHeroData } from '@/domains/home/api/homeHero';
import { YOUTH_VIDEO_DEFAULT_ID } from '@/domains/home/api/homeHero';
import { HomeLead } from '@/domains/home/components/widgets/HomeLead';
import {
  TURNTABLE_LABELS_DEFAULT,
  TurntableStage,
  type TurntableLabels,
} from '@/domains/home/components/widgets/RecentSermons/TurntableStage';
import { WorshipTimes } from '@/domains/home/components/widgets/WorshipTimes';
import { useEffect, useState } from 'react';

import { HERO } from './data';

export const FRAME_READY = 'form-preview:ready';
export const FRAME_VALUES = 'form-preview:values';

export type HeroFrameValues = {
  kind: 'PHOTO' | 'YOUTUBE';
  alt: string;
  video: string;
  lpVideo: string;
  labels: TurntableLabels;
};

const INITIAL: HeroFrameValues = {
  kind: HERO.kind,
  alt: HERO.photo.alt,
  video: HERO.video,
  lpVideo: HERO.lpVideo,
  labels: TURNTABLE_LABELS_DEFAULT,
};

export const HeroFrame = () => {
  const [v, setV] = useState(INITIAL);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; values?: HeroFrameValues };
      if (data?.type === FRAME_VALUES && data.values) setV(data.values);
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: FRAME_READY }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const videoId = v.kind === 'YOUTUBE' ? (parseYoutubeVideoId(v.video) ?? null) : null;
  const hero: HomeHeroData = {
    kind: videoId ? 'youtube' : 'photo',
    photo: HERO.photo.src,
    alt: v.alt || '성복교회',
    videoId,
    youthVideoId: parseYoutubeVideoId(v.lpVideo) ?? YOUTH_VIDEO_DEFAULT_ID,
  };

  return (
    <>
      <HomeLead hero={hero} />
      <div className="bg-b1-bg relative z-0">
        <WorshipTimes />
        <div className="hidden md:block">
          <TurntableStage
            key={hero.youthVideoId}
            videoId={hero.youthVideoId}
            labels={v.labels}
            endW={80}
            endH={45}
            endRadiusPx={16}
            darkHex="#0b0b0d"
          />
        </div>
      </div>
    </>
  );
};
