'use client';
// 라이브 스테이지 — 유튜브 채널 실데이터(/api/home-video)로 채운다(2026-11-29 사용자 선택 — 시안 A).
//   · 라이브 중: 모든 크기에서 영상을 16:9 그대로(잘리지 않게 — 예배 화면 아래 자막이 잘리거나 가려지지 않게) 두고 제목 카드는
//     영상 밑에 겹치지 않게 둔다. 라이브 중임을 알린다(LiveAlert — 폰 · 태블릿은 헤더 밑 띠, PC 는 헤더 안 작은 단추) — 라이브
//     자리가 첫 화면에서 한참 아래라 하는지 모르기 쉬워서.
//   · 라이브 없음(담임목사 최신 설교 썸네일 정지 + 카드 버튼 → 유튜브 새 탭 재생): 넓은 화면(1024px 이상)은 21:9 띠 + 겹친
//     레이어드 카드, 그보다 좁으면 16:9 + 밑에 카드.
//   · «LIVE» 표시는 왼쪽 위, 소리 단추는 오른쪽 위(아래 자막을 가리지 않게). 1024px 미만(폰 · 태블릿 — 헤더가 메뉴 단추로
//     바뀌는 폭)은 둘 다 작게, 소리는 아이콘 단추 하나로.
// 라이브: 무음 자동재생 + 소리 켜기(홈 단일 소리 규칙).
import { ArrowUpRight, Volume2, VolumeX } from 'lucide-react';
import { YoutubeIcon } from '@/shared/components/brand/YoutubeIcon';
import { Photo } from '@/shared/components/features/Photo';
import { YoutubeThumb } from '@/shared/components/features/YoutubeThumb';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

import channelLogo from '@/assets/icons/sungbok-channel-logo.webp';
import {
  formatKoDate,
  liveServiceName,
  parseSermonTitle,
  watchHref,
  type SermonLinkData,
} from '@/domains/home/api/homeVideoFeed';
import { useHomeVideoFeed } from '@/domains/home/api/useHomeVideoFeed';
import { Section } from '@/domains/home/components/features/Section';
import { LABELS } from '@/domains/home/data/homeVideo';
import { Reveal } from '@/shared/components/features/Reveal';
import { getAudioOwner, useAudioFocus } from '@/shared/lib/audioFocus';
import { createPlayer, type YTPlayer } from '@/shared/lib/youtubePlayer';
import { useNearViewport } from '@/shared/lib/hooks/useNearViewport';
import { usePageLoaded } from '@/shared/lib/hooks/usePageLoaded';
import { useIsClient } from '@/shared/lib/hooks/useIsClient';
import { cn } from '@/shared/lib/utils';

const LIVE_ANCHOR = 'home-live';

/**
 * 라이브 중임을 알리는 링크 둘 — 누르면 라이브 자리로 간다. 서버 HTML 에는 없고 브라우저에 붙은 뒤 그린다(하이드레이션 어긋남 없음).
 *   · 1024px 미만(폰 · 태블릿): 헤더(높이 64px, 고정) 바로 밑에 붙는 알림 띠 — 내려도 따라온다. 사이트 틀이 헤더 바로 뒤에 둔 자리
 *     (#live-bar-slot)에 그린다(portal) — 무대를 감싼 Reveal 의 transform · 홈 본문의 z-0 이 fixed 위치와 겹침 순서를 가두지 않게,
 *     키보드 · 화면 낭독 순서는 헤더 다음이 되게(자리가 없으면 body 끝). 휴대폰 메뉴(z-60 · 70)보다는 아래다.
 *   · 1024px 이상(PC): 띠는 화면을 가려 거슬린다(2026-11-29 사용자) — 헤더 오른쪽 끝 자리(#header-live-slot, DockNav)에 작은 단추.
 * 띠가 붙어 있는 동안 <html data-live-bar> 를 걸어 1024px 미만의 앵커 이동 보정(scroll-padding-top)을 띠 높이만큼 늘린다
 * (globals.css) — 라이브 중 «이번 주 예배 시간» 등으로 옮겨 가도 제목이 띠 밑에 묻히지 않게.
 */
