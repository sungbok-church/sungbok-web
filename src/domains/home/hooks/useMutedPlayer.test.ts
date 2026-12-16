// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { state, createPlayer, destroy } = vi.hoisted(() => ({
  state: {
    inView: false,
    seen: false,
    near: false,
    loaded: false,
    still: false,
    owner: null as string | null,
  },
  createPlayer: vi.fn(),
  destroy: vi.fn(),
}));
vi.mock('@/shared/lib/hooks/useInViewport', () => ({ useInViewport: () => state.inView }));
vi.mock('@/shared/lib/hooks/useNearViewport', () => ({
  useNearViewport: (_: unknown, margin: string) => (margin === '0px' ? state.seen : state.near),
}));
vi.mock('@/shared/lib/hooks/usePageLoaded', () => ({ usePageLoaded: () => state.loaded }));
vi.mock('@/shared/lib/hooks/usePrefersReducedMotion', () => ({
  usePrefersReducedMotion: () => state.still,
}));
vi.mock('@/shared/lib/audioFocus', () => ({
  getAudioOwner: () => state.owner,
  useAudioFocus: () => ({ active: false, claim: vi.fn(), release: vi.fn() }),
}));
vi.mock('@/shared/lib/youtubePlayer', async importOriginal => ({
  ...(await importOriginal<typeof import('@/shared/lib/youtubePlayer')>()),
  createPlayer,
}));

import { useMutedPlayer } from './useMutedPlayer';

type Opts = {
  onReady: (p: unknown) => void;
  onStateChange: (s: number, p: unknown) => void;
  onEnded: (p: unknown) => void;
  controls: boolean;
};
let opts: Opts;
let time = 0;
const player = {
  playVideo: vi.fn(),
  pauseVideo: vi.fn(),
  mute: vi.fn(),
  unMute: vi.fn(),
  loadVideoById: vi.fn(),
  cueVideoById: vi.fn(),
  getCurrentTime: () => time,
  getIframe: () => document.createElement('iframe'),
};

// 실제 화면처럼 영상 칸(ref)이 붙은 뒤에 화면 조건(state)이 반영되게 — 첫 렌더는 화면에서 먼 상태로 그린다
const mount = (videoId = 'a', onEnded = vi.fn(), live = false) => {
  const want = { ...state };
  Object.assign(state, { seen: false, near: false, inView: false });
  const hook = renderHook(
    (p: { videoId: string }) =>
      useMutedPlayer({ videoId: p.videoId, audioId: 'x', title: 't', onEnded, live }),
    { initialProps: { videoId } }
  );
  hook.result.current.screenRef.current = document.createElement('div');
  Object.assign(state, want);
  hook.rerender({ videoId });
  return { ...hook, onEnded };
};

beforeEach(() => {
  createPlayer.mockImplementation((_el: unknown, _id: string, o: Opts) => {
    opts = o;
    return destroy;
  });
});
afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  Object.assign(state, {
    inView: false,
    seen: false,
    near: false,
    loaded: false,
    still: false,
    owner: null,
  });
  time = 0;
});

