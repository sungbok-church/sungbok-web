import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setSmoothScroller } from '../smoothScroll';
import { useSmoothAnchors } from './useSmoothAnchors';

// 같은 페이지 해시 링크(#worship · 라이브 알림 띠)는 이 훅이 맡는다 — 브라우저가 직접 해시 이동을 하면 Next 의 기록 상태가
// 빠진 항목이 생겨 다른 페이지에서 «뒤로» 를 눌러도 화면이 돌아오지 않는다.
describe('useSmoothAnchors', () => {
  let target: HTMLElement;
  const scrollIntoView = vi.fn();
  const click = (href: string, init: MouseEventInit = {}) => {
    const a = document.createElement('a');
    a.href = href;
    document.body.append(a);
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
    a.dispatchEvent(ev);
    a.remove();
    return ev;
  };

  beforeEach(() => {
    target = document.createElement('section');
    target.id = 'worship';
    target.scrollIntoView = scrollIntoView;
    document.body.append(target);
    window.history.replaceState({ __NA: true, tree: 't' }, '', '/');
  });
  afterEach(() => {
    target.remove();
    scrollIntoView.mockReset();
    setSmoothScroller(null);
  });

  it('부드럽게 옮기고, 주소에 해시를 남기되 Next 의 기록 상태를 그대로 잇는다', () => {
    renderHook(() => useSmoothAnchors(false));
    const ev = click('/#worship');
    expect(ev.defaultPrevented).toBe(true);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(window.location.hash).toBe('#worship');
    expect(window.history.state).toEqual({ __NA: true, tree: 't' });
  });

  it('동작 줄이기면 바로 옮긴다', () => {
    renderHook(() => useSmoothAnchors(true));
    click('/#worship');
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
  });

  it('부드러운 스크롤(Lenis)이 붙어 있으면 그것으로 옮긴다(헤더 보정은 Lenis 가 읽는다)', () => {
    const scroller = { scrollTo: vi.fn(), resize: vi.fn() };
    setSmoothScroller(scroller);
    renderHook(() => useSmoothAnchors(false));
    click('/#worship');
    expect(scroller.scrollTo).toHaveBeenCalledWith(target);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('키보드 · 낭독기 위치도 옮긴다 — 포커스를 받지 못하는 대상은 tabindex=-1 을 붙여', () => {
    renderHook(() => useSmoothAnchors(false));
    click('/#worship');
    expect(target.getAttribute('tabindex')).toBe('-1');
    expect(target.hasAttribute('data-anchor-target')).toBe(true);
    expect(document.activeElement).toBe(target);
  });

  it('다른 페이지 · 대상이 없는 해시 · 새 탭(수정 키)은 브라우저 기본 동작 그대로', () => {
    renderHook(() => useSmoothAnchors(false));
    expect(click('/about#worship').defaultPrevented).toBe(false);
    expect(click('/?tab=1#worship').defaultPrevented).toBe(false);
    expect(click('/#nothing').defaultPrevented).toBe(false);
    expect(click('/#worship', { metaKey: true }).defaultPrevented).toBe(false);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
