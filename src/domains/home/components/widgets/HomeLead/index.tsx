/**
 * HomeLead — 히어로 → 사진 띠 → 표어 → 담임 (시안 P 승격, 2026-10-19). HomeHero 를 안에 품는다.
 *
 * 170svh 트랙 + 100svh sticky 무대. 무대에는 상단 왼쪽 표어(정적)와 항상 흐르는 세 줄 사진 띠(아래로 갈수록 얇아지고,
 * 줄마다 방향·속도·위상을 달리해 세로 정렬을 피함)가 깔려 있고,
 * 첫 화면에서는 전체화면 히어로(MorphFrame)가 그 위를 덮고 있다. 스크롤하면 히어로가 줄어들며 윗줄의 빈 칸에
 * 전경 사진 그대로 내려앉고(사진 교체 없음), 안착 순간 실제 타일에 핸드오프한 뒤 핀이 풀려 PastorStatic 으로 이어진다.
 *
 * 역스크롤 보정: 윗줄 표시 오프셋 = 자유 흐름 + (1-q)·(화면 중앙까지 최단 거리). 히어로가 전체화면이면 빈 칸이 중앙에
 * 대기하고, 올라올 땐 카드가 어디까지 떠내려갔든 중앙으로 되감겨 히어로가 그 위에서 커진다(화면 밖에서 튀지 않음).
 * 시계는 무대가 화면에 있을 때만 돈다. 프레임당 레이아웃 읽기는 트랙 rect 1회(칸 기하는 리사이즈 때만 측정).
 * reduced-motion: 띠 자율 흐름만 정지(정지 띠), 스크롤 연동은 유지. 셋째 줄은 모바일(<768px)에서 숨김(표어가 길게 꺾여 100svh 초과).
 *
 * 표어 · 사진 띠는 관리자 «홈» 화면에서 고친다(home_page, 2026-12-07 — 사진 띠가 비면 레포의 사진).
 */
'use client';

import { Photo } from '@/shared/components/features/Photo';
import { Fragment, useEffect, useRef } from 'react';

import type { HomeHeroData } from '@/domains/home/api/homeHero';
import { type HomePageData, mottoLines, stripRows } from '@/domains/home/api/homePage';
import type { UploadedPhoto } from '@/shared/lib/photoVariant';
import { useHeroVideoShowing } from '@/domains/home/components/widgets/HomeHero/HeroVideo';
import { heroImageSizes } from '@/domains/home/components/widgets/HomeHero/imageConfig';

import { FLOW_PHOTOS, THIRD_PHOTOS } from './flowPhotos';
import { EXT_G, MorphFrame, type MorphFrameHandle } from './MorphFrame';
import { fullRect, mixRect, seg, shortest, smooth, wrap } from './morphMath';
import { PastorStatic } from './PastorStatic';
import type { PastorData } from '@/domains/about/api/pastors';

/** 줄별 높이(svh 비율)·흐름 방향·속도(px/s)·시작 오프셋(한 벌 너비 비율, 윗줄은 착지 칸 중앙이 우선). 간격·모서리(px), 가장자리 페이드(%), 히어로가 내려앉는 윗줄 칸 */
const ROWS = [
  { h: 0.18, dir: -1, speed: 30, offset: 0 },
  { h: 0.16, dir: 1, speed: 24, offset: 0.37 },
  { h: 0.14, dir: -1, speed: 36, offset: 0.71 },
];
const GAP = 14;
const RADIUS = 16;
const EDGE = 6;
const HERO_AT = 2;
const ASPECT = 1.6;
/** 트랙당 벌 수 — 끊김 없는 조건은 (벌 수 - 1) × 한 벌 폭 ≥ 뷰포트 폭. 얇은 셋째 줄은 21:9·낮은 창에서 2벌로 모자람 */
const COPIES = 3;

const CSS = `
  .hl-hero .hl-land{opacity:0}
  .is-landed .hl-hero .hl-land{opacity:1}
`;

type Tile = { src?: (typeof FLOW_PHOTOS)[number] | UploadedPhoto; hero?: boolean };
const TOP: Tile[] = [
  ...FLOW_PHOTOS.slice(0, HERO_AT).map((src): Tile => ({ src })),
  { hero: true },
  ...FLOW_PHOTOS.slice(HERO_AT).map((src): Tile => ({ src })),
];
const BOTTOM: Tile[] = [...FLOW_PHOTOS.slice(5), ...FLOW_PHOTOS.slice(0, 5)].map(src => ({ src }));
const THIRD: Tile[] = THIRD_PHOTOS.map(src => ({ src }));
/** 관리자가 사진 띠를 올리지 않았을 때 — 레포의 사진(위 두 줄 · 예배 전경이 든 셋째 줄) */
const REPO_TILES = [TOP, BOTTOM, THIRD];
const MASK = `linear-gradient(to right, transparent, #000 ${EDGE}%, #000 ${100 - EDGE}%, transparent)`;