describe('useMutedPlayer — 홈 영상(라이브 · 최신 설교 · 주일 광고)', () => {
  it('한 화면 앞이어도 첫 로딩이 끝나기 전엔 만들지 않고, 화면에 들어오면 바로 만든다', () => {
    const { rerender } = mount();
    state.near = true;
    rerender({ videoId: 'a' });
    expect(createPlayer).not.toHaveBeenCalled();
    state.seen = true;
    rerender({ videoId: 'a' });
    expect(createPlayer).toHaveBeenCalledOnce();
    expect(createPlayer.mock.calls[0][1]).toBe('a');
    expect(opts.controls).toBe(false);
  });

  it('화면 안이면 재생하고, 벗어나면 멈춘다(한 번 지나간 뒤에도 화면 밖에서 계속 받지 않게)', () => {
    Object.assign(state, { seen: true, inView: true });
    const { rerender } = mount();
    rerender({ videoId: 'a' });
    act(() => opts.onReady(player));
    expect(player.playVideo).toHaveBeenCalledOnce();
    state.inView = false;
    rerender({ videoId: 'a' });
    expect(player.pauseVideo).toHaveBeenCalledOnce();
  });

  it('준비되기 전에 영상이 바뀌면 준비되는 순간 그 영상으로 맞춘다(화면 밖이면 받지 않고 걸어만 둔다)', () => {
    state.seen = true;
    const { rerender } = mount('a');
    rerender({ videoId: 'a' });
    rerender({ videoId: 'b' });
    act(() => opts.onReady(player));
    expect(player.cueVideoById).toHaveBeenCalledWith('b');
    expect(player.loadVideoById).not.toHaveBeenCalled();
  });

  it('준비된 뒤 화면 안에서 영상을 바꾸면 그 영상을 받고, 움직일 때까지 다시 썸네일로 덮는다', () => {
    vi.useFakeTimers();
    Object.assign(state, { seen: true, inView: true });
    const { result, rerender } = mount('a');
    rerender({ videoId: 'a' });
    act(() => opts.onReady(player));
    expect(result.current.covered).toBe(true);
    // 재생 시간이 3초 흘러야 걷는다 — 시작 때 유튜브가 띄우는 원래 제목 막대가 지나가게
    act(() => opts.onStateChange(1, player));
    time = 1;
    act(() => vi.advanceTimersByTime(200));
    expect(result.current.covered).toBe(true);
    time = 3.1;
    act(() => vi.advanceTimersByTime(200));
    expect(result.current.covered).toBe(false);
    rerender({ videoId: 'b' });
    expect(player.loadVideoById).toHaveBeenCalledWith('b');
    expect(result.current.covered).toBe(true);
  });

  it('끝나면 onEnded 를 부른다', () => {
    state.seen = true;
    const { rerender, onEnded } = mount();
    rerender({ videoId: 'a' });
    act(() => opts.onEnded(player));
    expect(onEnded).toHaveBeenCalledWith(player);
  });

  it('동작 줄이기면 조작 막대를 붙이고 저절로 재생 · 넘김을 하지 않으며, 준비되면 바로 걷는다', () => {
    Object.assign(state, { seen: true, inView: true, still: true });
    const { result, rerender, onEnded } = mount();
    rerender({ videoId: 'a' });
    expect(opts.controls).toBe(true);
    act(() => opts.onReady(player));
    expect(player.playVideo).not.toHaveBeenCalled();
    expect(result.current.covered).toBe(false);
    act(() => opts.onEnded(player));
    expect(onEnded).not.toHaveBeenCalled();
  });

  it('소리를 켜 둔 채였으면 다시 만들 때 소리를 켜고, 사라지면 플레이어를 지운다', () => {
    Object.assign(state, { seen: true, owner: 'x' });
    const { rerender, unmount } = mount();
    rerender({ videoId: 'a' });
    act(() => opts.onReady(player));
    expect(player.unMute).toHaveBeenCalled();
    unmount();
    expect(destroy).toHaveBeenCalledOnce();
  });

  it('일시정지를 누르면 멈추고, 화면에 다시 들어와도 저절로 재생하지 않는다 — 다시 누르거나 다른 영상을 고르면 재생', () => {
    Object.assign(state, { seen: true, inView: true });
    const { result, rerender } = mount('a');
    act(() => opts.onReady(player));
    player.playVideo.mockClear();
    act(() => result.current.togglePlay());
    expect(player.pauseVideo).toHaveBeenCalledOnce();
    expect(result.current.paused).toBe(true);
    state.inView = false;
    rerender({ videoId: 'a' });
    state.inView = true;
    rerender({ videoId: 'a' });
    expect(player.playVideo).not.toHaveBeenCalled();
    act(() => result.current.togglePlay());
    expect(player.playVideo).toHaveBeenCalledOnce();
    expect(result.current.paused).toBe(false);
    act(() => result.current.togglePlay());
    rerender({ videoId: 'b' });
    expect(result.current.paused).toBe(false);
    expect(player.loadVideoById).toHaveBeenCalledWith('b');
  });

  it('소리를 켠 채 다시 재생할 때는 무음으로 재생을 건 뒤 소리를 켠다(제스처 없는 소리 재생을 막는 브라우저 — iOS)', () => {
    Object.assign(state, { seen: true, inView: true, owner: 'x' });
    const { rerender } = mount('a');
    act(() => opts.onReady(player));
    vi.clearAllMocks();
    state.inView = false;
    rerender({ videoId: 'a' });
    state.inView = true;
    rerender({ videoId: 'a' });
    const order = (f: { mock: { invocationCallOrder: number[] } }) => f.mock.invocationCallOrder[0];
    expect(order(player.mute)).toBeLessThan(order(player.playVideo));
    expect(order(player.playVideo)).toBeLessThan(order(player.unMute));
    // 다음 영상도 같은 순서
    vi.clearAllMocks();
    rerender({ videoId: 'b' });
    expect(order(player.mute)).toBeLessThan(order(player.loadVideoById));
    expect(order(player.loadVideoById)).toBeLessThan(order(player.unMute));
  });

  describe('live — 라이브 무대(같은 규칙에 두 가지만 다르다)', () => {
    it('한 번 화면에 들어오면 화면 밖에서도 멈추지 않는다 — 소리를 켠 채 스크롤해도 예배가 끊기지 않게', () => {
      Object.assign(state, { seen: true, inView: true });
      const { rerender } = mount('a', vi.fn(), true);
      act(() => opts.onReady(player));
      expect(player.playVideo).toHaveBeenCalled();
      player.pauseVideo.mockClear();
      state.inView = false;
      rerender({ videoId: 'a' });
      expect(player.pauseVideo).not.toHaveBeenCalled();
    });

    it('화면 가운데가 아니어도 화면에 들어오면 재생한다', () => {
      Object.assign(state, { seen: true, inView: false });
      mount('a', vi.fn(), true);
      act(() => opts.onReady(player));
      expect(player.playVideo).toHaveBeenCalled();
    });

    it('영상은 직접 조작할 수 있게 둔다(키보드 포커스를 빼지 않는다)', () => {
      Object.assign(state, { seen: true, inView: true });
      mount('a', vi.fn(), true);
      const frame = document.createElement('iframe');
      act(() => opts.onReady({ ...player, getIframe: () => frame }));
      expect(frame.tabIndex).not.toBe(-1);
    });
  });
});
