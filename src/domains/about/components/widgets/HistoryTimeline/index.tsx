'use client';
// 교회소개 › 연혁 본문(2026-12-17 사용자 확정 — 시안 C2 «벽 그대로 가로 연표 + 사진도 같이»).
// 교회 벽 «성복의 역사적 발자취» 의 구성 그대로: 쪽 = 사진 한 장 + 그 밑 연도 단(앞 해와 한 단이면 벽처럼 두 해가 한 단 — historyColumns).
// 단은 한 줄로 이어 두고, 한 번에 넘기는 양만 폭마다 다르다: 휴대폰 1단 · 태블릿(768~) 2단(쪽 안에서 — 쪽의 첫 단은 늘 멈춘다) ·
// PC(1280~) 한 쪽. 넘어설 자리는 CSS
// scroll-snap 이 정하고(snap-always — 중간에서 멈추지 않음), 화살표는 «지금 폭에서 snap 이 걸린 단» 을 읽어 다음 자리로 간다.
// 움직임(모두 사용자가 시안에서 고른 것):
// - 사진은 넘기는 줄 안, 쪽마다 그 쪽 단들 위 — 쪽 안에서는 왼쪽에 붙어(sticky) 글보다 천천히 같이 옮겨 가고(벽을 따라 걷는 느낌),
//   다음 쪽으로 가면 다음 사진이 오른쪽에서 밀고 들어온다(겹쳐 바꾸기 ❌ — 깜박인다).
// - 구간 숫자는 갈 자리가 정해지는 순간 바뀐 자리만 위/아래로 굴러 맞춰진다(Roll). 쪽 목록의 파란 바탕은 넘기는 만큼 같이 미끄러진다.
// - 화살표는 motion 의 스프링으로 미끄러진다(0.6초 · 튕김 없음 — 2026-12-17 사용자가 비교해 고름) — 연달아 누르면 지금 속도를 이어
//   다음 칸으로 간다(브라우저 smooth 는 매번 멈췄다 다시 출발해 «모였다가 쫙» 간다). 그동안 snap 은 잠시 끈다.
// - 머리(구간 · 화살표)는 붙지 않는다. 세로 휠을 가로로 바꾸지 않는다.
// 내용은 관리자 «교회소개 › 연혁»(DB history_page — about/api/history). 관리자 미리보기: 쪽마다 data-preview-target «history-<쪽>»,
// 사진 «history-<쪽>-photo» · 단 «history-<쪽>-col-<단>» 에 data-preview-spot.
import { Photo } from '@/shared/components/features/Photo';
import { getSmoothScroller } from '@/shared/lib/smoothScroll';
// 컴포넌트의 animate(숫자 굴리기를 할지) 와 겹치지 않게 animateTo 로
import { animate as animateTo, motionValue, type MotionValue } from 'motion';
import { cn } from '@/shared/lib/utils';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';

import { historyColumns, historyRange, type HistoryPage } from '../../../api/history';

/**
 * 숫자 굴리기 — 바뀐 자리의 글자만 위/아래로 굴러 들어와 살짝 튕기며 맞춰진다(바뀌지 않은 자리는 그대로).
 * dir 1(다음) = 새 글자가 아래에서 올라옴 · -1(이전) = 위에서 내려옴. 왼쪽 자리부터 35ms 씩 늦게.
 * 화면 읽기는 감싼 쪽의 숨긴 글(aria-live)이 맡고, 이 글자들은 aria-hidden.
 */
