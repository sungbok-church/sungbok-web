'use client';

import { ArrowUpRight, ExternalLink, Volume2, VolumeX } from 'lucide-react';
import { HOME_PAGE_DEFAULTS, type HomeLpLabels } from '@/domains/home/api/homePage';
import { YoutubeIcon } from '@/shared/components/brand/YoutubeIcon';
import { Photo } from '@/shared/components/features/Photo';
import { YoutubeThumb } from '@/shared/components/features/YoutubeThumb';
import Link from 'next/link';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import allLiveLogo from '@/assets/icons/allLive-team-logo.png';
import { useAudioFocus } from '@/shared/lib/audioFocus';
import { useInViewport } from '@/shared/lib/hooks/useInViewport';
import { useNearViewport } from '@/shared/lib/hooks/useNearViewport';
import { usePageLoaded } from '@/shared/lib/hooks/usePageLoaded';
import { usePrefersReducedMotion } from '@/shared/lib/hooks/usePrefersReducedMotion';
import { pauseEmbed } from '@/shared/lib/youtubePlayer';

import { YOUTH_CHANNEL_HREF } from './data';
import { youthEmbed, youthPoster } from './youthEmbed';
import { useTurntable } from './useTurntable';
import { WaveRing } from './WaveRing';

type Disc = 'vinyl' | 'cd' | 'orb' | 'none';
type Wave = 'bars';
type Reflect = 'soft' | 'gloss';

/** 유튜브 주소인가(채널 칩 아이콘) */
const isYoutubeHref = (href: string) => {
  try {
    return /(^|\.)(youtube\.com|youtu\.be)$/.test(new URL(href).hostname);
  } catch {
    return false;
  }
};

interface Props {
  /** 청년 예배 영상 id — 관리자 «홈» 화면에서 고른다(home_page.youth_video_id, 2026-12-07) */
  videoId: string;
  /** 영상 위 글자 · 채널 칩 — 주지 않으면 지금 문구(청년 예배) */
  labels?: HomeLpLabels;
  /** 모이는 때 · 곳(«매주 토요일 오후 7시 · 비전홀») — 제목 아래 한 줄, 없으면 그리지 않는다 */
  when?: string | null;
  endW: number;
  endH: number;
  endRadiusPx: number;
  darkHex?: string;
  shiftLeftVmin?: number;
  tilt?: boolean;
  disc?: Disc;
  wave?: Wave;
  reflect?: Reflect;
}

const GROW_END = 0.2;
const SPIN_START = 0.03;
const TRIGGER = 0.55;
const COVER_D = 360;
// 디스크 묶음(원판 · 반사)을 그리는 기준 지름(vmin) — 이 크기로 한 번 그리고 transform: scale 로만 키운다(스크롤마다 크기를
// 바꿔 홈 무늬 · 반사를 다시 그리지 않게). 장식이 보이는 동안의 주 크기(트리거 때 66)라 그 전까지는 줄이기만 해 또렷하다.
// 대가: 트리거 전에는 px 로 적은 홈 간격 · 라벨 링도 디스크와 함께 줄어 예전보다 조금 촘촘하다(어두운 저대비 무늬라 거의
// 안 보인다 — 트리거 때는 같다). 그림자는 모양이 달라 보여 묶음 밖에 따로 둔다.
const DISC_BASE = 66;
// 임베드 주소(youthEmbed): 한 화면 앞에서는 멈춘 채(cued) 붙이고 섹션이 화면에 들어오면 playVideo 명령으로 재생한다(화면 밖
// 영상 스트림 없음). 준비 신호가 끝내 없으면(gaveUp) 화면에 보일 때 자동재생 주소(auto)로 다시 붙인다(예전 동작). 동작 줄이기면
// 유튜브 기본 화면(manual — 썸네일 · 재생 단추 · 조작 막대)을 그대로 보여 누르면 재생한다(DESIGN.md §3 — 예전에는 임베드 없이
// 대체 사진만 보여 영상이 무엇인지 알 수 없었다, 2026-11-29 사용자).
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const cl = (x: number) => Math.min(1, Math.max(0, x));

const GROOVE_BG = [
  'repeating-radial-gradient(circle at center, rgba(255,255,255,0.025) 0 0.5px, transparent 0.5px 2px)', // 미세 광 그루브
  'repeating-radial-gradient(circle at center, #050507 0 1px, #131319 1px 2.8px)', // 메인 그루브
  'repeating-radial-gradient(circle at center, transparent 0 13px, rgba(0,0,0,0.5) 13.5px 14.5px, transparent 15px 28px)', // 트랙 구분 밴드
  'radial-gradient(circle at center, #17171d 0 21%, #0c0c10 30%, #050506 100%)', // 깊이
].join(', ');

