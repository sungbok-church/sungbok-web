'use client';

import { ArrowUpRight } from 'lucide-react';
import { Photo } from '@/shared/components/features/Photo';
import { useRouter } from 'next/navigation';
import { useInViewport } from '@/shared/lib/hooks/useInViewport';
import { useMemo, useRef, useState, type KeyboardEvent } from 'react';

import { EYEBROW, type NextGenerationCovers, ORDERED, STAGE_OF, TITLE } from './data';
import {
  bandField,
  DUSK_H,
  nebula,
  phaseGroups,
  q,
  SKY_WITH_DUSK,
  type Star,
  starField,
  TWINKLE_PHASES,
} from './sky';
import { useMagnetic } from './useMagnetic';

/**
 * 다음세대 — O 심도(5겹 시차) + 밤하늘(은하수·반짝임) + 자기장 + 커서 추종 카드. 배경 별 항상 또렷(blur 없음).
 * 호버 카드에 바로가기 CTA 상시 표시, 클릭=즉시 페이지 이동. 커서↔활성 별 자기장 선.
 * 위 밝은 구역에서 해 질 녘 띠로 저물어 풀스크린 밤하늘 → 여명으로 다시 밝아진다.
 */
// 동틈 상단에 걸쳐 마저 지는 잔별 (무대 별이 사라진 뒤 경계 너머로 이어짐)
const DAWN_STARS = starField(40, 91, 0.5, 1.6);
// 여명 잔별 중 반짝이기(4개 중 3개) — [별, 원래 번호]. 나머지(i % 4 === 0)는 따로 스파클
const DAWN_TWINKLES = DAWN_STARS.flatMap((s, i) => (i % 4 === 0 ? [] : [[s, i] as const]));

const DUST = starField(92, 71, 0.4, 1.1);
const WAY = bandField(86, 41);
const FAR = starField(56, 13, 0.6, 1.5);
const MID = starField(30, 27, 1.1, 2.3);
const NEAR = starField(12, 53, 2.2, 3.6);
const NEB = nebula(9, ['rgba(70,95,205,0.28)', 'rgba(120,90,210,0.24)', 'rgba(70,150,190,0.2)']);
// 부서 별 자리 — ORDERED(8부서)와 같은 순서·같은 개수여야 한다(가장 가까운 별의 번호로 부서를 고른다).
const POS = [
  { x: 15, y: 34 },
  { x: 29, y: 60 },
  { x: 21, y: 80 },
  { x: 41, y: 46 },
  { x: 55, y: 64 },
  { x: 49, y: 28 },
  { x: 67, y: 52 },
  { x: 81, y: 38 },
];

const starColor = (i: number) => (i % 6 === 0 ? '#cfe0ff' : i % 11 === 0 ? '#ffe7c4' : '#ffffff');
const dot = (s: Star, i: number, cls: string, color: string, extra?: React.CSSProperties) => (
  <span
    key={i}
    className={`${cls} absolute rounded-full`}
    style={{
      left: `${s.x}%`,
      top: `${s.y}%`,
      width: `${s.s}px`,
      height: `${s.s}px`,
      opacity: s.o,
      backgroundColor: color,
      animationDelay: `${s.d}s`,
      animationDuration: `${s.dur}s`,
      ...extra,
    }}
  />
);

// 먼 별 묶음 — 별마다 반짝이는 대신 위상 묶음(TWINKLE_PHASES)이 통째로 반짝인다. 별은 묶음 안에서 불투명(ng-tg) — 반짝임 폭이
// 예전처럼 0.55↔1 이 되게. 동작 줄이기면 묶음이 멈추고 별은 제 투명도로 보인다(예전과 같다).
const twinkleGroups = (
  stars: readonly Star[],
  color: (i: number) => string,
  opacity: (s: Star) => number
) =>
  phaseGroups(stars).map((g, k) => (
    <div
      key={k}
      className="ng-twinkle ng-tg absolute inset-0"
      style={{
        animationDuration: `${TWINKLE_PHASES[k].dur}s`,
        animationDelay: `${TWINKLE_PHASES[k].delay}s`,
      }}
    >
      {g.map(([s, i]) => dot(s, i, '', color(i), { opacity: opacity(s) }))}
    </div>
  ));