/**
 * hero: 관리자에서 고른 홈 히어로(설계 6.12). 유튜브 영상이 돌면 영상이 카드로 줄어드는 동안 그대로 보이고 내려앉기 직전에
 * 사진으로 바뀐다(시안 B). 사진이거나 영상이 꺼진 화면이면 줄어들기 시작할 무렵 바뀐다(변형은 진행도 0.05~0.8).
 */
export const HomeLead = ({
  hero,
  motto,
  strip,
  pastor,
}: {
  /** 담임목사 인사 — 관리자 «원로 · 담임목사» */
  pastor: PastorData;
  hero: HomeHeroData;
  /** 표어 — 관리자 «홈»(home_page) */
  motto: HomePageData['motto'];
  /** 사진 띠 — 관리자가 올린 사진(없으면 레포의 사진) */
  strip: HomePageData['strip'];
}) => {
  const tiles: Tile[][] = strip ? stripRows(strip, HERO_AT) : REPO_TILES;
  // 영상이 실제로 보이는 동안만 늦게 바꾼다 — 대표 사진만 보일 때(좁은 화면 · 동작 줄이기 · 재생 전 · 멈춤 · 재생 실패)는
  // 사진처럼 일찍(같은 사진이 다른 구도로 오래 겹쳐 보이지 않게, 전경 레이어는 MorphFrame 이 대표 사진 구도에 맞춘다)
  const videoOn = useHeroVideoShowing() && hero.kind === 'youtube';
  const photoFadeAt: readonly [number, number] = videoOn ? [0.62, 0.8] : [0.05, 0.3];
  // 바뀐 시점은 두 구간의 결과가 같은 자리(첫 화면 · 내려앉은 뒤)에서만 받는다 — 스크롤 도중에 재생이 시작되거나 멈춰도
  // 사진 레이어가 한 프레임에 튀지 않게
  const wantedFadeAt = useRef(photoFadeAt);
  const fadeAt = useRef(photoFadeAt);
  useEffect(() => {
    wantedFadeAt.current = photoFadeAt;
  });
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const frame = useRef<MorphFrameHandle>(null);

  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    if (!track || !stage) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rows = Array.from(stage.querySelectorAll<HTMLElement>('.hl-row'));
    const tracks = rows.map(r => r.querySelector<HTMLElement>('.hl-track')!);
    const slot = rows[0].querySelector<HTMLElement>('.hl-hero')!;
    let period = rows.map(() => 0);
    let slotLeft = 0;
    let slotW = 0;
    let slotTop = 0;
    let slotH = 0;
    let centerOff = 0;
    const measure = () => {
      period = rows.map(r => r.querySelector<HTMLElement>('.hl-copy')!.offsetWidth);
      slotLeft = slot.offsetLeft;
      slotW = slot.offsetWidth;
      slotH = slot.offsetHeight;
      slotTop = rows[0].getBoundingClientRect().top - stage.getBoundingClientRect().top;
      centerOff = wrap(slotLeft + slotW / 2 - window.innerWidth / 2, period[0]);
    };
    measure();
    // 줄마다 시작 오프셋을 어긋나게(세로 정렬 회피). 윗줄은 착지 칸 중앙.
    const flow = ROWS.map((r, i) => (i === 0 ? centerOff : period[i] * r.offset));

    let last = performance.now();
    let raf = 0;
    let running = false;
    const loop = (now: number) => {
      if (!running) return;
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const r = track.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      const p = seg(-r.top / Math.max(1, track.offsetHeight - vh), [0, 1]);
      const q = smooth(seg(p, [0.05, 0.8]));
      for (let i = 0; i < rows.length; i++) {
        if (!period[i]) continue; // 숨겨진 줄(모바일)
        const v = reduce ? 0 : ROWS[i].speed;
        flow[i] = wrap(flow[i] - ROWS[i].dir * v * dt, period[i]);
      }
      if (q === 0) flow[0] = centerOff;
      const display0 = flow[0] + (1 - q) * shortest(flow[0], centerOff, period[0]);
      tracks[0].style.transform = `translate3d(${(-display0).toFixed(2)}px,0,0)`;
      for (let i = 1; i < rows.length; i++) {
        tracks[i].style.transform = `translate3d(${(-flow[i]).toFixed(2)}px,0,0)`;
      }

      // 안착 목표 — 여러 벌의 빈 칸 중 화면 중앙에 가까운 것
      const cx0 = slotLeft + slotW / 2 - display0;
      let cx = cx0;
      for (let k = 1; k < COPIES; k++) {
        const c = cx0 + k * period[0];
        if (Math.abs(c - vw / 2) < Math.abs(cx - vw / 2)) cx = c;
      }
      const target = { w: slotW, h: slotH, cx, cy: slotTop + slotH / 2 };
      const landed = q >= 1;
      if (p <= 0.05 || p >= 0.8) fadeAt.current = wantedFadeAt.current;
      frame.current?.update({
        rect: mixRect(fullRect(vw, vh), target, q),
        q,
        f1: seg(p, fadeAt.current as [number, number]),
        copy: 1 - seg(p, [0.04, 0.12]),
        visible: !landed,
      });
      stage.classList.toggle('is-landed', landed);
    };
    // 무대(트랙)가 화면에 있는 동안만 돈다 — 예전엔 페이지를 연 순간부터 끝까지 매 프레임 위치를 재고 스타일을 써,
    // 화면을 내려간 뒤에도 메인 스레드를 계속 썼다(2026-11-29 측정).
    const start = () => {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };
    const io = new IntersectionObserver(entries => {
      const e = entries[entries.length - 1];
      if (e?.isIntersecting) start();
      else stop();
    });
    io.observe(track);
    window.addEventListener('resize', measure);
    return () => {
      io.disconnect();
      stop();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const row = (items: Tile[], i: number) => {
    const h = ROWS[i].h;
    // 셋째 줄은 모바일 숨김 — 줄과 앞 간격을 함께 숨긴다
    const hide = i === 2 ? 'max-md:hidden' : '';
    const copy = (k: number) => (
      <div key={k} className="hl-copy flex shrink-0" style={{ gap: GAP, paddingRight: GAP }}>
        {items.map((it, j) => (
          <div
            key={j}
            className={`relative shrink-0 overflow-hidden ${it.hero ? 'hl-hero' : ''}`}
            style={{
              height: `${h * 100}svh`,
              width: `calc(${h * 100}svh * ${ASPECT})`,
              borderRadius: RADIUS,
            }}
          >
            {it.hero ? (
              <div
                className="hl-land absolute inset-y-0 right-0"
                style={{ left: `${-EXT_G * 100}%` }}
              >
                <Photo
                  src={hero.photo}
                  alt={hero.alt}
                  fill
                  sizes={heroImageSizes(hero.kind)}
                  className="object-cover object-[55%_50%]"
                />
              </div>
            ) : (
              // 사진 칸의 폭은 화면 폭이 아니라 행 높이(svh)와 종횡비로 결정된다.
              it.src && (
                <Photo
                  src={it.src}
                  alt=""
                  fill
                  sizes={`${(h * ASPECT * 100).toFixed(1)}svh`}
                  // 첫 화면에선 히어로에 가려 있다 — 화면 안 그림이라 브라우저가 우선순위를 올리지 않게 낮춰 히어로에 회선을 양보한다
                  fetchPriority="low"
                  className="object-cover"
                />
              )
            )}
          </div>
        ))}
      </div>
    );
    return (
      <Fragment key={i}>
        {i > 0 && <div className={hide} style={{ height: GAP }} />}
        <div
          aria-hidden
          className={`hl-row w-full overflow-hidden ${hide}`}
          style={{ WebkitMaskImage: MASK, maskImage: MASK }}
        >
          <div className="hl-track flex w-max will-change-transform">
            {Array.from({ length: COPIES }, (_, k) => copy(k))}
          </div>
        </div>
      </Fragment>
    );
  };

  return (
    <>
      <div ref={trackRef} className="bg-b1-bg relative h-[170svh]">
        <style>{CSS}</style>
        <div
          ref={stageRef}
          className="sticky top-0 flex h-[100svh] w-full flex-col justify-center overflow-hidden pt-16"
        >
          {/* 표어 — 정적. 히어로가 걷히며 드러난다. 무대 pt-16 = 헤더 높이(낮은 뷰포트에서 세 줄이 헤더 밑으로 밀리지 않게) */}
          <div className="mx-auto w-full max-w-[1320px] px-[6vw] pb-[4vh]">
            <span className="text-b1-sub text-label inline-flex items-center gap-2 font-semibold">
              <span className="bg-b1-accent block h-1.5 w-1.5 rounded-full" />
              {motto.eyebrow}
            </span>
            <h2 className="text-b1-text mt-3 text-[clamp(34px,5vw,76px)] leading-[1.08] font-extrabold tracking-[-0.04em] text-balance">
              {mottoLines(motto.text, motto.accent).map((line, i) => (
                <Fragment key={i}>
                  {i > 0 && <br />}
                  {line.map((piece, j) =>
                    piece.accent ? (
                      <span key={j} className="text-b1-accent">
                        {piece.text}
                      </span>
                    ) : (
                      <Fragment key={j}>{piece.text}</Fragment>
                    )
                  )}
                </Fragment>
              ))}
            </h2>
            {motto.verse && <p className="b1-mono text-b1-sub text-body-sm mt-4">{motto.verse}</p>}
          </div>
          {tiles.map(row)}
          {/* 히어로 — 전체화면에서 윗줄 빈 칸으로 변형 */}
          <MorphFrame ref={frame} className="absolute inset-0 z-10" radius={RADIUS} hero={hero} />
        </div>
      </div>
      <PastorStatic pastor={pastor} />
    </>
  );
};
