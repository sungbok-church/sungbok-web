'use client';

import type { NextGenerationCovers } from '@/domains/home/components/widgets/NextGeneration/data';
import { DUSK_H, SKY_WITH_DUSK } from '@/domains/home/components/widgets/NextGeneration/sky';
import { useMediaQuery } from '@/shared/lib/hooks/useMediaQuery';
import dynamic from 'next/dynamic';

// 빈 자리 — 섹션과 같은 높이 · 배경. 서버 HTML 과 받기 전에 그리고, 받으면 섹션이 그 자리를 그대로 차지한다(아래 내용이 밀리지 않게).
// 높이는 NextGeneration 의 바깥 크기와 같아야 한다: 해 질 녘(DUSK_H) + 무대(한 화면 · 최소 560px) + 여명 꼬리(58vh · 최소 420px).
const NightSkySpace = () => (
  <div aria-hidden className="w-full" style={{ background: SKY_WITH_DUSK }}>
    <div style={{ height: DUSK_H }} />
    <div className="h-screen min-h-[560px]" />
    <div style={{ height: '58vh', minHeight: 420 }} />
  </div>
);

const NextGeneration = dynamic(
  () => import('@/domains/home/components/widgets/NextGeneration').then(m => m.NextGeneration),
  { ssr: false, loading: NightSkySpace }
);

/**
 * 홈의 다음세대 별자리 — 넓은 화면(768px 이상)용 섹션이라 폰에서는 숨긴다(기획 요구 8 — 별자리는 touch-action:none 이라
 * 폰에서 그 높이만큼 스크롤이 막힌다). CSS 로만 숨기면 폰도 섹션의 코드를 받고 하이드레이션한다 — 넓은 화면일 때만 코드를
 * 받는다(폰은 받지 않는다). 첫 화면 아래(예배 시간 · 영상 · 광고 다음)라 서버 HTML 은 빈 자리만 그린다.
 */
export const HomeDesktopStages = ({
  covers,
}: {
  /** 다음세대 별자리 카드 사진 — 부서(주소 slug)마다 첫 사진, 없으면 레포의 부서 컷 */
  covers: NextGenerationCovers;
}) => {
  const wide = useMediaQuery('(min-width: 768px)');
  return (
    <div className="hidden md:block">
      {wide ? <NextGeneration covers={covers} /> : <NightSkySpace />}
    </div>
  );
};
