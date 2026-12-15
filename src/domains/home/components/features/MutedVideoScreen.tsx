'use client';
// 홈의 소리 없이 재생하는 영상 자리(최신 설교 · 주일 광고가 같이 쓴다) — 16:9 무대 · 플레이어 칸 · 썸네일 덮개 · 덮는 링크 ·
// 오른쪽 위 일시정지 · 소리 단추. 재생 규칙은 useMutedPlayer 가 갖고, 여기는 그 상태를 그리기만 한다.
//   · 영상을 누르면 href(설교 페이지 · 광고 페이지) — 단추와 같은 곳이라 탭 · 낭독에서는 뺀다(키보드 · 낭독기는 글 칸의 단추 하나로).
//   · 동작 줄이기면 유튜브 조작 막대를 쓰므로 덮는 링크 · 일시정지 단추를 두지 않는다(조작 막대를 가리지 않게).
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import Link from 'next/link';

import {
  CONTROL_BAR,
  CONTROL_BTN,
  SCREEN_CLASS,
} from '@/domains/home/components/features/videoStage';
import { LABELS } from '@/domains/home/data/homeVideo';
import type { useMutedPlayer } from '@/domains/home/hooks/useMutedPlayer';
import { YoutubeThumb } from '@/shared/components/features/YoutubeThumb';
import { cn } from '@/shared/lib/utils';

/** 썸네일 덮개 — 그림이 오기 전에도 무대와 같은 바탕으로 덮는다(아래 유튜브 화면 · 제목 막대가 비치지 않게) */
const COVER = 'bg-b1-text pointer-events-none absolute inset-0';
/** 걷을 때만 서서히(동작 줄이기면 바로) — 다시 덮을 때는 바로 덮는다 */
const COVER_HIDDEN = 'opacity-0 transition-opacity duration-300 motion-reduce:transition-none';
// 폰은 640px 판(약 50KB) — 배율 3 에서 1280px 판(약 175KB)을 고르지 않게 폭을 실제보다 작게 적는다
const SIZES = '(max-width: 767px) 213px, (min-width: 1320px) 800px, 60vw';

export const MutedVideoScreen = ({
  player,
  thumbnail,
  href,
  external = false,
}: {
  player: ReturnType<typeof useMutedPlayer>;
  thumbnail: string;
  /** 영상을 누르면 갈 곳 */
  href: string;
  /** 사이트 밖(유튜브)이면 새 창 */
  external?: boolean;
}) => {
  const { stageRef, screenRef, still, covered, soundOn, toggleSound, paused, togglePlay } = player;
  const soundLabel = soundOn ? LABELS.mute : LABELS.unmute;
  return (
    <div ref={stageRef} className={SCREEN_CLASS}>
      <div
        ref={screenRef}
        className={cn(
          'absolute inset-0 [&_iframe]:h-full [&_iframe]:w-full',
          !still && '[&_iframe]:pointer-events-none'
        )}
      />
      <div className={cn(COVER, !covered && COVER_HIDDEN)} aria-hidden>
        <YoutubeThumb
          key={thumbnail}
          src={thumbnail}
          alt=""
          fill
          sizes={SIZES}
          className="object-cover"
        />
      </div>
      {!still &&
        (external ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={-1}
            aria-hidden
            className="absolute inset-0 z-10"
          />
        ) : (
          <Link href={href} tabIndex={-1} aria-hidden className="absolute inset-0 z-10" />
        ))}
      <div className={CONTROL_BAR}>
        {!still && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label={paused ? LABELS.play : LABELS.pause}
            className={CONTROL_BTN}
          >
            {paused ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
          </button>
        )}
        {/* 1024px 미만은 아이콘만, 넓은 화면은 글자도 */}
        <button
          type="button"
          onClick={toggleSound}
          aria-label={soundLabel}
          className={cn(CONTROL_BTN, 'lg:px-4')}
        >
          {soundOn ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
          <span className="hidden lg:inline" aria-hidden>
            {soundLabel}
          </span>
        </button>
      </div>
    </div>
  );
};
