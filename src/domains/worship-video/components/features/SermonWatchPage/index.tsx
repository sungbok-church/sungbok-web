'use client';

import { clearPlay, wantsPlay } from '@/domains/worship-video/api/playIntent';
import { buildChips, neighbors } from '@/domains/worship-video/api/sermonList';
import { useSermonLibrary } from '@/domains/worship-video/api/useSermonLibrary';
import { useYoutubePlayState } from '@/domains/worship-video/api/useYoutubePlayState';
import type { Sermon } from '@/domains/worship-video/api/worshipVideo.types';
import { SermonInfo } from '@/domains/worship-video/components/features/SermonInfo';
import { SermonPlayer } from '@/domains/worship-video/components/features/SermonPlayer';
import { SermonSidebar } from '@/domains/worship-video/components/features/SermonSidebar';
import { FOCUS } from '@/shared/components/ui/controlStyles';
import {
  LoadingStatus,
  QueryStatus,
  StatusRegion,
} from '@/domains/worship-video/components/features/StatusText';
import { VideoNotFound } from '@/domains/worship-video/components/features/VideoNotFound';
import { videoPageProfile } from '@/domains/worship-video/config/videoPageProfile';
import type { VideoPage } from '@/domains/worship-video/config/worshipPages';
import type { SheetLink } from '@/domains/resources/api/sheetLinks';
import { useIsClient } from '@/shared/lib/hooks/useIsClient';
import { cn } from '@/shared/lib/utils';
import { getSmoothScroller } from '@/shared/lib/smoothScroll';
import { useEffect, useMemo, useRef, useState } from 'react';

interface Props {
  page: VideoPage;
  videoId: string;
  /** 이 영상에 연결된 공개 자료(설교 시트지) — 서버가 자료실에서 찾아 넘긴다. 없으면 카드를 그리지 않는다 */
  sheets?: readonly SheetLink[];
  /** 서버가 받은 영상 목록 — 없으면(서버가 못 받음) 화면이 /api 로 받는다 */
  sermons?: Sermon[];
  /** 서버가 받은 이 영상의 설명 — 없으면 화면이 /api 로 받는다 */
  description?: string;
  /** 옆 목록 칩의 카테고리 순서(예배 분류 — 관리자 순서). 없으면 최근 편이 있는 것부터 */
  chipOrder?: readonly string[];
}