const reflFixed = (gloss: boolean) => {
  const g = gloss ? 1.6 : 1;
  return [
    `radial-gradient(circle at 30% 22%, rgba(255,255,255,${0.1 * g}), transparent 44%)`, // 상단 광원
    `radial-gradient(circle, transparent 87%, rgba(255,255,255,${0.08 * g}) 93.5%, transparent 97%)`, // 밝은 림
    `radial-gradient(circle, transparent 79%, rgba(0,0,0,0.5) 87%, transparent 92%)`, // 안쪽 베벨 섀도우
    `radial-gradient(circle, transparent 52%, rgba(0,0,0,0.42) 100%)`, // 깊이 비네트
  ].join(', ');
};

/** 회전 반사 — 마주보는 두 소프트 아크(클래식 바이닐 셔머) */
const wedgeBg = (b: number) =>
  `conic-gradient(from 0deg, transparent 0deg, rgba(255,255,255,${0.05 * b}) 58deg, rgba(255,255,255,${0.1 * b}) 90deg, rgba(255,255,255,${0.05 * b}) 122deg, transparent 168deg, transparent 238deg, rgba(255,255,255,${0.04 * b}) 268deg, rgba(255,255,255,${0.08 * b}) 290deg, rgba(255,255,255,${0.04 * b}) 312deg, transparent 348deg)`;

/** 회전 반사의 가장 센 세기(reflBoost 최대) — 배경은 이 세기로 한 번 그리고, 실제 세기는 투명도로 준다 */
const REFL_MAX = 1.8;
const WEDGE_BG = wedgeBg(REFL_MAX);

/** 스크롤 단계별 목표 회전 속도(deg/s) — 회전감 강하게: 시작도 빠르게, 최고조는 격렬하게 */
const targetVelOf = (q: number) => (q < SPIN_START ? 0 : q < 0.24 ? 280 : q < 0.4 ? 560 : 880);

/**
 * 턴테이블 스크롤 스테이지. 회전=rAF(스핀업 관성+미세 drift+고속 그루브 모션블러), 회전 소프트 반사 웨지,
 * 불균일 그루브·다크 라벨·깊은 섀도우. 파동=WaveRing(영상 가장자리에서 링을 이루는 오디오 파동).
 * 임계서 검은 원이 화면을 덮는 애플식 반전.
 */
