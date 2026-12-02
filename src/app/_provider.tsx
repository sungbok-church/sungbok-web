'use client';

import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useMediaQuery } from '@/shared/lib/hooks/useMediaQuery';
import { usePrefersReducedMotion } from '@/shared/lib/hooks/usePrefersReducedMotion';
import { useSmoothAnchors } from '@/shared/lib/hooks/useSmoothAnchors';
import { scrollbarWidth } from '@/shared/lib/scrollbarWidth';
import dynamic from 'next/dynamic';
import { useEffect, useState, type PropsWithChildren } from 'react';

// 부드러운 스크롤(Lenis) — 마우스 기기에서만 쓰므로 그때만 받는다(폰 · 태블릿은 받지 않는다, 2026-12-02 최적화 R3).
const SmoothScroll = dynamic(() => import('./_smoothScroll'), { ssr: false });

export const AppProvider = ({ children }: PropsWithChildren) => {
  // QueryClient 는 컴포넌트 안에서 만든다 — 서버는 그릴 때마다 새로, 브라우저는 탭당 하나.
  // 모듈 스코프에 두면 서버 프로세스 전체가 한 캐시를 공유한다. 서버가 그리는 동안에는 쿼리를 돌리지 않는다 —
  // react-query 는 브라우저에 붙은 뒤에만 쓴다(서버 데이터는 props 로 넘긴다, ADR 0024).
  // 실패한 쿼리는 여기 한곳에서 기록한다 — 화면엔 실패 문구만 보이므로 원인은 콘솔에 남긴다.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({
          onError: (error, query) => console.error('[query]', query.queryKey, error),
        }),
      })
  );
  // 부드러운 스크롤은 마우스 · 트랙패드 기기에서만(터치는 OS 관성 그대로 — 예전에도 syncTouch:false 라 하는 일이 없었다),
  // «동작 줄이기» 면 붙이지 않는다(네이티브 스크롤 — 예전에도 smoothWheel · anchors 를 껐다). 페이지를 감싸지 않는 형제라
  // 붙고 떨어져도 화면 트리는 다시 그려지지 않는다. 첫 렌더(서버 · 하이드레이션)는 둘 다 false — 붙은 뒤 판단한다.
  const finePointer = useMediaQuery('(pointer: fine)');
  const reduced = usePrefersReducedMotion();
  // 같은 페이지 해시 링크(#worship · 라이브 알림 띠)는 모든 기기에서 이 훅이 옮긴다 — Lenis 가 있으면 Lenis 로, 터치는
  // 부드럽게, 동작 줄이기면 바로. 브라우저가 직접 옮기면 «뒤로» 가 화면을 되돌리지 못하는 기록이 생긴다(useSmoothAnchors)
  useSmoothAnchors(reduced);

  // 화면 끝까지 꽉 채우는 연출(calc(100vw - var(--sbw)))이 스크롤바 폭만큼 넘치지 않게 --sbw 를 둔다.
  // 스크롤바는 페이지 길이에 따라 생기고 없어지므로 크기 변화마다 다시 잰다.
  useEffect(() => {
    const root = document.documentElement;
    const sync = () =>
      root.style.setProperty('--sbw', `${scrollbarWidth(window.innerWidth, root.clientWidth)}px`);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(document.body);
    window.addEventListener('resize', sync);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', sync);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {finePointer && !reduced && <SmoothScroll />}
    </QueryClientProvider>
  );
};
