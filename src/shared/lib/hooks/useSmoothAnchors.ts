'use client';

import { useEffect } from 'react';

import { getSmoothScroller } from '../smoothScroll';

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';

/**
 * 같은 페이지의 해시 링크(#worship · 라이브 알림 띠)를 이 사이트 방식으로 옮긴다 — 모든 기기에서.
 * 브라우저가 직접 해시 이동을 하면 Next 의 기록 상태(history.state)가 빠진 항목이 생겨, 다른 페이지로 갔다가 «뒤로» 를
 * 눌러도 주소만 바뀌고 화면이 돌아오지 않는다 — 그래서 기본 동작을 막고 지금 상태를 이어 기록을 남긴다(pushState).
 * 옮기기: 부드러운 스크롤(Lenis, 마우스 기기)이 붙어 있으면 그것으로, 아니면 scrollIntoView — 동작 줄이기면 바로.
 * 고정 헤더 보정은 scroll-padding-top(globals.css) · 대상의 scroll-margin-top 을 둘 다 읽는다.
 * 키보드 · 낭독기 위치도 대상으로 옮긴다(포커스를 받지 못하는 대상은 tabindex=-1).
 * CSS scroll-behavior:smooth 를 쓰지 않는 까닭 — 페이지 이동 · 스크롤 복원까지 애니메이션이 된다.
 * 다른 페이지 · 대상이 없는 해시 · 새 탭(수정 키)은 브라우저 기본 동작 그대로.
 */
export const useSmoothAnchors = (reduced: boolean) => {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
        return;
      const a = (e.target as Element | null)?.closest?.('a[href]');
      if (!(a instanceof HTMLAnchorElement) || a.target === '_blank') return;
      const url = new URL(a.href);
      const samePage =
        url.origin === location.origin &&
        url.pathname === location.pathname &&
        url.search === location.search;
      if (!url.hash || !samePage) return;
      const el = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!el) return;
      e.preventDefault();
      if (location.hash !== url.hash) history.pushState(history.state, '', url.hash);
      const scroller = getSmoothScroller();
      if (scroller && !reduced) scroller.scrollTo(el);
      else el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      // 포커스를 받지 못하는 대상은 tabindex=-1 — 표시(data-anchor-target)로 이 자리만 테두리를 그리지 않는다(globals.css)
      if (!el.matches(FOCUSABLE)) {
        el.setAttribute('tabindex', '-1');
        el.setAttribute('data-anchor-target', '');
      }
      el.focus({ preventScroll: true });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [reduced]);
};
