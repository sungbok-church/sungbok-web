// 유튜브 IFrame Player 공통 헬퍼 — 홈 영상 섹션(라이브 · 최신 설교 · 주일 광고)이 종료(ENDED) 감지에 createPlayer() 를 쓴다.

export type EmbedOptions = {
  autoplay?: boolean;
  /** 기본 true. false 는 사용자 제스처(클릭) 직후에만 허용된다(브라우저 자동재생 정책) */
  muted?: boolean;
  controls?: boolean;
  loop?: boolean;
};

/* ───────────── IFrame API (window.YT) ───────────── */

export type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  loadVideoById(id: string): void;
  cueVideoById(id: string): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  destroy(): void;
  getIframe(): HTMLIFrameElement;
};

type YTNamespace = {
  Player: new (
    el: HTMLElement | string,
    cfg: {
      videoId?: string;
      width?: string | number;
      height?: string | number;
      host?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (e: { target: YTPlayer }) => void;
        onStateChange?: (e: { data: number; target: YTPlayer }) => void;
        onError?: (e: { data: number }) => void;
      };
    }
  ) => YTPlayer;
  PlayerState: { ENDED: 0; PLAYING: 1; PAUSED: 2; BUFFERING: 3; CUED: 5; UNSTARTED: -1 };
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;

/** IFrame API 스크립트를 1회 로드하고 window.YT 를 돌려준다. */
export const loadYouTubeIframeApi = (): Promise<YTNamespace> => {
  if (typeof window === 'undefined') return Promise.reject(new Error('ssr'));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise(resolve => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT!);
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    document.head.appendChild(s);
  });
  return apiPromise;
};

export type CreatePlayerOptions = EmbedOptions & {
  onReady?: (p: YTPlayer) => void;
  /** 영상이 끝났을 때(ENDED) */
  onEnded?: (p: YTPlayer) => void;
  onStateChange?: (state: number, p: YTPlayer) => void;
};

/**
 * 컨테이너 요소 안에 플레이어 iframe 을 만든다. 반환값은 destroy 함수(effect cleanup 에서 호출).
 * iframe 은 컨테이너를 꽉 채우도록 width/height 100% 로 만들어지므로 컨테이너가 16:9 를 책임진다.
 */
export const createPlayer = (
  container: HTMLElement,
  videoId: string,
  o: CreatePlayerOptions = {}
): (() => void) => {
  let player: YTPlayer | null = null;
  let destroyed = false;
  loadYouTubeIframeApi().then(YT => {
    if (destroyed) return;
    const el = document.createElement('div');
    container.appendChild(el);
    player = new YT.Player(el, {
      videoId,
      width: '100%',
      height: '100%',
      host: 'https://www.youtube-nocookie.com',
      playerVars: {
        autoplay: o.autoplay ? 1 : 0,
        mute: o.muted === false ? 0 : 1,
        controls: o.controls ? 1 : 0,
        playsinline: 1,
        rel: 0,
        modestbranding: 1,
        iv_load_policy: 3,
        ...(o.loop ? { loop: 1, playlist: videoId } : {}),
        origin: window.location.origin,
      },
      events: {
        onReady: e => {
          o.onReady?.(e.target);
        },
        onStateChange: e => {
          o.onStateChange?.(e.data, e.target);
          if (e.data === YT.PlayerState.ENDED) o.onEnded?.(e.target);
        },
      },
    });
  });
  return () => {
    destroyed = true;
    try {
      player?.destroy();
    } catch {
      /* already gone */
    }
    container.replaceChildren();
  };
};

/**
 * 주소에 enablejsapi=1 을 단 임베드(iframe)를 멈춘다 — 스크립트(IFrame API) 없이 명령 메시지로.
 * 화면이 숨겨질 때 쓴다: Next 는 떠난 화면을 display:none 으로 숨겨 두는데(Activity), 숨긴 iframe 도 계속 재생해 다음 화면에서
 * 소리가 났다(2026-12-12 — 설교 · 홈 청년 영상). 멈춤 명령에는 알릴 것이 없어 받는 쪽 출처를 가리지 않는다(youtube · nocookie).
 */
export const pauseEmbed = (frame: HTMLIFrameElement | null) =>
  frame?.contentWindow?.postMessage(
    JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
    '*'
  );

/**
 * 재생 시간이 실제로 `seconds` 초 흐른 뒤 한 번 `onMoved` — 영상 위 썸네일을 걷는 때. PLAYING 은 첫 프레임보다 먼저 오고, 재생을
 * 시작하면 유튜브가 영상 제목 막대(올린 그대로의 제목 — «20261122 주일 예배 광고» 등)를 잠깐 띄우므로 그동안은 덮어 둔다.
 * 돌려준 함수로 그만 지켜본다(영상이 바뀌거나 사라질 때).
 */
export const afterPlayed = (
  player: Pick<YTPlayer, 'getCurrentTime'>,
  seconds: number,
  onMoved: () => void
): (() => void) => {
  let start = player.getCurrentTime();
  const timer = setInterval(() => {
    const now = player.getCurrentTime();
    // 한 플레이어로 영상을 바꾸면 첫 값이 이전 영상의 위치일 수 있다 — 시각이 뒤로 가면 거기서 다시 잰다
    if (now < start) start = now;
    if (now - start < seconds) return;
    clearInterval(timer);
    onMoved();
  }, 100);
  return () => clearInterval(timer);
};
