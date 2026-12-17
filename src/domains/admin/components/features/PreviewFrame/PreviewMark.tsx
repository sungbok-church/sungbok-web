'use client';

import type { PreviewSpot } from '@/domains/admin/lib/preview';
import { getSmoothScroller } from '@/shared/lib/smoothScroll';
import { useEffectEvent, useLayoutEffect, useRef } from 'react';

/** 자리 찾기 — 공개 화면이 data-preview-spot(없으면 data-preview-target)으로 표시한 곳 중 지금 보이는 첫 것(폭마다 다른 판이 있다) */
const findSpot = (name: string) =>
  [
    ...document.querySelectorAll(`[data-preview-spot="${name}"], [data-preview-target="${name}"]`),
  ].find(el => el.getClientRects().length > 0) ?? null;

/**
 * 옆으로 넘기는 줄(연혁의 가로 연표) 안의 자리를 그 줄 안에서 보이게 — 가장 가까운 가로 스크롤 조상의 scrollLeft 만 옮긴다
 * (scrollIntoView 는 같은 출처 iframe 밖 관리자 화면까지 움직일 수 있다). 줄의 보이는 칸 밖일 때만(창 폭이 아니라 줄 기준 — 줄은
 * 틀의 여백 안에 있다). 그 자리가 snap 자리가 아니면(태블릿의 둘째 단) 앞쪽의 snap 자리로 — 브라우저가 반대쪽으로 붙이지 않게.
 * 붙어 있는(sticky) 자리(연혁의 사진)는 그 부모(쪽)의 시작으로. align 이면 보여도 그 자리를 줄 시작에 맞춘다(탭을 고른 쪽).
 * 가로 줄 안이 아니면 아무것도 안 한다
 */
export const revealInRow = (el: Element, align = false) => {
  let row: HTMLElement | null = el.parentElement;
  while (row) {
    const o = getComputedStyle(row).overflowX;
    if ((o === 'auto' || o === 'scroll') && row.scrollWidth > row.clientWidth) break;
    row = row.parentElement;
  }
  if (!row) return;
  const box = row.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  if (!align && r.left >= box.left - 1 && r.left < box.right - 1) return;
  // 그 자리이거나 앞 형제 중 snap 이 걸린 첫 것. 형제 모두 snap 이 없으면(쪽 묶음 · 사진) 그 자리 그대로
  const snaps = (n: Element) => getComputedStyle(n).scrollSnapAlign.trim() !== 'none';
  const sticky = getComputedStyle(el).position === 'sticky' && el.parentElement;
  let at: Element = sticky || el;
  if (!sticky && !snaps(el))
    for (let cur = el.previousElementSibling; cur; cur = cur.previousElementSibling)
      if (snaps(cur)) {
        at = cur;
        break;
      }
  row.scrollLeft += at.getBoundingClientRect().left - box.left;
};

/** 테두리가 글자에 붙지 않게 둘레 여유(화면에서) — 선에 걸친 이름표 반쪽이 자리 첫 줄을 덮지 않을 만큼 */
const PAD = 10;
/** 이름표가 틀 위 끝에서 띄우는 거리(화면에서) — 이름표 높이의 반쯤 */
const CHIP_MARGIN = 14;
/** 이름표가 상자 오른쪽 끝에서 들어온 거리(화면에서) */
const CHIP_INSET = 14;
/** 자리가 바뀐 뒤 따라 그리는 시간 — 나타나는 움직임(Reveal 등)이 끝날 때까지 */
const FOLLOW_MS = 900;

/**
 * 고치는 자리 표시(2026-12-13 사용자 — 시안 A «테두리 + 이름표») — 미리보기 틀 안, 오른쪽에서 고르는 칸 · 탭의 자리에 파란 테두리와
 * 칸 이름. 화면에 고정된 상자를 자리 위에 맞춰 둔다(스크롤로 움직이는 부서 화면도 따라간다). 자리가 바뀌면 충분히 보이지 않을 때만 그리로
 * 옮긴다 — 글자를 칠 때(값이 바뀔 때)는 옮기지 않는다. 자리를 못 찾으면(그 폭에서 숨음 · 빈 칸) 그리지 않는다.
 */
