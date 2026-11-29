'use client';

import { useEffect, useState, type RefObject } from 'react';

/**
 * 요소가 지금 화면 안(rootMargin 만큼 넓혀)에 있는지 — 들어오면 true, 나가면 다시 false.
 * 보이는 동안만 돌릴 반복 애니메이션 · 영상 재생 · 캔버스 그리기를 멈추고 켤 때 쓴다(한 번 들어오면 유지하는 것은 useNearViewport).
 * 서버 · 첫 렌더는 false(하이드레이션 일치). 판단은 마운트 뒤 effect 에서.
 */
export const useInViewport = <T extends Element>(
  ref: RefObject<T | null>,
  rootMargin = '0px'
): boolean => {
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      entries => {
        const last = entries[entries.length - 1];
        if (last) setInView(last.isIntersecting);
      },
      { rootMargin }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin]);

  return inView;
};
