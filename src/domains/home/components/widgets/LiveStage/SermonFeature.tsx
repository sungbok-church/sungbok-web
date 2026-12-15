'use client';
// 최신 설교 구역(라이브가 없을 때) — 왼쪽 글(섹션 머리 · 날짜 · 제목 · 본문 · «설교 페이지로»), 오른쪽 16:9 영상(2026-12-15 사용자, 시안 R2).
// 아래 «주일 광고» 구역은 거꾸로(영상 왼쪽 · 글 오른쪽) 놓여, 두 영상이 이어 붙은 한 섹션처럼 보이지 않는다.
//   · 영상: 소리 없이 재생 — 만들기 · 재생 · 멈춤 · 썸네일 · 동작 줄이기 · 소리는 useMutedPlayer(광고와 같은 규칙). 끝나면 처음부터.
//   · 영상 자리(덮개 · 덮는 링크 · 일시정지 · 소리)는 MutedVideoScreen — 영상을 누르면 설교 페이지(예배 페이지 목록에 없으면
//     유튜브 새 창), 키보드 · 낭독기는 «설교 페이지로» 단추 하나로.
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';

import {
  formatKoDate,
  parseSermonTitle,
  watchHref,
  type HomeVideo,
  type SermonLinkData,
} from '@/domains/home/api/homeVideoFeed';
import { Section } from '@/domains/home/components/features/Section';
import { SectionTitle } from '@/domains/home/components/features/SectionTitle';
import { MutedVideoScreen } from '@/domains/home/components/features/MutedVideoScreen';
import { GO_CLASS, SCREEN_CLASS, SPLIT_GRID } from '@/domains/home/components/features/videoStage';
import { LABELS } from '@/domains/home/data/homeVideo';
import { useMutedPlayer } from '@/domains/home/hooks/useMutedPlayer';
import { cn } from '@/shared/lib/utils';

const GRID = cn(SPLIT_GRID, 'lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]');

/** 불러오는 동안 · 서버가 피드를 못 받았을 때 — 같은 자리 · 같은 크기 */
export const SermonSkeleton = () => (
  <Section>
    <div className={GRID} aria-hidden>
      <div className="flex flex-col gap-3">
        <div className="bg-b1-border/60 h-4 w-24 rounded-full motion-safe:animate-pulse" />
        <div className="bg-b1-border/70 h-9 w-40 rounded-full motion-safe:animate-pulse" />
        <div className="bg-b1-border/50 mt-4 h-5 w-[80%] rounded-full motion-safe:animate-pulse" />
        <div className="bg-b1-border/50 h-11 w-36 rounded-full motion-safe:animate-pulse" />
      </div>
      <div className={cn(SCREEN_CLASS, 'bg-b1-border/40 motion-safe:animate-pulse')} />
    </div>
  </Section>
);

// 설교가 끝까지 재생되면 유튜브 종료 화면이 남는다(누를 수 없다) — 처음부터 다시
const replay = (p: { playVideo: () => void }) => p.playVideo();

export const SermonFeature = ({
  video,
  link: given,
}: {
  video: HomeVideo;
  /** 설교를 볼 곳 — 모르면(예전 응답) 유튜브 */
  link: SermonLinkData | null;
}) => {
  const player = useMutedPlayer({
    videoId: video.id,
    audioId: 'sermon',
    title: video.title,
    onEnded: replay,
  });

  const link = given ?? { href: watchHref(video.id), external: true };
  const parsed = parseSermonTitle(video.title);
  const title = parsed?.title ?? video.title;
  const sub = parsed ? [parsed.series, parsed.scripture].filter(Boolean).join(' · ') : '';
  const meta = `${formatKoDate(video.liveStart ?? video.publishedAt)} · ${LABELS.preacher}`;
  const goLabel = link.external ? LABELS.watchOnYoutube : LABELS.toSermon;
  const outer = link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {};
  const Go = link.external ? 'a' : Link;

  return (
    <Section>
      <div className={GRID}>
        <div className="min-w-0">
          <SectionTitle
            eyebrow={LABELS.sermonEyebrow}
            title={LABELS.latestSermon}
            className="mb-6 md:mb-6"
          />
          <div className="text-b1-sub text-body-sm">{meta}</div>
          <h3 className="text-b1-text text-title m-0 mt-1 leading-[1.4] font-bold tracking-[-0.015em] text-balance">
            {title}
          </h3>
          {sub && <div className="text-b1-sub text-body-sm mt-1">{sub}</div>}
          <Go href={link.href} {...outer} className={cn(GO_CLASS, 'mt-6')}>
            {goLabel}
            {link.external ? (
              <ArrowUpRight size={16} aria-hidden />
            ) : (
              <ArrowRight size={16} aria-hidden />
            )}
          </Go>
        </div>

        <MutedVideoScreen
          player={player}
          thumbnail={video.thumbnail}
          href={link.href}
          external={link.external}
        />
      </div>
    </Section>
  );
};