const WatchView = ({
  page,
  sermons,
  current,
  sheets,
  description,
  chipOrder,
}: Pick<Props, 'page' | 'sheets' | 'description' | 'chipOrder'> & {
  sermons: Sermon[];
  current: Sermon;
}) => {
  const profile = videoPageProfile(page);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);

  // 눌러서 넘어온 설교인지 — 들어올 때 한 번 정한다. 이 화면은 설교마다 새로 만들어진다(Next 가 주소의 영상 id 로
  // 화면을 가른다) — 그래서 요청은 여기서 읽고 지운다: 지우지 않으면 뒤로·앞으로 가기로 다시 들어왔을 때도
  // 누르지 않았는데 재생되고, 브라우저가 되찾아 준 화면 위치도 아래 맞추기가 덮어 버린다.
  const [arrivedToPlay] = useState(() => wantsPlay(current.id));
  useEffect(() => {
    clearPlay(current.id);
  }, [current.id]);
  // 재생 중인지는 플레이어가 알려 준다. 끝내 알려 주지 않으면(광고 차단기 등) 눌러서 넘어온 설교를 재생 중으로 본다
  const playing = useYoutubePlayState(frameRef, current.id) ?? arrivedToPlay;

  // 칩으로 둘러보는 시리즈 — 고르지 않았으면 보고 있는 설교의 시리즈. 다른 설교로 넘어가면 화면이 새로 만들어져 잊힌다
  const [browsing, setBrowsing] = useState<string>();
  const seriesName = browsing ?? current.series;
  // 옆 목록의 칩 — 시리즈(예배 분류는 카테고리, buildSeries). 연도 칩 페이지(주일광고)는 옆 목록을 묶지 않는다(flat)
  const series = useMemo(() => buildChips(sermons, 'series', chipOrder), [sermons, chipOrder]);
  const { older, newer } = neighbors(sermons, current.id, profile.flat);

  // 한 번만 맞춘다 — 다른 화면에 갔다 돌아오면(Next 가 숨겨 둔 이 화면을 다시 보인다) 효과가 다시 돌아, 읽던 자리에서
  // 위로 끌려 올라갔다(2026-12-12)
  const aligned = useRef(false);
  // 눌러서 넘어왔으면 플레이어부터 «이전 · 목록 · 다음» 까지 한 화면에 들어오게 맞춘다 — 서브페이지 머리(제목·메뉴)가 커서
  // 노트북 화면에서는 플레이어 아래가 잘린다. 주소로 바로 들어온 경우는 맨 위 그대로 둔다.
  useEffect(() => {
    if (!arrivedToPlay || aligned.current) return;
    // 재는 건 다음 프레임 — 페이지가 바뀐 뒤의 스크롤 위치(Next 가 맞춘다)가 자리 잡은 뒤에
    const frame = requestAnimationFrame(() => {
      const player = playerRef.current;
      const nav = navRef.current;
      if (!player || !nav) return;
      aligned.current = true;
      // 고정 헤더 여백은 전역 scroll-padding-top(globals.css)을 읽어 쓴다 — 홈 앵커와 같은 기준
      const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const top = player.getBoundingClientRect().top;
      if (top >= offset && nav.getBoundingClientRect().bottom <= window.innerHeight) return;
      const y = Math.max(0, top + window.scrollY - offset);
      // 새 페이지에 들어온 것이라 미끄러지지 않고 바로 간다. Lenis 는 페이지 크기를 나중에 다시 재므로
      // (앞 페이지의 스크롤 한도에 잘리지 않게) 지금 크기로 먼저 재게 한다.
      const lenis = getSmoothScroller();
      if (lenis) {
        lenis.resize();
        lenis.scrollTo(y, { immediate: true });
      } else window.scrollTo({ top: y, behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, [current.id, arrivedToPlay]);

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-7">
      <div className="min-w-0">
        <div ref={playerRef}>
          <SermonPlayer
            sermon={current}
            title={`${current.title} ${profile.videoNoun}`}
            frameRef={frameRef}
          />
        </div>
        <SermonInfo
          page={page}
          sermon={current}
          older={older}
          newer={newer}
          navRef={navRef}
          sheets={sheets}
          description={description}
        />
      </div>
      <SermonSidebar
        page={page}
        sermons={sermons}
        series={series}
        current={current}
        mark={playing ? '재생 중' : '현재 영상'}
        seriesName={seriesName}
        onSeries={setBrowsing}
      />
    </div>
  );
};

/**
 * 설교 한 편 페이지(/worship/sunday/영상id) — 유튜브 플레이어 + 제목·이동·설명란 + 설교 목록(시리즈 칩과 회차).
 * 서버가 받은 목록 · 설명(sermons · description)을 그대로 그린다 — 미리 그린 HTML 에 들어간다(ADR 0024).
 * 서버가 못 받았으면(빌드 중 실패 등) 화면이 /api 로 받는다. 목록에 없는 영상은 서버가 404 를 낸다 —
 * 화면이 받은 목록에 없을 때도 같은 «찾을 수 없습니다» 부품(VideoNotFound)을 보인다.
 */
export const SermonWatchPage = ({
  page,
  videoId,
  sheets,
  sermons,
  description,
  chipOrder,
}: Props) => {
  const isClient = useIsClient();
  if (sermons)
    return (
      <WatchOrMissing
        page={page}
        videoId={videoId}
        sheets={sheets}
        sermons={sermons}
        description={description}
        chipOrder={chipOrder}
      />
    );
  // 화면이 받는 경우는 브라우저에 붙은 뒤에만 — react-query 는 그리는 중에 지금 시각을 읽어 미리 그리기에 쓸 수 없다
  if (!isClient)
    return (
      <StatusRegion>
        <LoadingStatus />
      </StatusRegion>
    );
  return <FetchedWatch page={page} videoId={videoId} sheets={sheets} />;
};

const WatchOrMissing = ({
  page,
  videoId,
  sheets,
  sermons,
  description,
  chipOrder,
}: Props & { sermons: Sermon[] }) => {
  const current = sermons.find(s => s.id === videoId);
  if (!current) return <VideoNotFound page={page} />;
  return (
    <WatchView
      page={page}
      sermons={sermons}
      current={current}
      sheets={sheets}
      description={description}
      chipOrder={chipOrder}
    />
  );
};

const FetchedWatch = ({
  page,
  videoId,
  sheets,
}: Omit<Props, 'sermons' | 'description' | 'chipOrder'>) => {
  const q = useSermonLibrary(page);
  if (q.data?.length)
    return <WatchOrMissing page={page} videoId={videoId} sheets={sheets} sermons={q.data} />;
  return (
    // 상태 문구를 같은 상자 안에서 바꿔 끼운다 — «다시 시도» 뒤 포커스가 이 상자에 남아 문서 맨 위로 튀지 않는다
    <div data-focus-host tabIndex={-1} className={cn('rounded', FOCUS)}>
      <QueryStatus
        query={q}
        empty={`아직 등록된 ${videoPageProfile(page).videoNoun}이 없습니다.`}
      />
    </div>
  );
};