const ROLL_CSS = `
  .ht-cell{display:inline-block;position:relative;clip-path:inset(0 -30% 0 -30%)}
  .ht-in{display:inline-block;animation:ht-in 560ms cubic-bezier(0.34,1.45,0.64,1) both}
  .ht-out{position:absolute;inset:0;animation:ht-out 380ms cubic-bezier(0.4,0,0.2,1) both}
  @keyframes ht-in{from{transform:translateY(calc(var(--d) * 105%))}to{transform:none}}
  @keyframes ht-out{to{transform:translateY(calc(var(--d) * -105%))}}
  @media (prefers-reduced-motion: reduce){.ht-in{animation:none}.ht-out{display:none}}
  .ht-wall{scrollbar-width:none}.ht-wall::-webkit-scrollbar{display:none}
  @media (prefers-reduced-motion: reduce){.ht-photo{width:100%!important;min-width:0!important;transform:none!important}}
`;
/** animate — 거짓이면 굴리지 않고 바로 바꾼다(처음 열 때 폭에 맞춰 구간이 정해지는 것은 넘긴 것이 아니다) */
const Roll = ({ text, dir, animate }: { text: string; dir: 1 | -1; animate: boolean }) => {
  const last = useRef(text);
  const [s, setS] = useState({ cur: text, old: text, n: 0, dir });
  useEffect(() => {
    if (text === last.current) return;
    const old = last.current;
    setS(o => (animate ? { cur: text, old, n: o.n + 1, dir } : { ...o, cur: text, old: text }));
    last.current = text;
  }, [text, dir, animate]);
  let k = 0;
  return (
    <span aria-hidden className="inline-flex">
      {Array.from(s.cur).map((c, i) => {
        const o = s.old[i] ?? '';
        const changed = s.n > 0 && c !== o;
        const style = { ['--d' as string]: s.dir, animationDelay: `${changed ? k++ * 35 : 0}ms` };
        const show = (ch: string) => (ch === ' ' ? ' ' : ch);
        return (
          <span key={i} className="ht-cell">
            {changed && o && (
              <span key={`o${s.n}`} className="ht-out" style={style}>
                {show(o)}
              </span>
            )}
            <span key={`c${s.n}`} className={changed ? 'ht-in' : 'inline-block'} style={style}>
              {show(c)}
            </span>
          </span>
        );
      })}
    </span>
  );
};

type View = { from: number; to: number };

/**
 * 화살표로 넘길 때의 미끄러짐 — motion(framer-motion)의 스프링(2026-12-17 사용자: 직접 계산 · 브라우저 기본 · Lenis · Embla · motion
 * 을 비교 페이지에서 눌러 보고 motion 으로). 0.6초 · 튕김 없음, 스크롤 위치를 motionValue 로 옮겨 연타하면 지금 속도를 이어받는다.
 * 손으로 밀어 자리가 바뀌었으면(연타가 아니면) 지금 자리에서 출발. 다 가면 done 을 부르고, 돌려준 함수는 멈추기
 */
const valueOf = new WeakMap<HTMLElement, MotionValue<number>>();
const slide = (
  el: HTMLElement,
  left: number,
  { moving, done }: { moving: boolean; done: () => void }
) => {
  let v = valueOf.get(el);
  if (!v) {
    v = motionValue(el.scrollLeft);
    v.on('change', x => {
      el.scrollLeft = x;
    });
    valueOf.set(el, v);
  }
  if (!moving) v.jump(el.scrollLeft);
  const controls = animateTo(v, left, {
    type: 'spring',
    visualDuration: 0.6,
    bounce: 0,
    // 1px 안이면 섰다고 본다 — 기본(0.5px)이면 끝에서 1px 미만으로 0.3초쯤 더 끌며 scroll · done 이 늦다
    restDelta: 1,
    onComplete: done,
  });
  return () => controls.stop();
};

