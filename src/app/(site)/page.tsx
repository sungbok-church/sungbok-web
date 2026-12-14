import { loadHomeHero } from '@/domains/home/api/homeHeroLoad.server';
import { loadHomeNews } from '@/domains/home/api/homeNewsLoad.server';
import { loadHomePage } from '@/domains/home/api/homePageLoad.server';
import { loadNewcomerGuide } from '@/domains/home/api/newcomerGuideLoad.server';
import { loadDepartmentCovers } from '@/domains/next-generation/api/departmentsLoad.server';
import { loadWorshipServices } from '@/domains/home/api/worshipLoad.server';
import { loadHomeVideoFeed } from '@/domains/home/api/homeVideoCache.server';
import { devHomeVideoMock } from '@/domains/home/data/homeVideoMock';
import { HomeVideoFeedProvider } from '@/domains/home/api/useHomeVideoFeed';
import { ChurchNews } from '@/domains/home/components/widgets/ChurchNews';
import { FirstVisit } from '@/domains/home/components/widgets/FirstVisit';
import { HomeLead } from '@/domains/home/components/widgets/HomeLead';
import { LiveStage } from '@/domains/home/components/widgets/LiveStage';
import { HomeDesktopStages } from '@/domains/home/components/widgets/HomeDesktopStages';
import { NoticeReel, NoticeReelSkeleton } from '@/domains/home/components/widgets/NoticeReel';
import { HomeVideoWarmup } from '@/domains/home/components/widgets/HomeVideoWarmup';
import { Section } from '@/domains/home/components/features/Section';
import { WorshipTimes } from '@/domains/home/components/widgets/WorshipTimes';
import type { HomeVideoFeedData } from '@/domains/home/api/homeVideoFeed';
import { loadChurchLocation } from '@/shared/api/churchLocationLoad.server';
import { loadPastors } from '@/domains/about/api/pastorsLoad.server';
import { loadForPage } from '@/shared/api/loadForPage.server';
import { brandAssetPath } from '@/shared/api/brand';
import { loadBrand } from '@/shared/api/brandLoad.server';
import { CHANNEL_ID } from '@/domains/home/data/homeVideo';
import { SITE_NAME, churchJsonLd, pageMetadata, siteOrigin } from '@/shared/lib/seo';
import { Suspense } from 'react';

// 홈은 미리 그려 둔다(ADR 0024) — 영상 피드는 서버 캐시(homeVideoCache.server, 60초마다 확인)에서 와 HTML 에 들어 있다.
// 캐시가 비어 있을 때도 첫 화면은 영상 조회를 기다리지 않는다 — 영상 영역만 따로 이어 보내고,
// 브라우저에서는 60초 간격 확인을 이어 간다.

export const metadata = pageMetadata({ title: SITE_NAME, path: '/' });

const HomeVideoFallback = () => (
  <div role="status" aria-label="영상 정보 준비 중">
    <Section>
      <div
        className="bg-b1-border/40 aspect-video rounded-2xl lg:aspect-[21/9] lg:rounded-3xl"
        aria-hidden
      />
      <div
        className="bg-b1-surface border-b1-border relative mt-3 h-40 rounded-2xl border sm:h-28 lg:-mt-10 lg:mr-10 lg:ml-auto lg:max-w-[640px]"
        aria-hidden
      />
    </Section>
    <NoticeReelSkeleton />
  </div>
);

const HomeVideoSections = async ({ feed }: { feed: Promise<HomeVideoFeedData | undefined> }) => (
  <HomeVideoFeedProvider initial={await feed}>
    <LiveStage />
    <NoticeReel />
  </HomeVideoFeedProvider>
);

