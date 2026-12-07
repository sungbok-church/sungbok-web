'use client';

import type { HomePageData } from '@/domains/home/api/homePage';
import type { NextGenerationCovers } from '@/domains/home/components/widgets/NextGeneration/data';
import { SKY_BG } from '@/domains/home/components/widgets/NextGeneration/sky';
import { HOME_LP_STAGE } from '@/domains/home/components/widgets/RecentSermons/data';
import { useMediaQuery } from '@/shared/lib/hooks/useMediaQuery';
import dynamic from 'next/dynamic';
import type { CSSProperties } from 'react';

// 빈 자리 — 섹션과 같은 높이 · 배경. 서버 HTML 과 받기 전에 그리고, 받으면 섹션이 그 자리를 그대로 차지한다(아래 내용이 밀리지 않게).
// 높이는 각 섹션의 바깥 크기와 같아야 한다: TurntableStage 의 <section>(320vh, 움직임 줄이기면 한 화면),
// NextGeneration 의 무대(한 화면 · 최소 560px) + 여명 꼬리(58vh · 최소 420px).
// LP 는 스크롤 후반에 어두운 원판이 화면을 덮고(동작 줄이기면 처음부터 덮인 마지막 모습) 별자리의 밤으로 이어진다 —
// 빈 자리도 아래쪽을 같은 어둠으로 칠해, 받기 전에 그 자리에 오거나(앵커 · 스크롤 복원) 받는 순간 흰 바탕이 튀지 않게.
const LpSpace = () => (
  <div
    aria-hidden
    // 배경은 클래스로 — 인라인 style 이면 움직임 줄이기의 어둠(motion-reduce:)이 덮지 못한다
    className="h-[320vh] w-full [background:linear-gradient(180deg,transparent_55%,var(--lp-dark)_75%)] motion-reduce:h-screen motion-reduce:[background:var(--lp-dark)]"
    style={{ '--lp-dark': HOME_LP_STAGE.darkHex } as CSSProperties}
  />
);
const NightSkySpace = () => (
  <div aria-hidden className="w-full" style={{ background: SKY_BG }}>
    <div className="h-screen min-h-[560px]" />
    <div style={{ height: '58vh', minHeight: 420 }} />
  </div>
);

const TurntableStage = dynamic(
  () =>
    import('@/domains/home/components/widgets/RecentSermons/TurntableStage').then(
      m => m.TurntableStage
    ),
  { ssr: false, loading: LpSpace }
);
const NextGeneration = dynamic(
  () => import('@/domains/home/components/widgets/NextGeneration').then(m => m.NextGeneration),
  { ssr: false, loading: NightSkySpace }
);

/**
 * 홈의 LP 턴테이블 · 다음세대 별자리 — 넓은 화면(768px 이상)용 섹션이라 폰에서는 숨긴다(기획 요구 8 — 별자리는
 * touch-action:none 이라 폰에서 그 높이만큼 스크롤이 막힌다. 폰 대체 화면은 따로 만든다).
 * CSS 로만 숨기면 폰도 두 섹션의 코드를 받고 하이드레이션한다 — 넓은 화면일 때만 코드를 받는다(폰은 받지 않는다).
 * 첫 화면 아래(예배 시간 · 영상 · 공지 다음)라 서버 HTML 은 빈 자리만 그린다.
 */
export const HomeDesktopStages = ({
  youth,
  covers,
}: {
  youth: HomePageData['youth'];
  /** 다음세대 별자리 카드 사진 — 부서(주소 slug)마다 첫 사진, 없으면 레포의 부서 컷 */
  covers: NextGenerationCovers;
}) => {
  const wide = useMediaQuery('(min-width: 768px)');
  return (
    <div className="hidden md:block">
      {wide ? (
        <>
          {/* 청년 예배 영상 — LP 턴테이블. 같은 화면이 다른 영상을 받으면 새로 그린다(플레이어 준비 상태가 앞 영상 것으로 남지 않게) */}
          <TurntableStage
            key={youth.videoId}
            videoId={youth.videoId}
            labels={youth.labels}
            when={youth.when}
            {...HOME_LP_STAGE}
          />
          {/* 다음세대 — LP 어둠 연속 → 여명. 밤하늘 별자리 + 커서 추종 카드 */}
          <NextGeneration covers={covers} />
        </>
      ) : (
        <>
          <LpSpace />
          <NightSkySpace />
        </>
      )}
    </div>
  );
};
