'use client';

import { setSmoothScroller } from '@/shared/lib/smoothScroll';
import { ReactLenis, useLenis } from 'lenis/react';
import { useEffect } from 'react';

/**
 * 데스크톱 휠을 매 프레임 lerp 로 보간해 관성 스크롤(스무딩)을 준다. 휠 한 틱마다 ~100px 점프하는 «뚝뚝» 끊김을 없앤다.
 * 같은 페이지 해시 링크(#worship)는 Lenis anchors 가 아니라 useSmoothAnchors 가 이 인스턴스로 옮긴다 — anchors 는 브라우저의
 * 해시 이동을 막지 않아 Next 기록 상태가 빠진 항목이 생겼다(«뒤로» 가 화면을 되돌리지 못함). 고정 헤더 보정은 Lenis scrollTo 가
 * scroll-padding-top · 대상의 scroll-margin-top 을 직접 읽는다(offset 을 또 주면 두 번 빠진다).
 * 스크롤 위치 복원은 Lenis 가 붙을 때 지금(복원된) 위치에서 시작하므로 그대로 유지된다.
 * root 라 페이지를 감싸지 않는다 — 화면들은 shared/lib/smoothScroll 로 이 인스턴스를 받는다(라이브러리를 직접 가져오지 않게).
 * _provider 가 마우스 기기 · 동작 줄이기가 아닐 때만 늦게 불러온다(터치는 OS 관성, 동작 줄이기는 네이티브 스크롤).
 */
export default function SmoothScroll() {
  const lenis = useLenis();
  useEffect(() => {
    setSmoothScroller(lenis ?? null);
    return () => setSmoothScroller(null);
  }, [lenis]);
  // 휠 관성으로 미끄러지는 중에 링크(또는 링크 역할 요소 — 다음세대 별자리)를 누르면 그 자리에서 관성을 끊는다. 안 끊으면 Next 가 새 페이지를
  // 맨 위로 올린 뒤에도 Lenis 가 남은 관성을 이어 가며 옛 위치(새 페이지가 짧으면 그 끝)로 다시 끌어내린다(2026-12-15 사용자 — 운영에서 재현).
  // 잡는 단계(capture)에서 — 링크의 이동 · 같은 페이지 해시 이동(useSmoothAnchors)보다 먼저.
  useEffect(() => {
    if (!lenis) return;
    const onClick = (e: MouseEvent) => {
      if (!lenis.isScrolling) return;
      if (!(e.target instanceof Element) || !e.target.closest('a[href], [role="link"]')) return;
      lenis.stop();
      lenis.start();
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [lenis]);
  return (
    <ReactLenis root options={{ lerp: 0.1, smoothWheel: true, syncTouch: false, anchors: false }} />
  );
}