const LiveAlert = ({ service }: { service: string }) => {
  const isClient = useIsClient();
  // 제목에서 예배 이름을 못 뽑으면(liveServiceName 이 '라이브' 를 준다) «LIVE · 라이브» 대신 «LIVE» 만
  const named = service !== LABELS.liveSection;
  // 링크 이름은 보이는 글 그대로(덩어리 사이에 화면 낭독용 쉼표만 숨겨 넣는다). «LIVE» 는 영어로 읽게(lang) — 한국어로
  // 읽으면 글자마다 «엘 아이 브이 이» 로 읽힐 수 있다.
  const live = <span lang="en">{LABELS.onAir}</span>;
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-live-bar', '');
    return () => root.removeAttribute('data-live-bar');
  }, []);
  if (!isClient) return null;
  // 브라우저에 붙은 뒤에만 여기 온다(isClient) — 그리는 중에 DOM 을 읽어도 서버 HTML 과 어긋나지 않는다
  const barSlot = document.getElementById('live-bar-slot') ?? document.body;
  const headerSlot = document.getElementById('header-live-slot');
  const dot = (
    <span
      className="bg-b1-sunday h-2 w-2 shrink-0 rounded-full motion-safe:animate-pulse"
      aria-hidden
    />
  );
  return (
    <>
      {createPortal(
        <a
          href={`#${LIVE_ANCHOR}`}
          className="bg-b1-text text-body-sm fixed inset-x-0 top-16 z-40 font-semibold text-white no-underline focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none focus-visible:ring-inset lg:hidden"
        >
          <span className="mx-auto flex min-h-12 max-w-[1320px] items-center justify-between gap-3 px-6 md:px-[clamp(24px,4vw,56px)]">
            <span className="flex min-w-0 items-center gap-2">
              {dot}
              <span className="truncate">
                {live}
                {named && ` · ${service}`}
              </span>
            </span>
            <span className="sr-only">, </span>
            <span className="shrink-0 font-medium text-white/75">
              {LABELS.watchNow} <span aria-hidden>›</span>
            </span>
          </span>
        </a>,
        barSlot
      )}
      {headerSlot &&
        createPortal(
          <a
            href={`#${LIVE_ANCHOR}`}
            className="border-b1-border bg-b1-surface text-b1-text text-caption hover:border-b1-text/30 inline-flex h-9 items-center gap-2 rounded-full border px-3.5 font-semibold no-underline transition-colors"
          >
            {dot}
            {live}
            <span className="sr-only">
              {named && ` · ${service}`}, {LABELS.watchNow}
            </span>
            <span aria-hidden>›</span>
          </a>,
          headerSlot
        )}
    </>
  );
};

/**
 * 무대 전체를 덮는 링크(최신 설교 썸네일) — 사이트 안이면 같은 창(next/link), 유튜브면 새 창.
 * 유튜브면 아래 카드의 «유튜브에서 보기» 와 같은 곳이라 누르는 자리로만 둔다(키보드 · 화면 낭독기는 카드 하나로)
 */
const SermonStageLink = ({ link, label }: { link: SermonLinkData; label: string }) => {
  const className =
    // 포커스 표시는 흰 선 + 어두운 선을 겹친다 — 바탕이 사진이라 밝은 썸네일 위에서도 보이게. 모서리는 무대와 같게
    'absolute inset-0 rounded-2xl lg:rounded-3xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white focus-visible:ring-4 focus-visible:ring-black/60 focus-visible:ring-inset';
  return link.external ? (
    <a
      href={link.href}
      target="_blank"
      rel="noopener noreferrer"
      tabIndex={-1}
      aria-hidden
      className={className}
    />
  ) : (
    <Link href={link.href} aria-label={label} className={className} />
  );
};