export const TurntableStage = ({
  videoId,
  endW,
  endH,
  endRadiusPx,
  darkHex = '#0b0b0d',
  shiftLeftVmin = 0,
  tilt = false,
  disc = 'vinyl',
  wave = 'bars',
  reflect = 'soft',
  labels = HOME_PAGE_DEFAULTS.youth.labels,
  when = HOME_PAGE_DEFAULTS.youth.when,
}: Props) => {
  const { ref, q: scrollQ } = useTurntable();
  const embedSrc = useMemo(() => youthEmbed(videoId), [videoId]);
  // 유튜브 임베드(플레이어 코드 약 1MB·요청 수십 개)는 첫 로딩에서 빼고, 섹션 한 화면 앞에서 멈춘 채 붙인다 — 도착하면
  // 준비된 플레이어에 재생만 건다(화면에 들어올 때 붙이면 플레이어 준비를 사용자가 기다렸다).
  // 미리 붙이기는 페이지 첫 로딩이 끝난 뒤에만(새로고침 직후 첫 화면과 회선을 다투지 않게). 화면 안이면 바로 붙인다.
  // 넓은 화면 전용 — 폰은 섹션째 숨겨 붙지 않는다. 그 전에는 포스터가 보인다.
  // 회전 rAF·파동 · 영상 재생은 섹션이 화면에 보이는 동안만 돈다 — 화면 밖에서 메인 스레드를 쓰지 않게.
  const seen = useNearViewport(ref, '0px');
  // 지금 화면에 보이는지 — 회전 · 파동 · 영상 재생은 보이는 동안만(지나간 뒤에도 돌며 페이지 전체를 느리게 하던 것, 2026-11-29)
  const visible = useInViewport(ref);
  const nearAhead = useNearViewport(ref, '100% 0px');
  const pageLoaded = usePageLoaded();
  const near = seen || (nearAhead && pageLoaded);
  // 동작 줄이기면 자동재생하지 않는다(DESIGN.md §3) — 대신 유튜브 기본 화면을 붙여 사용자가 눌러 재생한다(youthEmbed → manual,
  // LiveStage · 광고 릴과 같은 방식). 포스터 · 준비 신호 · 소리 단추는 자동재생 때만 쓴다.
  const reduced = usePrefersReducedMotion();
  const playing = near && !reduced;
  const manual = near && reduced;
  // 동작 줄이기면 스크롤에 따라 바뀌지 않고 처음부터 마지막 모습(펼쳐진 영상 카드)으로 둔다 — 스크롤 스크럽 금지(DESIGN.md §3),
  // 누를 수 있는 유튜브 화면이 작은 원 안에 줄어 · 잘려 보이지 않게. 섹션도 한 화면 높이로 줄인다.
  const q = reduced ? 1 : scrollQ;
  const hasReflect = disc === 'vinyl' || disc === 'cd';
  // 멈춘 플레이어 화면과 재생 시작 직후 잠깐 노출되는 YouTube 재생 컨트롤을 가리는 포스터.
  // 임베드는 한 화면 앞에서 멈춘 채 붙고, 섹션이 화면에 들어오면 playVideo 명령으로 재생 → 컨트롤이 사라질 즈음 페이드아웃.
  const [posterFaded, setPosterFaded] = useState(false);
  // 유튜브 플레이어가 명령(mute/unMute)을 받을 준비가 됐는지 — iframe 이 보내는 onReady 메시지로 안다.
  const [playerReady, setPlayerReady] = useState(false);
  // 8초 안에 준비 신호가 없으면(느린 망·확장 프로그램 등) 기다리지 않고 예전처럼 그대로 띄운다 — 포스터 걷고 버튼도 켠다.
  const [gaveUp, setGaveUp] = useState(false);
  const embedUsable = playerReady || gaveUp;
  // 재생이 멈추면(페이지를 연 채 동작 줄이기 전환) 포스터·준비 상태를 처음으로 — 다음에 붙는 iframe 은 새 플레이어다.
  const [wasPlaying, setWasPlaying] = useState(playing);
  // 준비 신호를 포기했으면(gaveUp) 화면에 보일 때 자동재생 주소로 다시 붙인다 — 한 번 바꾸면 그대로 둔다(화면을 드나들 때마다
  // 주소가 바뀌어 플레이어를 다시 받지 않게). 화면 밖에서 바꾸면 보이지 않는 곳에서 자동재생되므로 보일 때만 바꾼다.
  const [autoSrc, setAutoSrc] = useState(false);
  if (!autoSrc && playing && gaveUp && visible) setAutoSrc(true);
  if (playing !== wasPlaying) {
    setWasPlaying(playing);
    if (!playing) {
      setPosterFaded(false);
      setPlayerReady(false);
      setGaveUp(false);
      setAutoSrc(false);
    }
  }

  // 무음 자동재생이 기본 — 버튼(=사용자 제스처)으로만 소리 토글. enablejsapi 임베드에
  // postMessage 명령을 보내 mute/unMute. (클릭 시점이라 unMute 가 정책상 허용됨)
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const manualRef = useRef<HTMLIFrameElement>(null);
  // 채널 칩: 호버 또는 자동 펄스로 펼침 (호버 우선)
  const [hovered, setHovered] = useState(false);
  const [autoExpanded, setAutoExpanded] = useState(false);
  // 동작 줄이기면 저절로 펼친 상태를 쓰지 않는다(켜는 사이 펼쳐져 있었어도 접힌다) — 호버 · 포커스로만
  const expanded = hovered || (autoExpanded && !reduced);
  // 홈 단일 소리 규칙: 소리를 켜면 주인을 가져오고(claim), 다른 영상이 켜져 주인을 뺏기면 스스로 음소거.
  const audio = useAudioFocus('lp');
  const muted = !audio.active; // 음소거 상태 = 소리 주인 아님
  const sendMute = (func: 'mute' | 'unMute') =>
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func, args: [] }),
      'https://www.youtube.com'
    );
  const toggleMute = () => {
    if (muted) {
      audio.claim();
      sendMute('unMute');
    } else {
      audio.release();
      sendMute('mute');
    }
  };
  // 다른 영상이 소리를 가져가면 임베드를 음소거한다(외부 시스템 동기화).
  useEffect(() => {
    if (!audio.active) sendMute('mute');
  }, [audio.active]);
  // 임베드가 빠지면 소리 주인 자리도 내놓는다 — 새 iframe 은 음소거로 시작하므로 «켜짐» 표시가 남지 않게.
  const releaseAudio = audio.release;
  useEffect(() => {
    if (!playing) releaseAudio();
  }, [playing, releaseAudio]);
  // 플레이어 준비 신호 — 공식 IFrame API 와 같은 규약: 응답이 올 때까지 250ms 마다 'listening' 을 보내고,
  // 처음 붙으면 onReady·initialDelivery, 이미 초기화된 뒤 다시 물으면 alreadyInitialized 가 온다. 셋 다 «준비됨».
  // 리스너를 먼저 걸고 보내므로 응답을 놓치지 않는다. 버튼은 준비 전 disabled 라 그 사이 소리 명령은 없다.
  // 끝내 답이 없으면 8초에 묻기를 멈추고 대체 표시로 넘어간다(gaveUp).
  useEffect(() => {
    if (!playing || embedUsable) return;
    const READY = new Set(['onReady', 'initialDelivery', 'alreadyInitialized']);
    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow || typeof e.data !== 'string') return;
      try {
        if (READY.has(JSON.parse(e.data)?.event)) setPlayerReady(true);
      } catch {
        // 유튜브가 아닌 문자열 메시지
      }
    };
    window.addEventListener('message', onMessage);
    const listen = () =>
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'listening', id: 'lp', channel: 'widget' }),
        'https://www.youtube.com'
      );
    listen();
    const retry = setInterval(listen, 250);
    const giveUp = setTimeout(() => setGaveUp(true), 8000);
    return () => {
      window.removeEventListener('message', onMessage);
      clearInterval(retry);
      clearTimeout(giveUp);
    };
  }, [playing, embedUsable]);

  let blackD: number;
  if (q < GROW_END) blackD = lerp(28, 56, q / GROW_END);
  else if (q < TRIGGER) blackD = lerp(56, 66, (q - GROW_END) / (TRIGGER - GROW_END));
  else blackD = lerp(66, COVER_D, (q - TRIGGER) / (1 - TRIGGER));

  const expand = cl((q - TRIGGER) / (1 - TRIGGER));
  const decoOp = 1 - cl((q - TRIGGER) / 0.16);
  const tiltDeg = tilt ? (1 - cl(q / 0.25)) * 20 : 0;

  const vBase = q < TRIGGER ? 0.32 * blackD : 0.32 * 66;
  const vw = lerp(vBase, endW, expand);
  const vh = lerp(vBase, endH, expand);
  const tx = -shiftLeftVmin * expand;
  // YouTube iframe 은 object-cover 가 없으므로, 원형(≈1:1)→카드(16:9) 모양을 덮는 16:9 크기를 계산한다.
  // iframe 은 마지막 카드를 덮는 크기(mediaW×mediaH)로 고정해 두고 scale 로 줄여 지금 모양을 덮게 한다(크기를 바꾸지 않는다).
  const AR = 16 / 9;
  const coverW = vw / vh >= AR ? vw : vh * AR;
  const mediaW = endW / endH >= AR ? endW : endH * AR;
  const mediaH = mediaW / AR;
  const mediaScale = coverW / mediaW;
  // 보이는 모양 — 마지막 카드 크기 상자에서 안쪽을 남기고 잘라 낸다. 모서리는 예전 border-radius(max(px, %))와 같은 타원 반지름
  const insetX = (endW - vw) / 2;
  const insetY = (endH - vh) / 2;
  const radX = (1 - expand) * 0.5 * vw;
  const radY = (1 - expand) * 0.5 * vh;
  const labelOp = cl((expand - 0.3) / 0.6);
  // 확장 마지막 구간(expand 0.7→1)에서 페이드·상승하며 등장하는 레이어드 카드
  const layeredOp = cl((expand - 0.7) / 0.3);
  const reflBoost = 1 + cl((q - TRIGGER) / 0.12) * 0.8;

  const discRef = useRef<HTMLDivElement>(null);
  const groovesRef = useRef<HTMLDivElement>(null);
  const wedgeRef = useRef<HTMLDivElement>(null);
  const angleRef = useRef(0);
  const reflAngleRef = useRef(0);
  const curVelRef = useRef(0);
  const targetVelRef = useRef(0);
  const tiltRef = useRef(0);
  const qRef = useRef(0);
  const hoveredEverRef = useRef(false);
  const boxRef = useRef({ hw: 0, hh: 0, cr: 0 });
  // rAF 루프(회전·파동)가 읽을 최신 스크롤 값 — 렌더 중이 아니라 커밋 직후(페인트 전)에 넘긴다.
  useLayoutEffect(() => {
    targetVelRef.current = targetVelOf(q);
    tiltRef.current = tiltDeg;
    qRef.current = q;
    const vminPx = Math.min(window.innerWidth, window.innerHeight) / 100;
    const gapPx = 1.4 * vminPx;
    boxRef.current = {
      hw: (vw / 2) * vminPx + gapPx,
      hh: (vh / 2) * vminPx + gapPx,
      cr: Math.max(endRadiusPx, (1 - expand) * 0.5 * Math.min(vw, vh) * vminPx) + gapPx,
    };
  });

  useEffect(() => {
    // 모션 줄이기면 연속 회전을 돌리지 않는다(정지 디스크) — DESIGN.md §3 reduced-motion 가드.
    if (!visible || reduced) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      // 스핀업/다운 관성(이징)
      curVelRef.current +=
        (targetVelRef.current - curVelRef.current) * (1 - Math.pow(0.5, dt * 3.2));
      const v = curVelRef.current;
      const drift = 1 + 0.004 * Math.sin(now * 0.0006);
      angleRef.current = (angleRef.current + v * drift * dt) % 360;
      reflAngleRef.current = (reflAngleRef.current + (14 + v * 0.3) * dt) % 360;
      if (discRef.current)
        discRef.current.style.transform = `rotateX(${tiltRef.current}deg) rotate(${angleRef.current}deg)`;
      if (wedgeRef.current) wedgeRef.current.style.transform = `rotate(${reflAngleRef.current}deg)`;
      // 고속 시 그루브 모션블러(물리감) — 0.5px 단위로만 바꾼다. 값이 바뀔 때마다 홈 무늬 전체를 다시 그리므로, 속도가
      // 목표에 다가가는 몇 초 동안 매 프레임 소수 값이 달라져 매 프레임 다시 그리던 것을 막는다.
      if (groovesRef.current) {
        // 지금 붙어 있는 노드의 값과 비교한다 — 홈 무늬는 펼쳐지는 동안 빠졌다 다시 붙으므로(decoOp) 기억해 둔 값과 비교하면
        // 새로 붙은 노드에 흐림을 쓰지 못한다. style 을 읽는 것은 레이아웃을 일으키지 않는다.
        const sb = Math.round(Math.min(3.6, Math.max(0, (v - 180) / 240) * 3.6) * 2) / 2;
        const want = sb > 0 ? `blur(${sb}px)` : '';
        if (groovesRef.current.style.filter !== want) groovesRef.current.style.filter = want;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [visible, reduced]);

  // 섹션이 화면에 들어왔고 플레이어가 준비됐으면 재생을 건다. 포스터는 재생을 건 뒤 재생 컨트롤이 사라질 즈음 걷는다 —
  // 멈춘 플레이어의 재생 버튼 화면·느린 망의 로딩 화면이 드러나지 않게. 준비 신호를 포기했으면(이미 8초 지남) 바로 걷는다.
  useEffect(() => {
    // 화면에 보일 때만 — 벗어나면 정리 함수가 재시도 · 포스터 타이머를 함께 지운다(화면 밖에서 준비돼도 포스터를 먼저 걷어
    // 멈춘 유튜브 화면이 드러나지 않게). 다시 들어오면 그때부터 재생을 걸고 포스터를 걷는다.
    if (!embedUsable || !seen || !visible) return;
    // 준비 신호(initialDelivery 등)가 명령을 받을 수 있게 되기 직전에 올 수도 있어 몇 번 더 보낸다 — 재생 중엔 아무 일 없음
    const play = () =>
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
        'https://www.youtube.com'
      );
    const retries = playerReady ? [0, 500, 1500].map(ms => setTimeout(play, ms)) : [];
    const t = setTimeout(() => setPosterFaded(true), playerReady ? 2500 : 0);
    return () => {
      retries.forEach(clearTimeout);
      clearTimeout(t);
    };
  }, [embedUsable, playerReady, seen, visible]);

  // 다른 화면으로 가면(Next 가 홈을 숨겨 둔다) 두 영상을 멈춘다 — 숨긴 iframe 이 계속 재생해 다른 페이지에서 청년 예배 소리가
  // 났다(2026-12-12). 돌아오면 아래 효과가 화면 안일 때 자동 영상을 다시 재생한다(소리는 음소거로 — 소리 주인을 내놓았다)
  useLayoutEffect(() => {
    const frame = iframeRef.current;
    return () => pauseEmbed(frame);
  }, [playing]);
  useLayoutEffect(() => {
    const frame = manualRef.current;
    return () => pauseEmbed(frame);
  }, [manual]);

  // 화면을 벗어나면 영상을 멈추고, 다시 들어오면 이어 재생한다(화면 밖에서 영상 디코드 · 합성이 계속 돌지 않게).
  useEffect(() => {
    if (!playing || !embedUsable || !seen) return;
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func: visible ? 'playVideo' : 'pauseVideo', args: [] }),
      'https://www.youtube.com'
    );
  }, [visible, playing, embedUsable, seen]);

  // 채널 칩 1회 자동 열림 — 칩 첫 등장 후 3초간 호버가 없으면 열고, 열린 뒤 4초 후 닫음(반복 없음).
  // 3초 내 호버한 적 있으면 자동열림 취소 → 호버/타이머 액션 충돌 방지.
  // 칩이 처음 보이는 순간을 렌더 값으로 받는다 — 0.2초마다 묻는 반복은 섹션에 오지 않으면 끝없이 돌았다(2026-12-08 점검).
  // 한 번 시작한 열기 · 닫기는 칩이 다시 가려져도 이어 간다(전과 같다) — 타이머는 떠날 때(언마운트 · 동작 줄이기로 바뀜)만 지운다
  const chipOn = layeredOp > 0.9;
  const autoTimers = useRef<{
    started: boolean;
    open?: ReturnType<typeof setTimeout>;
    close?: ReturnType<typeof setTimeout>;
  }>({
    started: false,
  });
  useEffect(() => {
    // 동작 줄이기면 저절로 펼치지 않는다(폭이 바뀌는 움직임) — 호버로만
    if (reduced || !chipOn || autoTimers.current.started) return;
    const timers = autoTimers.current;
    timers.started = true;
    timers.open = setTimeout(() => {
      if (hoveredEverRef.current) return;
      setAutoExpanded(true);
      timers.close = setTimeout(() => setAutoExpanded(false), 4000);
    }, 3000);
  }, [chipOn, reduced]);
  useEffect(() => {
    const timers = autoTimers.current;
    return () => {
      if (timers.open) clearTimeout(timers.open);
      if (timers.close) clearTimeout(timers.close);
      timers.started = false;
    };
  }, [reduced]);

  return (
    // 높이는 CSS 로 — 동작 줄이기면 서버 HTML 부터 한 화면 높이(JS 로 정하면 붙은 뒤 줄어 아래 내용이 튄다)
    <section ref={ref} className="relative h-[320vh] w-full motion-reduce:h-screen">
      <div
        className="sticky top-0 flex h-screen w-full items-center justify-center overflow-hidden"
        style={{ perspective: tilt ? '1400px' : undefined }}
      >
        {/* 디스크 그림자 — 묶음 밖에 지금 크기 그대로 둔다(묶음과 함께 scale 하면 그림자 번짐도 커지고 작아져 모양이 달라진다).
            그림자만 있는 회전하지 않는 원이라 다시 그려도 가볍다 */}
        {expand < 0.5 && (
          <div
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-1/2 rounded-full"
            style={{
              width: `${blackD}vmin`,
              height: `${blackD}vmin`,
              transform: 'translate(-50%,-50%)',
              boxShadow:
                '0 0 80px -4px rgba(0,0,0,0.55)' /* design-lint-ignore: 디스크 그림자(기존 값, 묶음 밖으로 옮김) */,
            }}
          />
        )}
        {/* 디스크 묶음 — 원판 · 회전 반사 · 고정 반사를 기준 지름(DISC_BASE)으로 한 번 그리고 transform: scale 로만 키운다 */}
        <div
          // 펼쳐지기 시작하면(expand > 0) will-change 를 뗀다 — 크롬은 will-change 레이어를 키울 때 다시 그리지 않아 원판 가장자리가
          // 번질 수 있다. 원판 본체도 같은 조건으로 뗀다(will-change 는 레이어마다 따로라). 홈 무늬는 방사형이라 회전해도 모양이
          // 같고, 펼쳐지는 동안 다시 그리는 비용은 크지 않다(장식은 expand ≈ 0.36 까지 남았다가 걷힌다).
          className={`absolute top-1/2 left-1/2 shrink-0 ${expand > 0 ? '' : 'will-change-transform'}`}
          style={{
            width: `${DISC_BASE}vmin`,
            height: `${DISC_BASE}vmin`,
            transform: `translate(-50%,-50%) scale3d(${(blackD / DISC_BASE).toFixed(4)}, ${(blackD / DISC_BASE).toFixed(4)}, 1)`,
            transformStyle: tilt ? 'preserve-3d' : undefined,
          }}
        >
          {/* 디스크 바디 */}
          <div
            ref={discRef}
            className={`absolute inset-0 rounded-full ${expand > 0 ? '' : 'will-change-transform'}`}
            style={{
              backgroundColor: darkHex,
            }}
          >
            {decoOp > 0.02 && disc === 'vinyl' && (
              <>
                <div
                  ref={groovesRef}
                  className="absolute inset-0 rounded-full"
                  style={{ opacity: decoOp, background: GROOVE_BG }}
                />
                {/* 다크 라벨(파란 UI 원 ❌) — 미세 동심 링 */}
                <div
                  className="absolute top-1/2 left-1/2 aspect-square w-[40%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full"
                  style={{
                    opacity: decoOp,
                    background: 'radial-gradient(circle at 38% 34%, #20202a, #101016 72%)',
                  }}
                >
                  <div
                    className="absolute inset-0 rounded-full"
                    style={{
                      background:
                        'conic-gradient(from 0deg, rgba(255,255,255,0.05) 0 9%, transparent 9%)' /* design-lint-ignore: 라벨 광택(기존 값, 들여쓰기만) */,
                    }}
                  />
                  <div className="absolute inset-[16%] rounded-full border border-white/10" />
                  <div className="absolute inset-[42%] rounded-full border border-white/12" />
                </div>
              </>
            )}
            {decoOp > 0.02 && disc === 'cd' && (
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  opacity: decoOp,
                  background:
                    'conic-gradient(from 0deg, #ff5fa2, #5fb0ff, #5fffc2, #ffe65f, #ff8a5f, #ff5fa2)',
                }}
              />
            )}
            {decoOp > 0.02 && disc === 'orb' && (
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  opacity: decoOp,
                  background:
                    'radial-gradient(circle at 38% 30%, #8fb6ff, #2a4fae 50%, #0a1733 100%)',
                }}
              />
            )}
          </div>

          {/* 회전 소프트 반사 웨지 — 흰빛이라 screen 블렌드는 보통 겹침과 같아 뺐고, 부드러운 원뿔 그라데이션이라 blur 도 뺐다.
              세기 변화(reflBoost)는 배경을 다시 그리지 않게 가장 센 배경(1.8)에 투명도로 준다 */}
          {decoOp > 0.02 && hasReflect && (
            <div
              ref={wedgeRef}
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-full will-change-transform"
              style={{
                opacity: (decoOp * reflBoost) / REFL_MAX,
                background: WEDGE_BG,
              }}
              aria-hidden
            />
          )}

          {/* 고정 반사 + 림 + 비네트 */}
          {decoOp > 0.02 && hasReflect && (
            <div
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{ opacity: decoOp, background: reflFixed(reflect === 'gloss') }}
              aria-hidden
            />
          )}
        </div>

        {/* 재생 파동 — 영상 모양(원→카드) 추종 */}
        {!reduced && <WaveRing qRef={qRef} boxRef={boxRef} mode={wave} running={visible} />}

        {/* 중앙 영상 — 원형 → 카드. 상자 · 영상 크기는 마지막 카드 크기로 고정하고, 보이는 모양은 clip-path(가장자리 잘라내기)로,
            영상이 모양을 덮는 크기는 transform: scale 로 낸다 — 예전처럼 스크롤마다 상자 · 유튜브 iframe 의 크기를 바꾸면 유튜브
            플레이어가 매 프레임 크기를 다시 맞추고 그림자 · 둥근 모서리를 다시 그려 무거웠다(2026-11-29). 보이는 모양은 같다. */}
        {expand > 0.05 && (
          // 카드 그림자 — clip-path 가 상자 밖 그림자를 잘라 내므로 따로 둔다(단색 상자라 가볍다)
          <div
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-1/2 z-10"
            style={{
              width: `${vw}vmin`,
              height: `${vh}vmin`,
              transform: `translate(calc(-50% + ${tx}vmin), -50%)`,
              borderRadius: `max(${endRadiusPx}px, ${(1 - expand) * 50}%)`,
              boxShadow:
                '0 40px 100px -30px rgba(0,0,0,0.75)' /* design-lint-ignore: 카드 그림자(기존 값, 따로 떼어 옮김) */,
            }}
          />
        )}
        <div
          className="absolute top-1/2 left-1/2 z-20 bg-black will-change-transform"
          style={{
            width: `${endW}vmin`,
            height: `${endH}vmin`,
            transform: `translate(calc(-50% + ${tx}vmin), -50%)`,
            clipPath: `inset(${insetY.toFixed(3)}vmin ${insetX.toFixed(3)}vmin round max(${endRadiusPx}px, ${radX.toFixed(3)}vmin) / max(${endRadiusPx}px, ${radY.toFixed(3)}vmin))`,
          }}
        >
          <div
            className="absolute top-1/2 left-1/2 will-change-transform"
            style={{
              width: `${mediaW}vmin`,
              height: `${mediaH}vmin`,
              transform: `translate(-50%,-50%) scale(${mediaScale.toFixed(4)})`,
            }}
          >
            {manual && (
              <iframe
                ref={manualRef}
                src={`${embedSrc.manual}&enablejsapi=1`}
                title={`${labels.title || 'LP'} 영상 (YouTube)`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 h-full w-full border-0"
              />
            )}
            {playing && (
              <iframe
                ref={iframeRef}
                src={`${autoSrc ? embedSrc.auto : embedSrc.cued}&enablejsapi=1`}
                title={labels.title || 'LP 영상'}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                className="pointer-events-none absolute inset-0 h-full w-full border-0"
                tabIndex={-1}
                aria-hidden
              />
            )}
            {/* 멈춘 화면·재생 시작 직후 컨트롤 노출 구간을 가리는 포스터 — 재생을 건 뒤 페이드아웃. 동작 줄이기면 쓰지 않으므로(유튜브
                기본 화면이 썸네일을 보인다) 그리지도 받지도 않는다 */}
            {/* next/image 지연 로딩 — 첫 로딩에서 빠지고, 브라우저가 화면 근처에서 폭에 맞는 크기로 먼저 받아 임베드보다 앞선다 */}
            {!reduced && (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none"
                style={{ opacity: playing && posterFaded ? 0 : 1 }}
              >
                <YoutubeThumb
                  src={youthPoster(videoId)}
                  alt=""
                  fill
                  sizes="80vmin"
                  className="object-cover"
                />
              </div>
            )}
          </div>
          {/* 동작 줄이기(유튜브 기본 화면)면 유튜브가 제목 · 조작 막대를 그리므로 겹쳐 가리지 않게 뺀다.
              자리는 보이는 모양(잘라낸 안쪽)의 왼쪽 아래 */}
          <div
            className="pointer-events-none absolute text-white"
            style={{
              left: `calc(${insetX.toFixed(3)}vmin + 1.25rem)`,
              right: `calc(${insetX.toFixed(3)}vmin + 1.25rem)`,
              bottom: `calc(${insetY.toFixed(3)}vmin + 1.25rem)`,
              opacity: manual ? 0 : labelOp,
              // 관리자가 고르는 영상 · 글자라 장면마다 밝기가 다르다 — 흰 글자가 어느 영상 위에서도 읽히게 그림자
              textShadow:
                '0 1px 2px rgb(0 0 0 / 0.55), 0 2px 16px rgb(0 0 0 / 0.45)' /* design-lint-ignore: LP 글자 그림자(영상 위 대비) */,
            }}
          >
            {labels.eyebrow && (
              <div className="b1-mono text-caption tracking-[0.16em] opacity-85">
                {labels.eyebrow}
              </div>
            )}
            {labels.title && (
              <div className="mt-1 text-[22px] font-bold text-balance md:text-[30px]">
                {labels.title}
              </div>
            )}
            {when && <div className="text-caption mt-1 opacity-85">{when}</div>}
          </div>
        </div>

        {/* 동작 줄이기(유튜브 기본 화면)면 영상 위 글자를 숨기므로 모이는 때 · 곳은 카드 아래 바깥 왼쪽에 한 줄로 */}
        {manual && when && (
          <div
            className="pointer-events-none absolute top-1/2 left-1/2 z-30"
            style={{
              width: `${vw}vmin`,
              height: `${vh}vmin`,
              transform: `translate(calc(-50% + ${tx}vmin), -50%)`,
              opacity: layeredOp,
            }}
          >
            <p className="text-caption absolute top-full left-0 mt-4 text-white/80">{when}</p>
          </div>
        )}

        {/* 청년부 유튜브 채널 — 카드 우측하단 모서리에 흰 원형 배지(검은 로고)로 고정.
            호버/자동열림 시 로고는 모서리에 둔 채 라벨이 왼쪽으로 펼쳐져 채널 링크로 이동 */}
        {labels.channel && (
          <div
            className="pointer-events-none absolute top-1/2 left-1/2 z-30"
            style={{
              width: `${vw}vmin`,
              height: `${vh}vmin`,
              transform: `translate(calc(-50% + ${tx}vmin), -50%)`,
              opacity: layeredOp,
            }}
            aria-hidden={layeredOp < 0.5}
          >
            <Link
              href={labels.channel.href}
              target="_blank"
              rel="noopener noreferrer"
              onMouseEnter={() => {
                setHovered(true);
                hoveredEverRef.current = true;
              }}
              onMouseLeave={() => setHovered(false)}
              onFocus={() => setHovered(true)}
              onBlur={() => setHovered(false)}
              // 칩이 보이지 않을 때(aria-hidden)는 Tab 으로도 들어가지 않게
              tabIndex={layeredOp < 0.5 ? -1 : undefined}
              aria-label={labels.channel.label}
              // 동작 줄이기(유튜브 기본 화면)면 카드 아래 바깥에 — 카드 안 오른쪽 아래는 유튜브 조작 막대(전체화면 · 설정) 자리
              className={`absolute flex items-center rounded-full bg-white p-1.5 text-slate-900 no-underline shadow-[0_12px_34px_-12px_rgba(0,0,0,0.65)] ${manual ? 'top-full right-0 mt-3' : 'right-2 -bottom-2'}`} /* design-lint-ignore: 채널 칩 그림자(기존 값, 자리만 나눔) */
              style={{
                transform: `translateY(${(1 - layeredOp) * 14}px)`,
                pointerEvents: layeredOp > 0.5 ? 'auto' : 'none',
              }}
            >
              <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white">
                {/* 올리브워십 채널이면 그 로고, 다른 유튜브 채널이면 유튜브 표시, 유튜브가 아니면 바깥 링크 표시 */}
                {labels.channel.href === YOUTH_CHANNEL_HREF ? (
                  <Photo
                    src={allLiveLogo}
                    alt="AllLive 올리브워십"
                    fill
                    sizes="44px"
                    className="object-contain"
                  />
                ) : isYoutubeHref(labels.channel.href) ? (
                  <YoutubeIcon size={22} />
                ) : (
                  <ExternalLink size={20} aria-hidden />
                )}
              </span>
              <span
                className="text-caption flex items-center gap-1.5 overflow-hidden font-semibold tracking-[-0.01em] whitespace-nowrap transition-all duration-500 ease-out motion-reduce:transition-none"
                style={{
                  maxWidth: expanded ? '13rem' : 0,
                  opacity: expanded ? 1 : 0,
                  marginLeft: expanded ? '0.6rem' : 0,
                  marginRight: expanded ? '0.4rem' : 0,
                }}
              >
                {/* 관리자가 적는 글(40자까지) — 칩 폭(13rem)을 넘으면 말줄임(화살표는 늘 보인다) */}
                <span className="min-w-0 truncate" title={labels.channel.label}>
                  {labels.channel.label}
                </span>
                <ArrowUpRight size={15} className="shrink-0" />
              </span>
            </Link>
          </div>
        )}

        <div
          className="b1-mono text-b1-muted text-eyebrow absolute bottom-6 left-1/2 z-20 -translate-x-1/2 tracking-[0.16em]"
          style={{ opacity: 1 - cl(q / 0.12) }}
        >
          SCROLL
        </div>

        {/* 음소거 토글 — 클릭(제스처)으로만 소리 on/off. 위치/디자인 임시(우하단).
            영상이 붙어 있을 때만 두고, 플레이어가 준비된 뒤(onReady, 또는 8초 대기 포기 뒤)부터 누를 수 있다 —
            준비 전 명령은 유튜브가 버려 «켜짐» 표시만 남는다. */}
        {playing && (
          <button
            type="button"
            onClick={toggleMute}
            disabled={!embedUsable}
            aria-label={muted ? '소리 켜기' : '소리 끄기'}
            className="pointer-events-auto absolute right-6 bottom-6 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur-md transition hover:bg-black/60 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black/60 focus-visible:outline-none disabled:opacity-40 disabled:hover:bg-black/40"
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        )}
      </div>
    </section>
  );
};