/** pages — 페이지가 읽어 넘긴다(관리자 미리보기는 고치는 중인 값). 빈 목록이면 그리지 않는다 */
export const HistoryTimeline = ({ pages }: { pages: HistoryPage[] }) => {
  // 단 목록(쪽을 이어서) — 쪽 번호 · 쪽의 첫 단인지 · 그 쪽의 단 수
  const cols = useMemo(
    () =>
      pages.flatMap((p, pi) => {
        const pc = historyColumns(p.years);
        return pc.map((years, ci) => ({ years, pi, first: ci === 0, n: pc.length }));
      }),
    [pages]
  );
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const frameRefs = useRef<(HTMLDivElement | null)[]>([]);
  const colRefs = useRef<(HTMLLIElement | null)[]>([]);
  const pillRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const indicator = useRef<HTMLSpanElement>(null);
  const indicatorText = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  // 넘기는 중 화살표를 또 누르면 가던 자리(목표 scrollLeft)에서 이어 간다
  const pending = useRef<number | null>(null);
  // 지금 미끄러지는 것의 멈추기(없으면 null)
  const sliding = useRef<(() => void) | null>(null);
  // 갈(다 넘어간 뒤의) 보이는 첫 단 · 마지막 단 — 구간 글자 · 화살표 끝 표시는 이것만 본다(넘기는 중 중간값으로 깜박이지 않게)
  const [view, setView] = useState<View>({ from: 0, to: 0 });
  const viewRef = useRef<View>(view);
  // 숫자가 구르는 방향 — 다음 1 · 이전 -1
  const [dir, setDir] = useState<1 | -1>(1);
  // 이번 바뀜을 굴릴까 — 처음 열 때 · 폭이 바뀔 때 정해지는 구간은 굴리지 않는다(폭이 바뀐 뒤 줄이 실제로 옮겨지면 — 관리자 미리보기가
  // 고르던 자리로 넘길 때 — 그 옮김은 굴린다)
  const [animate, setAnimate] = useState(false);
  // 첫 자리가 정해졌는가 — 그 전에는 구간 글 · 진행 막대 · 쪽 목록 바탕을 숨긴다(서버가 그린 첫 단 구간 · 가득 찬 막대가 붙자마자
  // 바뀌며 번쩍이지 않게). 구간 읽어 주기도 그 뒤부터(열자마자 읽지 않게)
  const [live, setLive] = useState(false);
  // 값이 줄면(미리보기에서 쪽 · 해를 뺄 때) 남은 자리를 비운다 — 지난 단을 넘어설 자리로 세지 않게
  useEffect(() => {
    colRefs.current.length = cols.length;
    for (const r of [frameRefs, pillRefs]) r.current.length = pages.length;
  }, [cols, pages]);

  // 단의 왼쪽 끝 — 넘기는 줄 안의 자리(단은 쪽 묶음 안에 있어 offsetLeft 로는 못 쓴다)
  const posOf = (c: HTMLElement) => {
    const el = scroller.current!;
    return c.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft;
  };

  // 넘기는 줄이 left 에 섰을 때 보이는 첫 단 · 마지막 단
  const viewAt = useCallback((left: number): View => {
    const el = scroller.current!;
    const right = left + el.clientWidth;
    const mids = colRefs.current.map(c => (c ? posOf(c) + c.offsetWidth / 2 : 0));
    let from = mids.findIndex(m => m >= left);
    if (from < 0) from = 0;
    let to = from;
    while (to + 1 < mids.length && mids[to + 1] <= right) to++;
    return { from, to };
  }, []);
  const viewNow = useCallback(() => viewAt(scroller.current!.scrollLeft), [viewAt]);

  // 갈 자리가 정해지는 순간 구간 글자를 바꾼다 — 숫자가 구르는 동안 사진 · 글이 미끄러져 같이 끝난다
  const land = useCallback((v: View, roll = true) => {
    const o = viewRef.current;
    if (o.from === v.from && o.to === v.to) return;
    viewRef.current = v;
    setDir(v.from >= o.from ? 1 : -1);
    setAnimate(roll);
    setView(v);
  }, []);

  // 매 장면: 사진 옮기기 · 쪽 목록 파란 바탕 · 진행 막대를 스크롤 자리에 맞춰 그대로(transform, 상태 갱신 없이)
  const follow = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const left = el.scrollLeft;
    // «동작 줄이기» 면 사진은 틀에 맞춘 한 장으로 멈춘다(CSS .ht-photo) — 옮기지 않는다
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const firstCol = pages.map((_, i) => colRefs.current[cols.findIndex(c => c.pi === i)]);
    // 읽기를 먼저 모두 하고 쓰기는 끝에 몰아서 — 쓰고 읽기를 번갈아 하면 장면마다 레이아웃을 쪽 수만큼 다시 잰다
    // 쪽마다: 그 쪽을 넘기는 진행(0~1)만큼 사진을 (사진 폭 − 틀 폭) 안에서 옮긴다. 쪽이 한 화면이면(PC) 움직일 거리 0
    const moves = pages.flatMap((_, i): { img: HTMLImageElement; x: number | null }[] => {
      const frame = frameRefs.current[i];
      const img = frame?.querySelector('img');
      const mine = colRefs.current.filter((_, j) => cols[j]?.pi === i) as HTMLElement[];
      if (!frame || !img || !mine.length) return [];
      if (still) return [{ img, x: null }];
      const start = posOf(mine[0]);
      const travel = mine.reduce((w, c) => w + c.offsetWidth, 0) - el.clientWidth;
      const t = travel > 1 ? Math.min(1, Math.max(0, (left - start) / travel)) : 0;
      return [{ img, x: -t * Math.max(0, img.offsetWidth - frame.clientWidth) }];
    });
    const fill = (left + el.clientWidth) / el.scrollWidth;
    const starts = firstCol.map(c => (c ? posOf(c) : 0));
    let k = 0;
    while (k + 1 < starts.length && starts[k + 1] <= left + 1) k++;
    const span = k + 1 < starts.length ? starts[k + 1] - starts[k] : 1;
    const f = k + 1 < starts.length ? Math.min(1, Math.max(0, (left - starts[k]) / span)) : 0;
    const a = pillRefs.current[k];
    const b = pillRefs.current[Math.min(k + 1, pages.length - 1)];
    const pill =
      a && b ? { x: a.offsetLeft + (b.offsetLeft - a.offsetLeft) * f, w: a.offsetWidth } : null;
    // 쓰기
    for (const m of moves) m.img.style.transform = m.x === null ? '' : `translateX(${m.x}px)`;
    if (bar.current) bar.current.style.transform = `scaleX(${fill})`;
    if (pill && indicator.current && indicatorText.current) {
      const { x } = pill;
      indicator.current.style.transform = `translateX(${x}px)`;
      indicator.current.style.width = `${pill.w}px`;
      // 안의 흰 글자 줄은 거꾸로 옮겨 제자리에 둔다 → 파란 바탕이 지나가는 만큼만 흰 글자가 보인다
      indicatorText.current.style.transform = `translateX(${-x}px)`;
    }
  }, [pages, cols]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let raf = 0;
    let idle = 0;
    const settle = (roll = true) => {
      if (sliding.current) return; // 미끄러지는 중의 scrollend 는 무시 — 끝나면 done 이 부른다
      pending.current = null;
      land(viewNow(), roll);
    };
    const onEnd = () => settle();
    // 손으로 밀 때: snap 자리가 정해지는 순간(지원 브라우저 — Chrome 129+). 없으면 멈춘 뒤 settle
    const onSnap = (e: Event) => {
      const t = (e as Event & { snapTargetInline?: Element | null }).snapTargetInline;
      if (pending.current !== null || !(t instanceof HTMLElement)) return;
      land(viewAt(Math.min(posOf(t), el.scrollWidth - el.clientWidth)));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(() => ((raf = 0), follow()));
      // scrollend 가 없는 브라우저 대비 — 멈춘 뒤 150ms
      clearTimeout(idle);
      idle = window.setTimeout(settle, 150);
    };
    // 손으로 밀기 시작하면 미끄러짐을 멈추고 snap 을 돌려준다. 가던 목표 · 미리 바꾼 구간도 버리고 멈춘 뒤 지금 자리로 다시 맞춘다
    // (탭만 하고 끌지 않으면 scroll 이 없어 settle 이 안 불린다 — 숫자는 목표 쪽, 줄은 두 자리 사이에 남던 것)
    const grab = (e?: PointerEvent) => {
      // 마우스로는 줄을 끌어 넘길 수 없다 — 미끄러지는 중 글을 눌렀다고 끊지 않는다
      if (!sliding.current || e?.pointerType === 'mouse') return;
      sliding.current();
      sliding.current = null;
      pending.current = null;
      el.style.scrollSnapType = '';
      clearTimeout(idle);
      idle = window.setTimeout(settle, 150);
    };
    // 휠은 가로로 미는 것만(세로로 페이지를 내리는 것은 넘기기를 끊지 않는다)
    const onWheel = (e: WheelEvent) => {
      // Lenis 와 같은 판정(가로가 같거나 크면 가로)
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) grab();
    };
    const onResize = () => {
      follow();
      settle(false);
    };
    follow();
    settle(false);
    const liveOn = requestAnimationFrame(() => setLive(true));
    el.addEventListener('scroll', on, { passive: true });
    el.addEventListener('scrollend', onEnd);
    el.addEventListener('scrollsnapchanging', onSnap);
    el.addEventListener('pointerdown', grab);
    el.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      el.removeEventListener('scroll', on);
      el.removeEventListener('scrollend', onEnd);
      el.removeEventListener('scrollsnapchanging', onSnap);
      el.removeEventListener('pointerdown', grab);
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(liveOn);
      // 미끄러지는 중에 값이 바뀌면(미리보기) snap 이 꺼진 채 남지 않게
      if (sliding.current) {
        sliding.current();
        el.style.scrollSnapType = '';
      }
      sliding.current = null;
      if (raf) cancelAnimationFrame(raf);
      clearTimeout(idle);
    };
  }, [follow, viewNow, viewAt, land]);

  // 지금 폭에서 snap 이 걸린 단들 = 넘어설 자리
  const stops = () =>
    colRefs.current.flatMap((c, i) =>
      c && getComputedStyle(c).scrollSnapAlign.trim() !== 'none' ? [i] : []
    );

  // 단이 멈추는 자리 — 끝 쪽은 넘길 수 있는 끝(scrollWidth − clientWidth)으로 당겨진다(scroll-snap 도 그렇게 선다)
  const spotOf = (c: HTMLElement) => {
    const el = scroller.current!;
    return Math.round(Math.min(posOf(c), el.scrollWidth - el.clientWidth));
  };

  const goTo = useCallback(
    (left: number) => {
      const el = scroller.current;
      if (!el) return;
      pending.current = left;
      land(viewAt(left));
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // 미끄러지는 중에 또 눌렀는가(연타) — 엔진이 곡선을 고른다
      const moving = sliding.current !== null;
      sliding.current?.();
      sliding.current = null;
      if (reduce) {
        el.style.scrollSnapType = '';
        el.scrollLeft = left;
      } else {
        // 미끄러지는 동안 snap 은 끈다(매 장면 자리를 snap 이 되돌리지 않게)
        el.style.scrollSnapType = 'none';
        // 멈추기를 먼저 걸어 둔다 — done 이 곧바로 불려도(이미 그 자리) 정상 끝으로 처리되게
        let cancel = () => {};
        const stop = () => cancel();
        sliding.current = stop;
        cancel = slide(el, left, {
          moving,
          done: () => {
            if (sliding.current !== stop) return; // 앞의 미끄러짐이 늦게 끝난 것
            sliding.current = null;
            el.style.scrollSnapType = '';
            pending.current = null;
            land(viewAt(el.scrollLeft));
          },
        });
      }
      // 긴 단을 읽다 내려와 있으면 연혁 머리(구간 · 화살표)로 올려 준다. 부드러운 스크롤(Lenis)이 붙어 있으면 그것으로 — 브라우저
      // 스크롤이 Lenis 의 다음 장면에 덮이지 않게(헤더 보정은 html 의 scroll-padding 하나로)
      // 고정 헤더 보정은 html 의 scroll-padding 하나(globals.css — 단일 기준)
      const head = root.current;
      const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      if (head && el.getBoundingClientRect().top < pad) {
        const lenis = getSmoothScroller();
        if (lenis) lenis.scrollTo(head, { immediate: reduce });
        else {
          // 자기 창만(scrollIntoView 는 관리자 미리보기 틀 밖 화면까지 움직인다)
          window.scrollTo({
            top: head.getBoundingClientRect().top + window.scrollY - pad,
            behavior: reduce ? 'auto' : 'smooth',
          });
        }
      }
    },
    [land, viewAt]
  );
  const goCol = (i: number) => {
    const col = colRefs.current[i];
    if (col) goTo(spotOf(col));
  };

  // 다음 · 이전 — 단 번호가 아니라 멈추는 자리의 실제 위치로 고른다(끝 쪽의 자리는 끝으로 당겨져 단 번호와 어긋난다)
  const step = (d: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    const spots = [
      ...new Set(
        stops().flatMap(i => {
          const c = colRefs.current[i];
          return c ? [spotOf(c)] : [];
        })
      ),
    ].sort((a, b) => a - b);
    if (!spots.length) return;
    const at = pending.current ?? el.scrollLeft;
    // 지금 자리 = 지금 위치보다 앞이거나 같은 마지막 자리. 두 자리 사이(밀다 만 곳)에서 «이전» 이면 그 자리로
    let k = 0;
    for (let j = 0; j < spots.length; j++) if (spots[j] <= at + 1) k = j;
    const target = d > 0 ? k + 1 : at > spots[k] + 1 ? k : k - 1;
    if (target >= 0 && target < spots.length) goTo(spots[target]);
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    step(e.key === 'ArrowRight' ? 1 : -1);
  };

  if (!cols.length) return null;
  // 값이 줄어(미리보기에서 쪽 · 해를 뺄 때) 지난 자리가 넘치면 끝으로
  const from = Math.min(view.from, cols.length - 1);
  const to = Math.min(Math.max(view.to, from), cols.length - 1);
  const pi = cols[from].pi;
  const range = historyRange([...cols[from].years, ...cols[to].years]);
  const era = pages[pi].era;

  const arrow = (d: 1 | -1) => {
    // 끝에 닿아도 disabled 로 꺼지 않는다 — 키보드로 누르던 포커스가 몸통으로 빠지지 않게(aria-disabled · 누르면 아무 일 없음)
    const disabled = d < 0 ? from === 0 : to === cols.length - 1;
    return (
      <button
        type="button"
        onClick={() => !disabled && step(d)}
        aria-disabled={disabled || undefined}
        aria-label={d < 0 ? '이전' : '다음'}
        className="border-b1-border text-b1-text not-aria-disabled:hover:bg-b1-accent-soft bg-b1-bg focus-visible:outline-b1-accent flex size-11 items-center justify-center rounded-full border transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 aria-disabled:cursor-default aria-disabled:opacity-30 md:size-12"
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className={cn('size-5', d < 0 && 'rotate-180')}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M9 6l6 6-6 6" />
        </svg>
      </button>
    );
  };

  return (
    <div ref={root}>
      <style>{ROLL_CSS}</style>

      {/* 구간 · 쪽 목록 · 화살표 — 붙지 않는다(2026-12-17 사용자: 사진 위 머리가 붙어 따라오는 건 이상하다) */}
      <div className="pb-3">
        <div className="flex items-center justify-between gap-4">
          <div className={cn('min-w-0', !live && 'invisible')}>
            {/* 시대(벽 사진 위의 «1979–2000년대») — 쪽에 적었을 때만. 시대가 바뀌면 같이 굴러 바뀐다 */}
            {era && (
              <p
                data-preview-spot="history-era"
                className="text-b1-sub text-caption md:text-body-sm font-semibold tabular-nums"
              >
                <Roll text={era} dir={dir} animate={animate} />
              </p>
            )}
            <p className="text-b1-text text-h3 md:text-h2 font-black italic tabular-nums">
              <Roll text={range} dir={dir} animate={animate} />
            </p>
          </div>
          <p aria-live={live ? 'polite' : 'off'} className="sr-only">
            {/* 낭독은 «1979년부터 1988년» 꼴로(«—» 를 «대시» 로 읽지 않게) */}
            {[era, range]
              .filter(Boolean)
              .map(t =>
                t.replace(/^(\d{4}) — (\d{4})$/, '$1년부터 $2년').replace(/^(\d{4})$/, '$1년')
              )
              .join(' 중 ')}
          </p>
          <div className="flex items-center gap-4">
            {pages.length > 1 && (
              <nav aria-label="연도 바로가기" className="relative hidden gap-1 xl:flex">
                {pages.map((p, i) => (
                  <button
                    key={i}
                    ref={el => {
                      pillRefs.current[i] = el;
                    }}
                    type="button"
                    onClick={() => goCol(cols.findIndex(c => c.pi === i))}
                    aria-current={i === pi ? 'true' : undefined}
                    className="text-label text-b1-sub hover:text-b1-text focus-visible:outline-b1-accent min-h-11 rounded-full px-3 font-semibold tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    {p.years[0].year}
                  </button>
                ))}
                {/* 파란 바탕 하나 — 넘기는 만큼 같이 미끄러진다(follow). 안에 같은 자리의 흰 글자 줄을 깔아
                    바탕이 덮은 부분만 흰 글자로(글자 색을 중간에 바꾸지 않는다). 누르기는 아래 버튼이 받는다 */}
                <span
                  ref={indicator}
                  aria-hidden
                  className={cn(
                    'bg-b1-accent pointer-events-none absolute top-0 left-0 h-full overflow-hidden rounded-full',
                    !live && 'opacity-0'
                  )}
                >
                  <span ref={indicatorText} className="absolute top-0 left-0 flex h-full gap-1">
                    {pages.map((p, i) => (
                      <span
                        key={i}
                        className="text-label text-b1-bg flex min-h-11 items-center px-3 font-semibold tabular-nums"
                      >
                        {p.years[0].year}
                      </span>
                    ))}
                  </span>
                </span>
              </nav>
            )}
            <div className="flex gap-2">
              {arrow(-1)}
              {arrow(1)}
            </div>
          </div>
        </div>
        {/* 진행 — 휴대폰 · 태블릿은 쪽 목록 대신 */}
        <div aria-hidden className="bg-b1-border mt-3 h-1 overflow-hidden rounded-full xl:hidden">
          <div ref={bar} className={cn('bg-b1-accent h-full origin-left', !live && 'opacity-0')} />
        </div>
      </div>

      <div
        ref={scroller}
        tabIndex={0}
        role="region"
        aria-label="연혁 — 화살표 키로 넘기기"
        // 옆으로 미는 휠은 브라우저에(부드러운 스크롤 Lenis 가 세로가 조금 섞인 가로 밀기를 막지 않게). 세로 휠은 그대로 페이지
        data-lenis-prevent-horizontal
        onKeyDown={onKey}
        className="ht-wall focus-visible:outline-b1-accent relative mt-3 snap-x snap-mandatory overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {/* 쪽 묶음 — 폭: 휴대폰 n×100% · 태블릿 n×50% · PC 100%(보이는 폭 기준). 단은 묶음 폭의 1/n */}
        <div className="flex">
          {pages.map((p, pi) => {
            const pc = historyColumns(p.years);
            const base = cols.findIndex(c => c.pi === pi);
            return (
              // 쪽 — 이름 있는 묶음(group). 영역(section)이면 화면 읽기의 영역 목록이 쪽 수만큼 늘어난다
              <div
                role="group"
                key={pi}
                data-preview-target={`history-${pi + 1}`}
                aria-label={historyRange(p.years)}
                style={{ ['--n' as string]: pc.length }}
                // 넘친 사진(태블릿의 한 단 쪽 — 사진은 늘 줄 폭)은 쪽 안에서 자른다. clip 은 스크롤 상자를 만들지 않아 사진의 sticky 는
                // 그대로 넘기는 줄 기준이고, 잘린 만큼 줄의 끝이 비지 않는다
                className="flex w-[calc(var(--n)*100%)] shrink-0 flex-col overflow-x-clip md:w-[calc(var(--n)*50%)] xl:w-full"
              >
                {/* 사진 — 보이는 폭만큼, 쪽 안에서는 왼쪽에 붙어 제자리(sticky)에서 천천히 옮겨 간다. 쪽 끝에 닿으면 다음 쪽
                    사진에 밀려 나간다. 틀은 휴대폰 4:3 · 태블릿 16:9 · PC 12:5, 사진은 틀 높이에 맞춘 제 비율 그대로 — 넘치는 폭을
                    옮겨 보인다. 사진이 없는 쪽은 빈 바탕 */}
                <div
                  ref={el => {
                    frameRefs.current[pi] = el;
                  }}
                  data-preview-spot={`history-${pi + 1}-photo`}
                  className="bg-b1-accent-soft sticky left-0 aspect-[4/3] w-[calc(100%/var(--n))] self-start overflow-hidden md:aspect-[16/9] md:w-[calc(200%/var(--n))] xl:aspect-[12/5] xl:w-full"
                >
                  {p.photo && (
                    <Photo
                      src={p.photo}
                      // 설명을 비웠으면 그 쪽의 구간으로(장식 그림으로 읽히지 않게)
                      alt={p.alt || `${historyRange(p.years)} 연혁 사진`}
                      sizes="(min-width: 1320px) 1320px, 200vw"
                      placeholder={'blurDataURL' in p.photo ? 'blur' : 'empty'}
                      priority={pi === 0}
                      className="ht-photo h-full w-auto max-w-none min-w-full object-cover"
                    />
                  )}
                </div>
                <ol role="list" className="mt-8 flex">
                  {pc.map((years, ci) => {
                    const i = base + ci;
                    return (
                      <li
                        key={ci}
                        ref={el => {
                          colRefs.current[i] = el;
                        }}
                        data-preview-spot={`history-${pi + 1}-col-${ci + 1}`}
                        className={cn(
                          'w-[calc(100%/var(--n))] shrink-0 snap-start snap-always',
                          // 넘어설 자리: 휴대폰 모든 단 · 태블릿 쪽 안에서 두 단마다(쪽의 첫 단은 늘 — 단 수가 홀수인
                          // 쪽 끝에서는 한 단만 넘어간다) · PC 쪽의 첫 단
                          ci % 2 ? 'md:snap-align-none' : 'md:snap-start',
                          ci === 0 ? 'xl:snap-start' : 'xl:snap-align-none'
                        )}
                      >
                        {/* 벽의 선 — 단마다 파랑 · 회색 번갈아, 단 머리에 점. 단끼리 이어져 한 줄 */}
                        <div aria-hidden className="relative mb-6 h-3">
                          <span
                            className={cn(
                              'absolute inset-0',
                              i % 2 ? 'bg-b1-muted' : 'bg-b1-accent'
                            )}
                          />
                          <span className="bg-b1-bg ring-b1-muted absolute top-1/2 left-0.5 size-5 -translate-y-1/2 rounded-full ring-2" />
                        </div>
                        <div className="space-y-7 pr-6">
                          {years.map((y, k) => (
                            <div key={k}>
                              <h2
                                className={cn(
                                  'text-h1 leading-none font-black italic tabular-nums',
                                  (i + k) % 2 ? 'text-b1-sub' : 'text-b1-accent'
                                )}
                              >
                                {y.year}
                              </h2>
                              <ul
                                role="list"
                                className="mt-3 grid grid-cols-[minmax(4.25rem,max-content)_1fr] gap-x-3 gap-y-1.5"
                              >
                                {y.entries.map((e, j) => (
                                  <li key={j} className="contents">
                                    <span className="text-b1-text text-body-sm pr-1 font-bold whitespace-nowrap italic tabular-nums">
                                      {e.date}
                                    </span>
                                    <div>
                                      <p className="text-b1-text text-body-sm break-words">
                                        {e.text}
                                      </p>
                                      {e.note && (
                                        <p className="text-b1-sub text-caption mt-0.5 break-words whitespace-pre-line">
                                          {e.note}
                                        </p>
                                      )}
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
