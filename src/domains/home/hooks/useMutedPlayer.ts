'use client';
// 홈 영상(라이브 · 최신 설교 · 주일 광고)의 플레이어 생명주기 — 세 영상이 같은 규칙이라 한 곳에 둔다(2026-12-15 · 라이브 2026-12-16).
//   · 만들기: 화면에 들어오면 바로, 한 화면 앞이면 첫 로딩이 끝난 뒤에(첫 화면과 회선을 다투지 않게). 멈춘 채 만든다.
//   · 재생: 화면에 충분히 들어오면(위아래 25% 를 뺀 가운데에 걸치면) 재생, 벗어나면 멈춘다(useInViewport — 한 번 지나간 뒤에도
//     화면 밖에서 계속 받지 않게 · 두 구역 사이를 지날 때 위아래 영상이 같이 돌지 않게).
//   · 일시정지: 사람이 멈춘 영상은 화면에 다시 들어와도 저절로 재생하지 않는다(WCAG 2.2.2) — 다시 누르거나 다른 영상을 고르면 재생.
//   · 소리를 켠 채 다시 재생할 때는 무음으로 재생을 건 뒤 소리를 켠다(제스처 없는 소리 재생을 막는 브라우저 — iOS).
//   · 영상 바꾸기: 플레이어를 두고 영상만 바꾼다 — 화면 안이면 받고, 밖이면 걸어만 둔다. 준비되기 전에 바뀌었으면 준비되는 순간 맞춘다.
//   · 썸네일: 재생 시간이 REVEAL_AFTER_S 흐른 뒤 걷는다(afterPlayed — 시작 때 유튜브가 띄우는 원래 제목 막대가 지나가게).
//   · 동작 줄이기: 조작 막대를 붙이고 저절로 재생 · 넘김을 하지 않는다. 준비되면 바로 걷는다.
//   · 소리: 홈 단일 소리 규칙(audioFocus) — 다른 영상이 소리를 가져가면 음소거, 켜 둔 채 다시 만들면 다시 켠다.
//   · live(라이브 무대)만 두 가지가 다르다 — 한 번 화면에 들어오면 화면 밖에서도 멈추지 않고(소리를 켠 채 스크롤해도 예배가
//     끊기지 않게), 영상을 직접 조작할 수 있게 둔다(키보드 포커스를 빼지 않는다).
import { useEffect, useRef, useState } from 'react';

import { getAudioOwner, useAudioFocus } from '@/shared/lib/audioFocus';
import { useInViewport } from '@/shared/lib/hooks/useInViewport';
import { useNearViewport } from '@/shared/lib/hooks/useNearViewport';
import { usePageLoaded } from '@/shared/lib/hooks/usePageLoaded';
import { usePrefersReducedMotion } from '@/shared/lib/hooks/usePrefersReducedMotion';
import { afterPlayed, createPlayer, type YTPlayer } from '@/shared/lib/youtubePlayer';

/** 유튜브 PlayerState.PLAYING */
const PLAYING = 1;
/** 재생이 이만큼(초) 흐른 뒤 썸네일을 걷는다 */
export const REVEAL_AFTER_S = 3;

