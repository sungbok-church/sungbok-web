import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

const { state, player } = vi.hoisted(() => ({
  state: {
    feed: null as null | Record<string, unknown>,
    last: null as null | { videoId: string; onEnded?: (p: unknown) => void },
  },
  player: { playVideo: vi.fn() },
}));
vi.mock('@/domains/home/api/useHomeVideoFeed', () => ({ useHomeVideoFeed: () => state.feed }));
vi.mock('@/domains/home/hooks/useMutedPlayer', () => ({
  useMutedPlayer: (o: { videoId: string; onEnded?: (p: unknown) => void }) => {
    state.last = o;
    return {};
  },
}));
vi.mock('@/domains/home/components/features/MutedVideoScreen', () => ({
  MutedVideoScreen: () => null,
}));
vi.mock('next/image', () => ({ default: () => null }));

import { NoticeReel } from './index';

const ad = (id: string, ymd: string) => ({
  id,
  title: `${ymd} 주일 예배 광고`,
  thumbnail: `/${id}.webp`,
  description: '',
  publishedAt: '2026-11-28T21:20:06Z',
  durationSec: 113,
  broadcast: 'none',
  liveStart: null,
});
const feedOf = (...notices: ReturnType<typeof ad>[]) => ({
  status: 'ready',
  error: null,
  live: null,
  sermon: null,
  sermonLink: null,
  notices,
});
const heading = (c: HTMLElement) => c.querySelector('h3')?.textContent;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  state.feed = null;
  state.last = null;
});

it('제목은 유튜브 제목이 아니라 날짜 — 섹션 머리 «주일 광고» 아래 «11월 29일», 꼬리표(«수정2») 없이', () => {
  state.feed = feedOf({ ...ad('a', '20261129'), title: '20261129 주일 예배 광고 수정2' });
  const { container, getByRole } = render(<NoticeReel />);
  expect(getByRole('heading', { level: 2, name: '주일 광고' })).toBeTruthy();
  expect(heading(container)).toBe('11월 29일');
  expect(container.textContent).not.toContain('수정2');
});

it('보던 광고는 새 광고가 앞에 끼어도(60초 피드 갱신) 바뀌지 않는다 — 고르지 않고 보던 첫 광고도', () => {
  state.feed = feedOf(ad('a', '20261129'), ad('b', '20261122'));
  const { container, rerender } = render(<NoticeReel />);
  expect(state.last?.videoId).toBe('a');
  state.feed = feedOf(ad('n', '20261206'), ad('a', '20261129'), ad('b', '20261122'));
  rerender(<NoticeReel />);
  expect(state.last?.videoId).toBe('a');
  expect(heading(container)).toBe('11월 29일');
});

it('끝나면 다음 광고, 마지막이면 처음으로', () => {
  state.feed = feedOf(ad('a', '20261129'), ad('b', '20261122'));
  const { container } = render(<NoticeReel />);
  act(() => state.last?.onEnded?.(player));
  expect(state.last?.videoId).toBe('b');
  expect(heading(container)).toBe('11월 22일');
  act(() => state.last?.onEnded?.(player));
  expect(state.last?.videoId).toBe('a');
});

it('광고가 하나뿐이면 끝난 뒤 처음부터 다시 튼다(유튜브 종료 화면이 남지 않게) — 띠도 그리지 않는다', () => {
  state.feed = feedOf(ad('a', '20261129'));
  const { queryByRole } = render(<NoticeReel />);
  act(() => state.last?.onEnded?.(player));
  expect(player.playVideo).toHaveBeenCalledOnce();
  expect(queryByRole('button', { name: /주일 광고/ })).toBeNull();
});

it('띠를 누르면 그 광고 — 단추 이름은 보이는 날짜 + «주일 광고»', () => {
  state.feed = feedOf(ad('a', '20261129'), ad('b', '20261122'));
  const { getByRole, container } = render(<NoticeReel />);
  fireEvent.click(getByRole('button', { name: '11.22 주일 광고' }));
  expect(state.last?.videoId).toBe('b');
  expect(heading(container)).toBe('11월 22일');
  expect(getByRole('link', { name: /광고 페이지로/ }).getAttribute('href')).toBe(
    '/news/announcements/b'
  );
});
