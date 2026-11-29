'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * 자기장 근접 선택 훅. 컨테이너 위 포인터의 **가장 가까운 점**을 active로 잡고,
 * 커서 추종 글로우 + 층별 시차를 rAF로 구동(리렌더는 active 변동 시에만). 시차는 컨테이너 안 `[data-depth="N"]` 층마다
 * transform 을 직접 쓴다 — 예전엔 컨테이너에 CSS 변수(--px/--py)를 써서, 상속되는 변수라 별 수백 개 전부의 스타일을 매 프레임
 * 다시 계산했다(2026-11-29).
 * `frozen()` 이 true면 active를 갱신하지 않음 → **클릭 커밋(잠금) 시 포커스 가로챔 방지**.
 */
export function useMagnetic(
  positions: { x: number; y: number }[],
  opts?: {
    frozen?: () => boolean;
    lineRef?: { current: SVGLineElement | null };
    /** 선의 별 끝점이 가리킬 별 레이어의 시차 계수(px). 그 층의 data-depth 와 같게 주면 정렬됨. */
    lineFactor?: number;
  }
) {
  const ref = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef(0);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // 시차 층 — 깊이(px)만큼 커서 쪽으로 움직인다. 층은 처음 그린 뒤 바뀌지 않으므로 한 번만 찾는다. 처음부터 0 으로 써 두어
    // 합성 레이어로 올려 둔다 — 첫 마우스 진입 때 층 8개(큰 blur 포함)가 한꺼번에 올라가며 끊기지 않게(예전 CSS 변수 방식과 같다).
    const layers = Array.from(el.querySelectorAll<HTMLElement>('[data-depth]')).map(
      n => [n, Number(n.dataset.depth) || 0] as const
    );
    for (const [node] of layers) node.style.transform = 'translate3d(0px, 0px, 0)';
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    const tick = () => {
      raf = 0;
      cx += (tx - cx) * 0.2;
      cy += (ty - cy) * 0.2;
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      const nx = cx / w - 0.5;
      const ny = cy / h - 0.5;
      // 동작 줄이기면 층은 움직이지 않는다(글로우 · 선은 커서를 따라간다)
      if (!reduce)
        for (const [node, f] of layers)
          node.style.transform = `translate3d(${(nx * f).toFixed(2)}px, ${(ny * f).toFixed(2)}px, 0)`;
      if (glowRef.current)
        glowRef.current.style.transform = `translate(${cx - 90}px, ${cy - 90}px)`;
      const ln = opts?.lineRef?.current;
      if (ln) {
        // 별 끝점은 별 레이어 시차(lineFactor)만큼 보정해 별 중심과 정확히 연결
        // 동작 줄이기면 층이 움직이지 않으므로 보정하지 않는다(별 중심 그대로)
        const f = reduce ? 0 : (opts?.lineFactor ?? 0);
        const ox = (((cx / w - 0.5) * f) / w) * 100;
        const oy = (((cy / h - 0.5) * f) / h) * 100;
        ln.setAttribute('x1', ((cx / w) * 100).toFixed(2));
        ln.setAttribute('y1', ((cy / h) * 100).toFixed(2));
        ln.setAttribute('x2', (positions[activeRef.current].x + ox).toFixed(2));
        ln.setAttribute('y2', (positions[activeRef.current].y + oy).toFixed(2));
      }
      if (Math.abs(tx - cx) > 0.3 || Math.abs(ty - cy) > 0.3) raf = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      tx = e.clientX - r.left;
      ty = e.clientY - r.top;
      if (glowRef.current) glowRef.current.style.opacity = '1';
      if (opts?.lineRef?.current) opts.lineRef.current.style.opacity = '1';
      if (!opts?.frozen?.()) {
        const mx = (tx / r.width) * 100;
        const my = (ty / r.height) * 100;
        let best = 0;
        let bd = 1e9;
        for (let i = 0; i < positions.length; i++) {
          const dx = positions[i].x - mx;
          const dy = positions[i].y - my;
          const d = dx * dx + dy * dy;
          if (d < bd) {
            bd = d;
            best = i;
          }
        }
        if (best !== activeRef.current) {
          activeRef.current = best;
          setActive(best);
        }
      }
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const leave = () => {
      if (glowRef.current) glowRef.current.style.opacity = '0';
      if (opts?.lineRef?.current) opts.lineRef.current.style.opacity = '0';
    };
    el.addEventListener('pointermove', move, { passive: true });
    el.addEventListener('pointerdown', move, { passive: true });
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerdown', move);
      el.removeEventListener('pointerleave', leave);
      if (raf) cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (i: number) => {
    activeRef.current = i;
    setActive(i);
  };
  return { ref, glowRef, active, set };
}
