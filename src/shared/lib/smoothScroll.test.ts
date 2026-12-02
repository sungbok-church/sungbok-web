import { describe, expect, it, vi } from 'vitest';

import { getSmoothScroller, setSmoothScroller } from './smoothScroll';

describe('getSmoothScroller — 붙어 있는 부드러운 스크롤(Lenis)', () => {
  it('없으면 null(기본 스크롤로), 붙으면 그 인스턴스 — 떨어지면 다시 null', () => {
    expect(getSmoothScroller()).toBeNull();
    const scroller = { scrollTo: vi.fn(), resize: vi.fn() };
    setSmoothScroller(scroller);
    expect(getSmoothScroller()).toBe(scroller);
    setSmoothScroller(null);
    expect(getSmoothScroller()).toBeNull();
  });
});
