import { cleanup, render, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import type { SermonLinkData } from '@/domains/home/api/homeVideoFeed';

const { state, createPlayer, destroy, release } = vi.hoisted(() => ({
  state: { near: false, feed: null as null | Record<string, unknown> },
  createPlayer: vi.fn(),
  destroy: vi.fn(),
  release: vi.fn(),
}));
vi.mock('@/domains/home/api/useHomeVideoFeed', () => ({
  useHomeVideoFeed: () =>
    state.feed ?? {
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
      sermonLink: null,
    },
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
  state.feed = null;
});

it('라이브 무대는 live 규칙 — 화면 가운데가 아니어도 들어오면 재생하고, 영상을 직접 조작할 수 있게 둔다', () => {
  // 이 파일은 화면 가운데 관찰(useInViewport)을 진짜로 쓰고 관찰자 대역은 들어왔다고 알리지 않는다 — 설교 · 광고라면 재생하지 않는다
  createPlayer.mockReturnValue(destroy);
  state.near = true;
  render(<LiveStage />);
  const opts = createPlayer.mock.calls[0][2] as { onReady: (p: unknown) => void };
  const frame = document.createElement('iframe');
  const p = { playVideo: vi.fn(), unMute: vi.fn(), getIframe: () => frame };
  opts.onReady(p);
  expect(p.playVideo).toHaveBeenCalled();
  expect(frame.tabIndex).not.toBe(-1);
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
  // 테스트 제목('라이브')에서는 예배 이름을 못 뽑아 «LIVE» 만 — «LIVE · 라이브» 가 아니다
  const bar = getByRole('link', { name: /^LIVE\s*,\s*지금 보기$/ });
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

it('넓은 화면용으로 헤더 안 자리(#header-live-slot)에 작은 «LIVE» 단추도 붙인다 — 띠는 폰 · 태블릿에서만 보인다', () => {
  const bar = document.createElement('div');
  bar.id = 'live-bar-slot';
  const header = document.createElement('div');
  header.id = 'header-live-slot';
  document.body.prepend(bar, header);
  const { unmount } = render(<LiveStage />);
  const pill = header.querySelector('a');
  expect(pill?.getAttribute('href')).toBe('#home-live');
  expect(within(header).getByRole('link', { name: /^LIVE\s*,\s*지금 보기$/ })).toBe(pill);
  expect(pill?.querySelector('[lang="en"]')?.textContent).toBe('LIVE');
  expect(bar.querySelector('a')?.className).toContain('lg:hidden');
  unmount();
  bar.remove();
  header.remove();
});

const SERMON = {
  id: 'acts64',
  title: '사도행전 강해 64 | 예상을 깨는 성령님의 뜻 | 사도행전 13:1-3 | 이요셉 목사',
  thumbnail: 'https://i.ytimg.com/vi/acts64/maxresdefault.jpg',
  description: '',
  publishedAt: '2026-11-29T02:00:00Z',
  durationSec: 2452,
  broadcast: 'none',
  liveStart: null,
};
const sermonFeed = (sermonLink: SermonLinkData | null) => ({
  status: 'ready',
  error: null,
  notices: [],
  live: null,
  sermon: SERMON,
  sermonLink,
});

it('라이브가 없으면 최신 설교 구역 — 섹션 머리 «최신 설교» 와 설교 제목, «설교 페이지로» 는 사이트의 설교 페이지(같은 창)', () => {
  state.feed = sermonFeed({ href: '/worship/sunday/acts64', external: false });
  const { getByRole } = render(<LiveStage />);
  expect(getByRole('heading', { level: 2, name: '최신 설교' })).toBeTruthy();
  expect(getByRole('heading', { level: 3, name: '예상을 깨는 성령님의 뜻' })).toBeTruthy();
  const go = getByRole('link', { name: '설교 페이지로' });
  expect(go.getAttribute('href')).toBe('/worship/sunday/acts64');
  expect(go.getAttribute('target')).toBeNull();
});

it('영상을 누르면 같은 곳으로 — 덮는 링크는 탭 · 낭독에서 빠진다(단추 하나로)', () => {
  state.feed = sermonFeed({ href: 'https://www.youtube.com/watch?v=acts64', external: true });
  const { container, getAllByRole, getByRole } = render(<LiveStage />);
  const stage = container.querySelector('a[aria-hidden="true"]');
  expect(stage?.getAttribute('href')).toBe('https://www.youtube.com/watch?v=acts64');
  expect(stage?.getAttribute('target')).toBe('_blank');
  expect(stage?.getAttribute('rel')).toContain('noopener');
  expect(stage?.getAttribute('tabindex')).toBe('-1');
  expect(getAllByRole('link')).not.toContain(stage);
  // 예배 페이지 목록에 아직 없는 설교면 단추도 유튜브(새 창)
  expect(getByRole('link', { name: '유튜브에서 보기' }).getAttribute('target')).toBe('_blank');
});

it('주소를 모르면(예전 응답) 유튜브로 간다', () => {
  state.feed = sermonFeed(null);
  const { getByRole } = render(<LiveStage />);
  expect(getByRole('link', { name: '유튜브에서 보기' }).getAttribute('href')).toBe(
    'https://www.youtube.com/watch?v=acts64'
  );
});

it('설교 영상은 화면 가까이 와서야 소리 없이(자동재생 끔) 만들고, 구역이 사라지면 지운다', () => {
  createPlayer.mockReturnValue(destroy);
  state.feed = sermonFeed({ href: '/worship/sunday/acts64', external: false });
  const { rerender, unmount, getByRole } = render(<LiveStage />);
  expect(createPlayer).not.toHaveBeenCalled();
  state.near = true;
  rerender(<LiveStage />);
  expect(createPlayer).toHaveBeenCalledOnce();
  expect(createPlayer.mock.calls[0][1]).toBe('acts64');
  expect(createPlayer.mock.calls[0][2]).toMatchObject({ autoplay: false });
  expect(getByRole('button', { name: '소리 켜기' })).toBeTruthy();
  unmount();
  expect(destroy).toHaveBeenCalledOnce();
});

it('라이브 중에는 설교 주소가 있어도 무대를 덮지 않는다(영상 · 소리 단추를 가로채지 않게)', () => {
  state.feed = {
    ...sermonFeed({ href: '/worship/sunday/acts64', external: false }),
    live: { ...SERMON, id: 'live-video', broadcast: 'live', liveStart: '2026-11-29T02:00:00Z' },
  };
  const { container, queryByRole } = render(<LiveStage />);
  expect(queryByRole('link', { name: /설교 보기/ })).toBeNull();
  expect(container.querySelector('a[href="/worship/sunday/acts64"]')).toBeNull();
});