export default async function Home() {
  // 실패 규칙은 loadForPage — 운영 중 다시 그리다 실패하면 직전 홈을 유지하고, 빌드 · 개발 서버에서는
  // 영상 영역을 비운 채 그려 브라우저가 /api/home-video 로 받게 한다.
  // 로컬에서 라이브 화면을 볼 때(`HOME_VIDEO_MOCK=live pnpm dev`)는 가짜 피드로 — 운영에서는 늘 null(devHomeVideoMock)
  const mock = devHomeVideoMock();
  const feed = mock ? Promise.resolve(mock) : loadForPage(() => loadHomeVideoFeed());
  // 홈 히어로(관리자 설정 — 서버 캐시, 저장하면 바로 반영). 못 읽으면 직전 홈 · 장애 대비 사진
  // 예배 시간표(관리자 «예배 시간표» — 서버 캐시, 저장하면 바로 반영)
  // 교회 소식(성복의 뜰 · 교회앨범 최신 글 — 서버 캐시, 저장하면 바로 반영)
  // 홈 화면(표어 · 사진 띠 · 청년 예배 LP — 관리자 «홈», 서버 캐시, 저장하면 바로 반영)
  // 다음세대 별자리 사진 = 부서마다 첫 사진(관리자 «다음세대 부서», 2026-12-07)
  // 처음 오신 분께 · 등록 창의 안내(관리자 «새가족 › 안내», 2026-12-07)
  const [hero, page, worship, news, covers, guide, location, pastors, brand] = await Promise.all([
    loadHomeHero(),
    loadHomePage(),
    loadWorshipServices(),
    loadHomeNews(),
    loadDepartmentCovers(),
    loadNewcomerGuide(),
    loadChurchLocation(),
    loadPastors(),
    loadBrand(),
  ]);
  // 검색엔진이 읽는 교회 정보(schema.org Church) — 이름 · 주소 · 전화 · 로고 · 유튜브 채널. `<` 를 풀어 써서 script 를 닫지 못하게 한다
  const jsonLd = JSON.stringify(
    churchJsonLd({
      origin: siteOrigin(),
      address: [location.address, location.addressDetail].filter(Boolean).join(' '),
      phone: location.phone,
      email: location.email,
      logo: brand.logoUrl ? brandAssetPath('logo', 192, brand.version) : null,
      sameAs: [`https://www.youtube.com/channel/${CHANNEL_ID}`],
    })
  ).replace(/</g, '\\u003c');
  return (
    <>
      {/* eslint-disable-next-line react/no-danger -- JSON-LD 는 Next 권장대로 script 에 그대로 싣는다(텍스트로 넣으면 HTML 이스케이프로 JSON 이 깨진다). `<` 는 위에서 풀어 써 script 를 닫지 못한다 */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      {/* 히어로 → 사진 띠 → 표어 → 담임 (HomeLead 가 HomeHero 를 품고 변형 무대로 잇는다) */}
      <HomeLead hero={hero} motto={page.motto} strip={page.strip} pastor={pastors.LEAD} />
      <HomeVideoWarmup />
      <div className="bg-b1-bg relative z-0">
        <WorshipTimes services={worship} />
        {/* 영상 준비는 첫 화면과 독립적으로 완료되는 대로 반영한다. */}
        <Suspense fallback={<HomeVideoFallback />}>
          <HomeVideoSections feed={feed} />
        </Suspense>
        {/* LP 턴테이블·다음세대 별자리 — 넓은 화면 전용. 폰은 숨기고 코드도 받지 않는다(HomeDesktopStages) */}
        <HomeDesktopStages youth={page.youth} covers={covers} />
        {/* 교회 소식 — 좌 헤드라인 + 우 카드 뉴스(성복의 뜰 · 교회앨범 최신 글, 없으면 그리지 않는다) */}
        <ChurchNews news={news} />
        {/* 처음 오신 분께 (새신자) — 풀블리드 + 스크롤 고정 배경 + 등록·문의 플로팅 패널.
            지도 섹션은 찾아오시는 길 페이지로 옮겼다(ADR 0015) — 여기에는 주소 한 줄과 그 페이지 링크만 둔다. */}
        <FirstVisit guide={guide} location={location} />
      </div>
    </>
  );
}
