import { cleanup, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

const { state, createPlayer, destroy, release } = vi.hoisted(() => ({
  state: { near: false },
  createPlayer: vi.fn(),
  destroy: vi.fn(),
  release: vi.fn(),
}));
vi.mock('@/domains/home/api/useHomeVideoFeed', () => ({
  useHomeVideoFeed: () => ({
    status: 'ready',
    error: null,
    notices: [],
    sermon: null,
    live: {
      id: 'live-video',
      title: '라이브',
      thumbnail: '/live.webp',
      description: '',
      publishedAt: '2026-11-13T10:00:00Z',
      durationSec: null,
      broadcast: 'live',
      liveStart: '2026-11-13T10:00:00Z',
    },
  }),
}));
vi.mock('@/shared/lib/hooks/useNearViewport', () => ({ useNearViewport: () => state.near }));
vi.mock('@/shared/lib/youtubePlayer', () => ({ createPlayer }));
vi.mock('@/shared/lib/audioFocus', () => ({
  getAudioOwner: () => null,
  useAudioFocus: () => ({ active: false, claim: () => {}, release }),
}));
vi.mock('@/shared/components/features/Reveal', () => ({
  Reveal: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('next/image', () => ({ default: () => null }));

import { LiveStage } from './index';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  state.near = false;
});

it('라이브 정보는 처음부터 표시하되 화면에서 먼 동안은 iframe을 만들지 않는다', () => {
  createPlayer.mockReturnValue(destroy);
  const { rerender, unmount } = render(<LiveStage />);
  expect(createPlayer).not.toHaveBeenCalled();
  state.near = true;
  rerender(<LiveStage />);
  expect(createPlayer).toHaveBeenCalledOnce();
  unmount();
  expect(destroy).toHaveBeenCalledOnce();
});

it('라이브 중이면 헤더 밑 알림 띠(무대로 가는 링크)를 사이트 틀의 자리에 붙이고, 그동안 앵커 이동 보정을 띠 높이만큼 늘린다', () => {
  const slot = document.createElement('div');
  slot.id = 'live-bar-slot';
  document.body.prepend(slot);
  const { getByRole, unmount } = render(<LiveStage />);
  // 테스트 제목('라이브')에서는 예배 이름을 못 뽑아 «라이브 중» 만 — «라이브 중 · 라이브» 가 아니다
  const bar = getByRole('link', { name: '라이브 중, 지금 보기' });
  expect(slot.contains(bar)).toBe(true);
  expect(bar.getAttribute('href')).toBe('#home-live');
  expect(document.getElementById('home-live')).not.toBeNull();
  expect(document.documentElement.hasAttribute('data-live-bar')).toBe(true);
  unmount();
  expect(document.documentElement.hasAttribute('data-live-bar')).toBe(false);
  slot.remove();
});

it('소리 단추는 아이콘만 보여도 이름이 있다', () => {
  const { getByRole } = render(<LiveStage />);
  expect(getByRole('button', { name: '소리 켜기' })).toBeTruthy();
});
