// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { afterPlayed, createPlayer, pauseEmbed, type YTPlayer } from './youtubePlayer';

type PlayerCfg = {
  videoId?: string;
  host?: string;
  playerVars?: Record<string, string | number>;
  events?: {
    onReady?: (e: { target: YTPlayer }) => void;
    onStateChange?: (e: { data: number; target: YTPlayer }) => void;
  };
};

// window.YT 를 미리 심어 loadYouTubeIframeApi 가 즉시 resolve 경로를 타게 한다.
const created: { el: HTMLElement; cfg: PlayerCfg; player: YTPlayer }[] = [];
const destroy = vi.fn();
class FakePlayer {
  constructor(el: HTMLElement, cfg: PlayerCfg) {
    created.push({ el, cfg, player: this as unknown as YTPlayer });
  }
  destroy = destroy;
}
const PlayerState = { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5, UNSTARTED: -1 };

const flush = () => new Promise<void>(r => setTimeout(r, 0));

beforeEach(() => {
  created.length = 0;
  destroy.mockClear();
  window.YT = { Player: FakePlayer, PlayerState } as unknown as Window['YT'];
});
afterEach(() => {
  delete window.YT;
});

describe('createPlayer', () => {
  it('컨테이너 안에 플레이어를 만든다 — 무음 자동재생 · nocookie 호스트', async () => {
    const container = document.createElement('div');
    createPlayer(container, 'abc', { autoplay: true });
    await flush();
    expect(created).toHaveLength(1);
    expect(container.childElementCount).toBe(1);
    expect(container.contains(created[0].el)).toBe(true);
    expect(created[0].cfg.videoId).toBe('abc');
    expect(created[0].cfg.host).toBe('https://www.youtube-nocookie.com');
    expect(created[0].cfg.playerVars?.autoplay).toBe(1);
    expect(created[0].cfg.playerVars?.mute).toBe(1);
  });

  it('ENDED 상태 전이에 onEnded, onReady 에 플레이어를 넘긴다', async () => {
    const onEnded = vi.fn();
    const onReady = vi.fn();
    createPlayer(document.createElement('div'), 'abc', { onEnded, onReady });
    await flush();
    const { cfg, player } = created[0];
    cfg.events?.onReady?.({ target: player });
    expect(onReady).toHaveBeenCalledWith(player);
    cfg.events?.onStateChange?.({ data: 1, target: player });
    expect(onEnded).not.toHaveBeenCalled();
    cfg.events?.onStateChange?.({ data: 0, target: player });
    expect(onEnded).toHaveBeenCalledWith(player);
  });

  it('destroy 는 플레이어를 지우고 컨테이너를 비운다; API 준비 전 destroy 면 플레이어를 만들지 않는다', async () => {
    const container = document.createElement('div');
    const dispose = createPlayer(container, 'abc');
    await flush();
    dispose();
    expect(destroy).toHaveBeenCalledTimes(1);
    expect(container.childElementCount).toBe(0);

    const early = createPlayer(document.createElement('div'), 'xyz');
    early();
    await flush();
    expect(created).toHaveLength(1);
  });
});

describe('pauseEmbed — 임베드(enablejsapi=1)에 멈춤 명령', () => {
  it('iframe 창에 pauseVideo 명령을 보낸다', () => {
    const postMessage = vi.fn();
    const frame = { contentWindow: { postMessage } } as unknown as HTMLIFrameElement;
    pauseEmbed(frame);
    expect(postMessage).toHaveBeenCalledWith(
      JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
      '*'
    );
  });

  it('iframe 이 없거나 창이 없으면 아무 일도 하지 않는다', () => {
    expect(() => pauseEmbed(null)).not.toThrow();
    expect(() => pauseEmbed({ contentWindow: null } as unknown as HTMLIFrameElement)).not.toThrow();
  });
});

describe('afterPlayed — 재생 시간이 실제로 흐른 뒤에 부른다(썸네일을 걷는 때)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('PLAYING 직후가 아니라 재생 시간이 정한 만큼 흐른 뒤 한 번만 부른다', () => {
    let t = 10;
    const cb = vi.fn();
    afterPlayed({ getCurrentTime: () => t }, 3, cb);
    vi.advanceTimersByTime(500);
    expect(cb).not.toHaveBeenCalled();
    t = 12.9;
    vi.advanceTimersByTime(100);
    expect(cb).not.toHaveBeenCalled();
    t = 13;
    vi.advanceTimersByTime(100);
    expect(cb).toHaveBeenCalledOnce();
    t = 20;
    vi.advanceTimersByTime(1000);
    expect(cb).toHaveBeenCalledOnce();
  });

  it('시작 시각이 이전 영상의 값이었다가 0 부터 다시 흐르면 그때를 기준으로 다시 잡는다(한 플레이어로 영상을 바꿀 때)', () => {
    let t = 88; // 끝난 이전 광고의 위치
    const cb = vi.fn();
    afterPlayed({ getCurrentTime: () => t }, 3, cb);
    t = 0.2;
    vi.advanceTimersByTime(100);
    t = 2;
    vi.advanceTimersByTime(100);
    expect(cb).not.toHaveBeenCalled();
    t = 3.3;
    vi.advanceTimersByTime(100);
    expect(cb).toHaveBeenCalledOnce();
  });

  it('돌려준 함수로 그만 지켜본다(영상이 바뀌거나 사라질 때)', () => {
    let t = 0;
    const cb = vi.fn();
    const stop = afterPlayed({ getCurrentTime: () => t }, 1, cb);
    stop();
    t = 5;
    vi.advanceTimersByTime(1000);
    expect(cb).not.toHaveBeenCalled();
  });
});