export const PreviewMark = ({
  spot,
  scale,
  version,
}: {
  spot: PreviewSpot;
  /** 틀이 줄어 보이는 비율 — 이름표 글자를 화면에서 같은 크기로 */
  scale: number;
  /** 값이 바뀔 때마다 달라지는 것 — 자리의 크기가 바뀌었을 수 있다 */
  version: unknown;
}) => {
  const box = useRef<HTMLDivElement>(null);
  const chip = useRef<HTMLSpanElement>(null);
  const relayout = useRef(() => {});

  // 자리에 맞춰 두기 — 스크롤 · 크기가 바뀔 때, 자리가 바뀐 직후엔 잠깐 매 프레임
  useLayoutEffect(() => {
    let raf = 0;
    const place = () => {
      raf = 0;
      const b = box.current;
      if (!b) return;
      const el = findSpot(spot.name);
      if (!el) {
        b.style.visibility = 'hidden';
        return;
      }
      const r = el.getBoundingClientRect();
      b.style.visibility = '';
      const pad = PAD / scale;
      // 옆은 틀 안에 — 폭을 꽉 채우는 자리(새가족 안내의 배경)는 테두리 · 이름표가 틀 밖으로 잘린다
      const left = Math.max(0, r.left - pad);
      const right = Math.min(document.documentElement.clientWidth, r.right + pad);
      b.style.transform = `translate(${left}px, ${r.top - pad}px)`;
      b.style.width = `${Math.max(0, right - left)}px`;
      b.style.height = `${r.height + pad * 2}px`;
      // 이름표는 틀 안에 — 긴 자리(인사말 등)의 머리가 위로 지나가도 보이던 곳 맨 위에 남는다(자리 끝을 넘지는 않는다)
      if (chip.current) {
        const margin = CHIP_MARGIN / scale;
        const top = Math.min(Math.max(0, margin - (r.top - pad)), r.height + pad * 2 - margin);
        chip.current.style.top = `${top}px`;
      }
    };
    const later = () => {
      if (!raf) raf = requestAnimationFrame(place);
    };
    relayout.current = place;
    place();
    const until = performance.now() + FOLLOW_MS;
    let follow = requestAnimationFrame(function step() {
      place();
      if (performance.now() < until) follow = requestAnimationFrame(step);
    });
    // 안쪽 스크롤(연혁의 가로 줄)도 — 요소의 scroll 은 window 까지 올라오지 않아 잡는 단계(capture)로 받는다
    document.addEventListener('scroll', later, { capture: true, passive: true });
    // 폭이 바뀌면(PC · 태블릿 · 휴대폰) 고르던 자리가 가로 줄 밖에 남지 않게 — 같은 resize 의 쪽 정렬(PreviewFrame)이 끝난 다음 장면에
    let refit = 0;
    const onResize = () => {
      later();
      cancelAnimationFrame(refit);
      refit = requestAnimationFrame(() => {
        const el = findSpot(spot.name);
        if (el) revealInRow(el);
      });
    };
    window.addEventListener('resize', onResize);
    const ro = new ResizeObserver(later);
    ro.observe(document.body);
    const el = findSpot(spot.name);
    if (el) ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(follow);
      document.removeEventListener('scroll', later, { capture: true });
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(refit);
      ro.disconnect();
    };
  }, [spot.name, scale]);
  // 자리가 바뀌면 — 충분히 보이지 않을 때만 그리로(탭을 바꾼 옮김이 먼저 끝나게 한 프레임 뒤). 자리가 아직 없으면(더한 줄 — 값이
  // 아직 그려지지 않음) 값이 그려진 뒤 한 번 더 본다
  const revealWaiting = useRef(false);
  const reveal = useEffectEvent(() => {
    const el = findSpot(spot.name);
    revealWaiting.current = !el;
    if (!el) return;
    // 옆으로 넘기는 줄 안의 자리(연혁의 단)가 줄 밖이면 먼저 그 줄을 넘긴다(가로만 — 세로는 아래에서)
    revealInRow(el);
    const r = el.getBoundingClientRect();
    const h = window.innerHeight;
    // 충분히 보이면 그대로 — 다 보이거나(작은 자리), 틀 높이의 40% 넘게 보이면(큰 자리). 화면 끝에 딱 맞은 자리(부서 첫 화면의
    // «사진 위 한 줄»)를 옮기면 스크롤로 움직이는 화면이 그 글을 지운다
    const shown = Math.min(r.bottom, h) - Math.max(r.top, 0);
    if (shown >= Math.min(r.height, h * 0.4) - 1) return;
    const top = Math.max(0, window.scrollY + r.top - 72);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // 틀 안에도 부드러운 스크롤(Lenis)이 붙어 있으면 그것으로 — 브라우저 스크롤과 다투지 않게. 길이를 먼저 다시 잰다: 값이 오기 전
    // (빈 화면)에 잰 끝이 남아 있으면 거기서 멈춘다(휴대폰 폭 섬기는 이들에서 확인 — 아래 사람으로 옮기지 못했다)
    const lenis = getSmoothScroller();
    if (lenis) {
      lenis.resize();
      lenis.scrollTo(top, { immediate: reduced });
    } else window.scrollTo({ top, behavior: reduced ? 'instant' : 'smooth' });
  });
  useLayoutEffect(() => {
    const raf = requestAnimationFrame(() => reveal());
    return () => cancelAnimationFrame(raf);
  }, [spot.name]);

  // 값이 바뀌면(글자를 칠 때) 한 번만 다시 맞춘다 — 자리의 크기가 바뀌었을 수 있다
  useLayoutEffect(() => {
    relayout.current();
    if (revealWaiting.current) reveal();
  }, [version]);

  return (
    <div
      ref={box}
      aria-hidden
      // 공개 화면의 떠 있는 창(주보 고르기 시트 z-60 등)보다 아래
      className="pointer-events-none fixed top-0 left-0 z-[55]"
      style={{ visibility: 'hidden' }}
    >
      {/* 자리가 바뀌면 새로 그려 살짝 나타난다(투명도 · 크기만) */}
      {/* 선 · 모서리 · 이름표는 화면에서 같은 크기로(틀은 줄여 보인다 — 틀 안의 px 그대로면 선만 머리카락처럼 얇아진다) */}
      <div
        key={spot.name}
        className="border-b1-accent bg-b1-accent/5 animate-in fade-in-0 zoom-in-[0.98] relative size-full duration-200 motion-reduce:animate-none"
        style={{ borderWidth: 2 / scale, borderRadius: 16 / scale }}
      >
        {/* 긴 이름표(코스 · 직분 이름은 친 값)는 상자 안에서 줄임표로 */}
        <span
          ref={chip}
          className="bg-b1-accent text-b1-surface absolute top-0 -translate-y-1/2 truncate rounded-full px-[0.75em] py-[0.2em] leading-snug font-semibold"
          style={{
            fontSize: 13 / scale,
            right: CHIP_INSET / scale,
            maxWidth: `calc(100% - ${(CHIP_INSET * 2) / scale}px)`,
          }}
        >
          {spot.label}
        </span>
      </div>
    </div>
  );
};
