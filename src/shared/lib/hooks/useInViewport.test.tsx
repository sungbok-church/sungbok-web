import { act, renderHook } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useInViewport } from './useInViewport';

type Cb = (entries: { isIntersecting: boolean }[]) => void;
let lastCb: Cb | null = null;
let lastOpts: IntersectionObserverInit | undefined;
const disconnect = vi.fn();

class IOMock {
  constructor(cb: Cb, opts?: IntersectionObserverInit) {
    lastCb = cb;
    lastOpts = opts;
  }
  observe() {}
  unobserve() {}
  disconnect = disconnect;
}

const setup = (margin?: string) =>
  renderHook(() => {
    const ref = useRef<HTMLDivElement>(document.createElement('div'));
    return useInViewport(ref, margin);
  });

beforeEach(() => {
  lastCb = null;
  disconnect.mockReset();
  vi.stubGlobal('IntersectionObserver', IOMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('useInViewport', () => {
  it('화면에 들어오면 true, 나가면 다시 false — 보이는 동안만 돌릴 애니메이션 · 재생에 쓴다', () => {
    const { result } = setup();
    expect(result.current).toBe(false);
    act(() => lastCb!([{ isIntersecting: true }]));
    expect(result.current).toBe(true);
    act(() => lastCb!([{ isIntersecting: false }]));
    expect(result.current).toBe(false);
    act(() => lastCb!([{ isIntersecting: true }]));
    expect(result.current).toBe(true);
    expect(disconnect).not.toHaveBeenCalled();
  });

  it('여백(rootMargin)을 넘기고, 언마운트하면 관찰을 끊는다', () => {
    const { unmount } = setup('10% 0px');
    expect(lastOpts?.rootMargin).toBe('10% 0px');
    unmount();
    expect(disconnect).toHaveBeenCalled();
  });
});