export const NextGeneration = ({ covers = {} }: { covers?: NextGenerationCovers }) => {
  const router = useRouter();
  const lineRef = useRef<SVGLineElement>(null);
  // 화면 밖이면 반짝임을 멈춘다(ng-paused) — 지나간 뒤에도 수백 개의 반짝임이 계속 돌던 것(2026-11-29)
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useInViewport(sectionRef);
  const [engaged, setEngaged] = useState(false);
  const { ref, glowRef, active, set } = useMagnetic(POS, { lineRef, lineFactor: 32 });
  const a = ORDERED[active];

  // 키보드는 별자리 무대에 포커스가 있을 때만 받는다 — 예전엔 window 에서 받아 페이지 어디서 Enter 를 눌러도
  // (다른 링크·버튼 위에서도) 이 부서 페이지로 넘어갔다.
  // 카드는 원래 커서를 따라간다 — 키보드로 고를 땐 커서가 없으니 고른 별 옆에 둔다(안 그러면 왼쪽 위에 떠 제목을 덮는다).
  // 커서 자리 대신 별 자리를 넣는다 — 오프셋(-90px)은 useMagnetic 이 커서를 놓는 방식과 같다.
  const placeAt = (i: number) => {
    const el = ref.current;
    const glow = glowRef.current;
    if (!el || !glow) return;
    glow.style.transform = `translate(${(POS[i].x / 100) * el.clientWidth - 90}px, ${(POS[i].y / 100) * el.clientHeight - 90}px)`;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = (active + (e.key === 'ArrowRight' ? 1 : ORDERED.length - 1)) % ORDERED.length;
      setEngaged(true);
      set(next);
      placeAt(next);
    } else if (e.key === 'Enter') router.push(a.href);
  };

  const backdrop = useMemo(
    () => (
      <>
        {/* cool 네뷸라 워시 (별 뒤 소프트, 별엔 blur 없음) */}
        <div
          className="absolute inset-0 [filter:blur(60px)]"
          data-depth={9}
          style={{
            maskImage: 'linear-gradient(180deg,#000 0,#000 70%,transparent 92%)',
            WebkitMaskImage: 'linear-gradient(180deg,#000 0,#000 70%,transparent 92%)',
          }}
          aria-hidden
        >
          {NEB.map((b, i) => (
            <span
              key={i}
              className="absolute rounded-full"
              style={{
                left: `${b.x}%`,
                top: `${b.y}%`,
                width: `${b.size}vw`,
                height: `${b.size}vw`,
                background: `radial-gradient(circle, ${b.color}, transparent 70%)`,
                transform: 'translate(-50%,-50%)',
              }}
            />
          ))}
        </div>
        {/* 은하수 코어 글로우 (띠를 따라 길게 늘어진 발광) */}
        <div className="absolute inset-0" data-depth={5} aria-hidden>
          <div
            className="absolute top-1/2 left-1/2 h-[42%] w-[150%] -translate-x-1/2 -translate-y-1/2 rotate-[23deg] [filter:blur(46px)]"
            style={{
              background:
                'radial-gradient(60% 50% at 50% 50%, rgba(150,170,255,0.16), rgba(120,110,210,0.08) 50%, transparent 75%)',
            }}
          />
        </div>
        {/* dust */}
        <div className="absolute inset-0" data-depth={3} aria-hidden>
          {twinkleGroups(DUST, starColor, s => q(s.o * 0.55))}
        </div>
        {/* 은하수 별 */}
        <div className="absolute inset-0" data-depth={5} aria-hidden>
          {twinkleGroups(
            WAY,
            i => starColor(i + 2),
            s => q(s.o * 0.7)
          )}
        </div>
        {/* far */}
        <div className="absolute inset-0" data-depth={7} aria-hidden>
          {twinkleGroups(FAR, starColor, s => q(s.o * 0.8))}
        </div>
        {/* mid */}
        <div className="absolute inset-0" data-depth={13} aria-hidden>
          {MID.map((s, i) =>
            dot(s, i, 'ng-twinkle', starColor(i + 1), {
              boxShadow: '0 0 6px 1px rgba(255,255,255,0.45)',
            })
          )}
        </div>
        {/* near + 일부 스파클 */}
        <div className="absolute inset-0" data-depth={22} aria-hidden>
          {NEAR.map((s, i) =>
            dot(s, i, i % 3 === 0 ? 'ng-sparkle' : 'ng-twinkle', starColor(i + 3), {
              boxShadow: '0 0 10px 2px rgba(200,215,255,0.6)',
            })
          )}
        </div>
      </>
    ),
    []
  );

  return (
    <section
      ref={sectionRef}
      className={`relative w-full overflow-hidden ${inView ? '' : 'ng-paused'}`}
      style={{ background: SKY_WITH_DUSK }}
    >
      <style>{`
        @keyframes ng-twinkle { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
        .ng-twinkle { animation: ng-twinkle 3.2s ease-in-out infinite; }
        @keyframes ng-sparkle { 0%, 100% { opacity: 0.45; transform: scale(0.82); } 50% { opacity: 1; transform: scale(1.18); } }
        .ng-sparkle { animation: ng-sparkle 3s ease-in-out infinite; }
        .ng-paused .ng-twinkle, .ng-paused .ng-sparkle { animation-play-state: paused; }
        @media (prefers-reduced-motion: no-preference) {
          .ng-tg > span { opacity: 1 !important; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ng-twinkle, .ng-sparkle { animation: none; }
        }
      `}</style>

      {/* ⓪ 해 질 녘 — 위 구역의 흰 바탕에서 밤으로(배경 SKY_WITH_DUSK 가 칠한다) */}
      <div aria-hidden style={{ height: DUSK_H }} />

      {/* ① 밤하늘 무대 — 별 인터랙션. 단일 배경 위에 얹혀 sticky 없이 자연 스크롤. */}
      <div
        ref={ref}
        onClick={() => router.push(a.href)}
        onKeyDown={onKeyDown}
        onPointerEnter={() => setEngaged(true)}
        onPointerLeave={() => setEngaged(false)}
        // 키보드로도 고를 수 있게 포커스를 받는다 — 좌우 화살표로 부서, Enter 로 이동
        tabIndex={0}
        role="link"
        aria-label={`${a.name} 바로가기 — 좌우 화살표로 다른 부서를 고릅니다`}
        onFocus={() => {
          setEngaged(true);
          placeAt(active);
        }}
        onBlur={() => setEngaged(false)}
        className="focus-visible:ring-b1-accent relative h-screen min-h-[560px] w-full cursor-pointer outline-none select-none focus-visible:ring-2 focus-visible:ring-inset"
        style={{ touchAction: 'none' }}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 mx-auto w-full max-w-[1320px] px-[6vw] pt-24 md:pt-28">
          <div className="b1-mono text-eyebrow mb-3 font-semibold tracking-[0.16em] text-[#9fb6ff]">
            {EYEBROW}
          </div>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="m-0 text-[36px] leading-[1.05] font-bold tracking-[-0.03em] text-balance text-white md:text-[54px]">
              {TITLE}
            </h2>
            <p className="text-body-sm m-0 max-w-[330px] leading-[1.8] text-white/65">
              밤하늘을 훑으면 가장 가까운 별이 깨어나고, 정보 카드가 커서를 따라옵니다. 누르면 바로
              이동합니다.
            </p>
          </div>
        </div>

        {/* 배경 별 — 무대 하단까지 유지하다 빛 속으로 늦게 녹아 사라짐 */}
        <div
          className="absolute inset-0"
          style={{
            maskImage: 'linear-gradient(180deg,#000 0%,#000 85%,transparent 100%)',
            WebkitMaskImage: 'linear-gradient(180deg,#000 0%,#000 85%,transparent 100%)',
          }}
          aria-hidden
        >
          {backdrop}
        </div>

        {/* 엣지 비네트 (깊이) — 위쪽 위주, 하단은 비워 이음새가 어두워지지 않게 */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(120% 75% at 50% 28%, transparent 62%, rgba(6,6,16,0.3) 100%)',
            maskImage: 'linear-gradient(180deg,#000 0%,#000 42%,transparent 68%)',
            WebkitMaskImage: 'linear-gradient(180deg,#000 0%,#000 42%,transparent 68%)',
          }}
          aria-hidden
        />

        {/* 자기장 선 (커서 ↔ 활성 별) */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden
          style={{ filter: 'drop-shadow(0 0 3px rgba(159,182,255,0.85))' }}
        >
          <line
            ref={lineRef}
            x1="50"
            y1="50"
            x2={POS[0].x}
            y2={POS[0].y}
            stroke="rgba(176,196,255,0.85)"
            strokeWidth="0.34"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            style={{ opacity: 0, transition: 'opacity 0.3s' }}
          />
        </svg>

        {/* 부서 별 (가장 가까운 층) */}
        <div className="absolute inset-0" data-depth={32}>
          {ORDERED.map((m, i) => {
            const on = active === i;
            return (
              <span
                key={m.name}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${POS[i].x}%`, top: `${POS[i].y}%`, zIndex: on ? 6 : 3 }}
                aria-hidden
              >
                <span
                  className="absolute top-1/2 left-1/2 h-[170px] w-[170px] -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-300"
                  style={{
                    background: 'radial-gradient(circle, rgba(159,182,255,0.34), transparent 66%)',
                    opacity: on && engaged ? 1 : 0,
                  }}
                />
                <span
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-all duration-300"
                  style={{
                    width: on ? '44px' : '0',
                    height: on ? '44px' : '0',
                    borderColor: 'rgba(176,196,255,0.95)',
                    opacity: on && engaged ? 1 : 0,
                  }}
                />
                <span
                  className="ng-twinkle block rounded-full transition-all duration-300"
                  style={{
                    width: on ? '20px' : '15px',
                    height: on ? '20px' : '15px',
                    background: '#fff',
                    boxShadow: on
                      ? '0 0 16px 4px #fff, 0 0 30px 10px rgba(159,182,255,0.95)'
                      : '0 0 12px 3px rgba(150,170,235,0.7)',
                  }}
                />
                <span
                  className="b1-mono text-caption absolute top-6 left-1/2 -translate-x-1/2 whitespace-nowrap transition-all duration-300"
                  style={{
                    color: on ? '#fff' : 'rgba(255,255,255,0.62)',
                    fontWeight: on ? 700 : 400,
                  }}
                >
                  {m.name}
                </span>
              </span>
            );
          })}
        </div>

        {/* 커서 추종 글로우 + 카드(CTA 상시) */}
        <div
          ref={glowRef}
          className="pointer-events-none absolute top-0 left-0 z-20 h-[200px] w-[200px]"
          aria-hidden={!engaged}
        >
          <span
            className="absolute top-1/2 left-1/2 h-[220px] w-[220px] -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-300"
            style={{
              background: 'radial-gradient(circle, rgba(159,182,255,0.3), transparent 70%)',
              opacity: engaged ? 1 : 0,
            }}
          />
          <div
            className="absolute top-[44px] left-[118px] w-[232px] overflow-hidden rounded-2xl border border-white/15 bg-[#0b0d1e]/80 shadow-[0_30px_70px_-28px_rgba(0,0,0,0.9)] backdrop-blur-xl transition-all duration-200"
            style={{ opacity: engaged ? 1 : 0, transform: engaged ? 'scale(1)' : 'scale(0.94)' }}
          >
            <div className="relative aspect-[16/10] w-full">
              <Photo
                src={covers[a.href.split('/').pop() ?? ''] ?? a.image}
                alt={a.name}
                fill
                sizes="232px"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 to-transparent" />
            </div>
            <div className="p-4">
              <div className="b1-mono text-caption tracking-[0.1em] text-[#9fb6ff]">
                NG · {String(active + 1).padStart(2, '0')} · {STAGE_OF[a.name]} · {a.age}
              </div>
              <div className="mt-1 text-[20px] font-bold tracking-[-0.01em] text-white">
                {a.name}
              </div>
              <div className="text-caption mt-0.5 leading-[1.6] text-white/70">{a.tone}</div>
              <span className="text-caption mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 font-semibold text-black">
                {a.name} 바로가기 <ArrowUpRight size={14} />
              </span>
            </div>
          </div>
        </div>

        {!engaged && (
          <div className="b1-mono text-caption pointer-events-none absolute right-[6vw] bottom-6 z-30 tracking-[0.14em] text-white/35">
            밤하늘을 훑어 보세요 · 누르면 이동
          </div>
        )}
      </div>

      {/* 여명 꼬리 — 무대 별이 마저 지고(상단) 별 없는 여명 색면(하단)으로 동틈이 호흡한다. 여명~흰·콘텐츠는 교회소식이 흡수. */}
      <div className="relative w-full overflow-hidden" style={{ height: '58vh', minHeight: 420 }}>
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            maskImage: 'linear-gradient(180deg,#000 0%,#000 22%,transparent 80%)',
            WebkitMaskImage: 'linear-gradient(180deg,#000 0%,#000 22%,transparent 80%)',
          }}
          aria-hidden
        >
          {DAWN_STARS.map((s, i) =>
            i % 4 === 0
              ? dot(s, i, 'ng-sparkle', starColor(i), {
                  boxShadow:
                    '0 0 6px 1px rgba(255,255,255,0.4)' /* design-lint-ignore: 별빛(기존 값) */,
                })
              : null
          )}
          {/* 원래 번호(i)를 함께 담아 묶는다 — 색(starColor) · 반짝임 위상이 예전 별 자리 그대로 */}
          {phaseGroups(DAWN_TWINKLES).map((g, k) => (
            <div
              key={k}
              className="ng-twinkle ng-tg absolute inset-0"
              style={{
                animationDuration: `${TWINKLE_PHASES[k].dur}s`,
                animationDelay: `${TWINKLE_PHASES[k].delay}s`,
              }}
            >
              {g.map(([[s, i]]) =>
                dot(s, i, '', starColor(i), {
                  boxShadow:
                    '0 0 6px 1px rgba(255,255,255,0.4)' /* design-lint-ignore: 별빛(기존 값) */,
                })
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