export const useMutedPlayer = ({
  videoId,
  audioId,
  title,
  onEnded,
  live = false,
}: {
  videoId: string;
  /** 홈 단일 소리 주인 id */
  audioId: string;
  /** iframe 이름(화면 낭독기) */
  title: string;
  /** 끝났을 때(동작 줄이기면 부르지 않는다) */
  onEnded?: (player: YTPlayer) => void;
  /** 라이브 무대 — 화면 밖에서도 계속 재생, 영상을 직접 조작할 수 있게 */
  live?: boolean;
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const ytRef = useRef<YTPlayer | null>(null);
  /** 플레이어가 지금 물고 있는 영상 */
  const loadedRef = useRef<string | null>(null);
  const watchRef = useRef<(() => void) | null>(null);
  // 플레이어 콜백이 늘 지금 값을 읽게
  const videoIdRef = useRef(videoId);
  const titleRef = useRef(title);
  const onEndedRef = useRef(onEnded);
  /** 지금 재생해야 하는 자리인가 */
  const wantRef = useRef(false);
  const pausedRef = useRef(false);

  const inView = useInViewport(stageRef, '-25% 0px');
  const seen = useNearViewport(stageRef, '0px');
  const near = useNearViewport(stageRef, '100% 0px');
  const pageLoaded = usePageLoaded();
  const warm = seen || (near && pageLoaded);
  // 재생할 자리 — 라이브는 한 번 들어오면 계속(seen 은 들어오면 유지), 나머지는 화면 가운데에 걸칠 때만
  const want = live ? seen : inView;
  const still = usePrefersReducedMotion();
  const [ready, setReady] = useState(false);
  const [moving, setMoving] = useState(false);
  const [paused, setPaused] = useState(false);
  const audio = useAudioFocus(audioId);

  useEffect(() => {
    titleRef.current = title;
    onEndedRef.current = onEnded;
  }, [title, onEnded]);

  /** 재생(또는 다른 영상 받기) — 소리 주인이면 무음으로 건 뒤 소리를 켠다 */
  const start = (p: YTPlayer, load?: string) => {
    const loud = getAudioOwner() === audioId;
    if (loud) p.mute();
    if (load) p.loadVideoById(load);
    else p.playVideo();
    if (loud) p.unMute();
  };

  const stopWatch = () => {
    watchRef.current?.();
    watchRef.current = null;
  };

  useEffect(() => {
    const el = screenRef.current;
    if (!warm || !el) return;
    const first = videoIdRef.current;
    loadedRef.current = first;
    const destroy = createPlayer(el, first, {
      autoplay: false,
      controls: still,
      onStateChange: (state, p) => {
        if (state === PLAYING && !watchRef.current)
          watchRef.current = afterPlayed(p, REVEAL_AFTER_S, () => setMoving(true));
      },
      onEnded: p => {
        if (!still) onEndedRef.current?.(p);
      },
      onReady: p => {
        ytRef.current = p;
        const frame = p.getIframe();
        frame.title = titleRef.current;
        // 보기만 하는 영상 — 키보드 포커스는 화면의 단추로(동작 줄이기면 조작 막대를 쓰니 그대로)
        if (!still && !live) frame.tabIndex = -1;
        setReady(true);
        if (!still && wantRef.current && !pausedRef.current) p.playVideo();
        if (getAudioOwner() === audioId) p.unMute();
      },
    });
    return () => {
      watchRef.current?.();
      watchRef.current = null;
      ytRef.current = null;
      loadedRef.current = null;
      setReady(false);
      setMoving(false);
      destroy();
    };
  }, [warm, still, audioId, live]);

  // 고른 영상으로 — 준비된 뒤에만(준비 전에 바뀌었으면 ready 가 바뀔 때 맞춘다)
  useEffect(() => {
    videoIdRef.current = videoId;
    const p = ytRef.current;
    if (!ready || !p || loadedRef.current === videoId) return;
    loadedRef.current = videoId;
    stopWatch();
    setMoving(false);
    // 다른 영상을 고르면(또는 다음 영상으로 넘어가면) 일시정지를 푼다
    pausedRef.current = false;
    setPaused(false);
    p.getIframe().title = titleRef.current;
    if (still || !wantRef.current) p.cueVideoById(videoId);
    else start(p, videoId);
  }, [videoId, ready, still]); // eslint-disable-line react-hooks/exhaustive-deps -- start 는 렌더마다 새로 만들지만 하는 일은 같다

  useEffect(() => {
    wantRef.current = want;
    const p = ytRef.current;
    if (still || !p) return;
    if (!want) p.pauseVideo();
    else if (!pausedRef.current) start(p);
  }, [want, still]); // eslint-disable-line react-hooks/exhaustive-deps -- start 는 렌더마다 새로 만들지만 하는 일은 같다

  useEffect(() => {
    if (!audio.active) ytRef.current?.mute();
  }, [audio.active]);

  const toggleSound = () => {
    if (audio.active) {
      audio.release();
      ytRef.current?.mute();
    } else {
      audio.claim();
      ytRef.current?.unMute();
    }
  };

  const togglePlay = () => {
    const p = ytRef.current;
    if (!p) return;
    if (pausedRef.current) {
      pausedRef.current = false;
      setPaused(false);
      start(p);
    } else {
      pausedRef.current = true;
      setPaused(true);
      p.pauseVideo();
    }
  };

  return {
    stageRef,
    screenRef,
    still,
    /** 썸네일로 덮어 둘 때 */
    covered: still ? !ready : !moving,
    soundOn: audio.active,
    toggleSound,
    /** 사람이 멈췄을 때 */
    paused,
    togglePlay,
  };
};