export const LiveStage = () => {
  const stageRef = useRef<HTMLDivElement>(null);
  // 라이브 플레이어(플레이어 코드 약 1MB)는 무대 한 화면 앞에서 멈춘 채로 미리 만들고, 재생(영상 데이터)은 무대가
  // 실제로 화면에 들어왔을 때 시작한다 — 도착하면 바로 움직이고, 화면 밖에서 영상을 받지는 않는다.
  // 미리 만들기는 페이지 첫 로딩이 끝난 뒤에만(새로고침 직후 첫 화면과 회선을 다투지 않게). 화면 안이면 바로 만든다.
  const seen = useNearViewport(stageRef, '0px');
  const near = useNearViewport(stageRef, '100% 0px');
  const pageLoaded = usePageLoaded();
  const warm = seen || (near && pageLoaded);
  const seenRef = useRef(false);
  const feed = useHomeVideoFeed();
  const video = feed.live ?? feed.sermon;
  const isLive = !!feed.live;
  const parsed = video && !isLive ? parseSermonTitle(video.title) : null;

  // 라이브 플레이어 — 라이브 무대는 모든 크기에서 16:9 라 iframe 이 무대를 그대로 채운다(잘리지 않음).
  const playerRef = useRef<HTMLDivElement>(null);
  const ytRef = useRef<YTPlayer | null>(null);
  // 소리는 홈 전체에서 한 영상만 — 내가 소리 주인일 때만 소리가 난다(음소거 상태 = 주인 아님).
  const audio = useAudioFocus('live');
  const muted = !audio.active;
  useEffect(() => {
    if (!warm || !isLive || !video || !playerRef.current) return;
    // 모션 줄이기 — 자동재생을 끄고 플레이어의 네이티브 컨트롤로 사용자가 직접 재생한다
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const destroy = createPlayer(playerRef.current, video.id, {
      autoplay: false,
      controls: reduced,
      onReady: p => {
        ytRef.current = p;
        p.getIframe().title = video.title;
        // 이미 화면에 들어와 있으면 준비되는 즉시 재생(아직이면 아래 seen 효과가 건다). 무음으로 재생을 건 뒤에
        // 소리를 켠다 — 플레이어는 늘 음소거로 만들어지므로 소리를 켠 상태(준비 전 클릭·영상 교체 후 재생성)면 다시 켠다.
        if (!reduced && seenRef.current) p.playVideo();
        if (getAudioOwner() === 'live') p.unMute();
      },
    });
    return () => {
      ytRef.current = null;
      destroy();
    };
  }, [warm, isLive, video?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // 무대가 화면에 들어왔다 — 미리 만들어 둔 플레이어가 준비돼 있으면 지금 재생한다
  useEffect(() => {
    seenRef.current = seen;
    if (seen && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      ytRef.current?.playVideo();
    }
  }, [seen]);
  // 라이브가 내려가면(끝남) 소리 주인도 내려놓는다 — 라이브가 다시 떴을 때
  // 사용자가 누르지 않았는데 onReady 에서 소리가 켜지지 않게. 영상만 바뀌는 라이브→라이브는 그대로 둔다.
  const releaseAudio = audio.release; // 고정 참조(useCallback) — 렌더마다 다시 돌지 않게
  useEffect(() => {
    if (!isLive) releaseAudio();
  }, [isLive, releaseAudio]);
  // 다른 영상이 소리를 가져가면 플레이어를 음소거한다(외부 시스템 동기화).
  useEffect(() => {
    if (!audio.active) ytRef.current?.mute();
  }, [audio.active]);
  const toggleMute = () => {
    if (muted) {
      audio.claim();
      ytRef.current?.unMute();
    } else {
      audio.release();
      ytRef.current?.mute();
    }
  };

  if (feed.status !== 'loading' && !video) return null;

  // 카드 위 줄 — 라이브는 채널 이름, 설교는 날짜 · 설교자(라이브의 예배 이름은 알림 띠에 있다)
  const meta = !video
    ? ''
    : isLive
      ? LABELS.channel
      : `${formatKoDate(video.liveStart ?? video.publishedAt)} · ${LABELS.preacher}`;
  const title = parsed?.title ?? video?.title ?? '';
  const sub = parsed ? [parsed.series, parsed.scripture].filter(Boolean).join(' · ') : '';

  return (
    <Section>
      <h2 className="sr-only">{LABELS.liveSection}</h2>
      {isLive && video && <LiveAlert service={liveServiceName(video.title)} />}
      {/* 알림(띠 · 헤더 단추)으로 오면 헤더(폰 · 태블릿은 띠까지) 밑 16px 에 무대가 온다 — 보정은 전역 scroll-padding-top(1024px 미만
          라이브 중에는 data-live-bar 로 128px).
          앵커는 Reveal(나타날 때 16px 아래에서 올라온다) 바깥에 둔다 — 나타나기 전 · 뒤 멈추는 자리가 같게 */}
      <div id={LIVE_ANCHOR}>
        <Reveal>
          {/* 넓은 화면의 라이브는 영상 높이가 화면(헤더 · 틈 80px + 아래 32px 을 뺀 높이)을 넘지 않게 폭을 줄여 가운데 둔다 —
            노트북(1440×900 등)에서 영상 아래 자막 자리가 화면 밖으로 밀리지 않게 */}
          <div
            ref={stageRef}
            className={cn(
              'relative',
              isLive && 'lg:mx-auto lg:max-w-[min(100%,calc((100svh-112px)*16/9))]'
            )}
          >
            <div
              className={cn(
                'bg-b1-text relative aspect-video w-full overflow-hidden rounded-2xl lg:rounded-3xl',
                !isLive && 'lg:aspect-[21/9]'
              )}
            >
              {video && !isLive && (
                <YoutubeThumb
                  src={video.thumbnail}
                  alt=""
                  fill
                  // 폰은 640px 판(sd) — 배율 3 에서 1280px 판을 고르지 않게 폭을 작게 적는다(광고 릴 SCREEN_SIZES 와 같은 이유)
                  sizes="(max-width: 767px) 213px, (min-width: 1320px) 1320px, 88vw"
                  className="object-cover"
                />
              )}
              {isLive && (
                <div
                  ref={playerRef}
                  className="absolute inset-0 [&_iframe]:h-full [&_iframe]:w-full"
                />
              )}
              {feed.status === 'loading' && (
                <div
                  className="bg-b1-border/40 absolute inset-0 motion-safe:animate-pulse"
                  aria-hidden
                />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/45 via-transparent to-transparent" />
              {/* 최신 설교 썸네일을 누르면 그 설교를 볼 곳으로 — 예배 페이지 목록에 있으면 사이트의 설교 페이지(같은 창), 아직 없으면
                  유튜브(새 창). 아래 카드의 «유튜브에서 보기» 는 그대로 유튜브(2026-11-29 사용자 결정) */}
              {!isLive && video && feed.sermonLink && (
                <SermonStageLink link={feed.sermonLink} label={`${title} 설교 보기`} />
              )}
              {video && (
                // «LIVE» 만 — 예배 이름은 알림 띠 · 카드에 있다. 바탕은 어둡게(/60 — 흰 영상 위에서도 흰 글씨 대비 4.5:1 이상)
                <div className="text-caption pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-2 rounded-full bg-black/60 px-2.5 py-1 font-medium text-white backdrop-blur lg:top-6 lg:left-6 lg:px-3.5 lg:py-1.5">
                  {isLive && <span className="bg-b1-sunday h-2 w-2 rounded-full" aria-hidden />}
                  {isLive ? <span lang="en">{LABELS.onAir}</span> : LABELS.latestSermon}
                </div>
              )}
              {isLive && (
                // 오른쪽 위 — 아래는 예배 화면 자막 · (동작 줄이기면) 유튜브 조작 막대 자리라 가리지 않게.
                // 1024px 미만은 아이콘 단추 하나(44px), 넓은 화면은 글자 단추
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? LABELS.unmute : LABELS.mute}
                  className="text-caption absolute top-2.5 right-2.5 flex h-11 w-11 items-center justify-center gap-2 rounded-full border border-white/25 bg-black/60 font-medium text-white backdrop-blur-md transition-colors hover:bg-black/70 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none lg:top-6 lg:right-6 lg:w-auto lg:px-4"
                >
                  {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                  <span className="hidden lg:inline" aria-hidden>
                    {muted ? LABELS.unmute : LABELS.mute}
                  </span>
                </button>
              )}
            </div>

            {/* 제목 카드 — 채널 로고 · 메타 · 영상 제목 · 유튜브로. 라이브 중이거나 1024px 미만이면 영상 밑에 영상 폭으로,
              넓은 화면의 최신 설교는 21:9 띠에 겹친 레이어드 카드 */}
            {video && (
              <a
                href={watchHref(video.id)}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  'b1-card-hover border-b1-border bg-b1-surface relative z-10 mt-3 flex flex-col gap-4 rounded-2xl border p-4 no-underline sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:p-5',
                  isLive
                    ? 'lg:mt-4'
                    : 'shadow-[0_24px_60px_-20px_rgba(15,23,42,0.35)] lg:-mt-10 lg:mr-10 lg:ml-auto lg:max-w-[640px]' /* design-lint-ignore: 카드 부유 그림자 */
                )}
              >
                <div className="flex min-w-0 items-center gap-4">
                  <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full">
                    <Photo
                      src={channelLogo}
                      alt={LABELS.channel}
                      fill
                      sizes="48px"
                      className="object-cover"
                    />
                  </span>
                  <div className="min-w-0">
                    <div className="text-b1-sub text-caption">{meta}</div>
                    <div className="text-b1-text text-body line-clamp-2 font-bold tracking-[-0.01em] sm:line-clamp-1">
                      {title}
                    </div>
                    {sub && <div className="text-b1-sub text-caption truncate">{sub}</div>}
                  </div>
                </div>
                <span className="bg-b1-text text-caption inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full px-4 font-semibold text-white">
                  <YoutubeIcon size={16} />
                  {LABELS.watchOnYoutube}
                  <ArrowUpRight size={15} />
                </span>
              </a>
            )}
          </div>
        </Reveal>
      </div>
    </Section>
  );
};
