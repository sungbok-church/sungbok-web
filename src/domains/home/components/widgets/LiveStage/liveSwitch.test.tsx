// 설교 · 로딩 화면에서 라이브로 바뀔 때 라이브 무대에 화면 관찰이 붙는지 — useNearViewport 를 목으로 바꾸지 않고(진짜 훅)
// IntersectionObserver 만 바꿔 본다. 예전에는 관찰을 마운트 때 한 번만 붙여, 그때 없던 라이브 무대엔 끝내 안 붙었다(플레이어가 안 생김).
import { act, cleanup, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { state, createPlayer } = vi.hoisted(() => ({
  state: { feed: null as null | Record<string, unknown> },
  createPlayer: vi.fn(() => () => {}),
}));
vi.mock('@/domains/home/api/useHomeVideoFeed', () => ({ useHomeVideoFeed: () => state.feed }));
vi.mock('@/shared/lib/youtubePlayer', async importOriginal => ({
  ...(await importOriginal<typeof import('@/shared/lib/youtubePlayer')>()),
  createPlayer,
}));
vi.mock('@/shared/components/features/Reveal', () => ({
  Reveal: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('next/image', () => ({ default: () => null }));

import { LiveStage } from './index';

const LIVE = {
  id: 'live-video',
  title: '2026년 12월 20일 성복교회 주일예배',
  thumbnail: '/live.webp',
  description: '',
  publishedAt: '2026-12-20T01:50:00Z',
  durationSec: null,
  broadcast: 'live',
  liveStart: '2026-12-20T02:00:00Z',
};
const feed = (live: unknown, status = 'ready') => ({
  status,
  error: null,
  notices: [],
  sermon: null,
  sermonLink: null,
  live,
});

let callbacks: Array<{ cb: IntersectionObserverCallback; el: Element | null }> = [];
beforeEach(() => {
  callbacks = [];
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private entry: { cb: IntersectionObserverCallback; el: Element | null };
      constructor(cb: IntersectionObserverCallback) {
        this.entry = { cb, el: null };
        callbacks.push(this.entry);
      }
      observe(el: Element) {
        this.entry.el = el;
      }
      disconnect() {}
      unobserve() {}
      takeRecords() {
        return [];
      }
    }
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  state.feed = null;
});

it('로딩 화면에서 라이브로 바뀌면 라이브 무대에 관찰을 붙이고, 화면에 들어오면 플레이어를 만든다', () => {
  state.feed = feed(null, 'loading');
  const { rerender } = render(<LiveStage />);
  state.feed = feed(LIVE);
  rerender(<LiveStage />);
  const watching = callbacks.filter(c => c.el);
  expect(watching.length).toBeGreaterThan(0);
  act(() => {
    for (const c of watching)
      c.cb(
        [{ isIntersecting: true, target: c.el } as unknown as IntersectionObserverEntry],
        {} as IntersectionObserver
      );
  });
  expect(createPlayer).toHaveBeenCalledOnce();
  expect((createPlayer.mock.calls[0] as unknown[])[1]).toBe('live-video');
});
