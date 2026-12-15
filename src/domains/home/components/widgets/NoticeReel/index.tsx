'use client';
// 주일 광고 구역 — 영상(왼쪽, 아래에 최근 광고 띠) · 글(오른쪽: 섹션 머리 · 날짜 · «11월 29일 주일 광고» · «광고 페이지로»)
// (2026-12-15 사용자, 시안 R2). 위 최신 설교 구역(글 왼쪽 · 영상 오른쪽)과 엇갈려, 두 영상이 이어 붙은 한 섹션처럼 보이지 않는다.
// 예전 «빌보드»(섹션 전폭으로 번지는 벽 + 큰 액자 + 띠)를 대신한다.
//   · 광고 = 주일광고에 올린 최신 영상(피드) 중 앞의 STRIP 개. 소리 없이 재생 — 만들기 · 재생 · 멈춤 · 썸네일 · 동작 줄이기 · 소리는
//     useMutedPlayer(설교와 같은 규칙). 끝나면 다음 광고(하나뿐이면 처음부터), 띠를 누르면 그 광고.
//   · 고른 광고는 자리 번호가 아니라 영상 id 로 든다 — 새 광고가 앞에 끼어도(60초마다 피드 갱신) 보던 광고가 바뀌지 않게.
//   · 이름은 유튜브 제목이 아니라 주일 날짜로(noticeMeta — 올릴 때 붙는 «수정2» 같은 꼬리표를 보이지 않게).
//   · 코드 순서는 글 → 영상(키보드 · 낭독 순서가 폰 화면 순서와 같게). 넓은 화면만 영상을 왼쪽으로 보낸다(lg:order-first).
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import type { HomeVideo } from '@/domains/home/api/homeVideoFeed';
import { clipLength, noticeDate, noticeDayLabel, noticeLabel } from '@/domains/home/api/noticeMeta';
import { useHomeVideoFeed } from '@/domains/home/api/useHomeVideoFeed';
import { Section } from '@/domains/home/components/features/Section';
import { SectionTitle } from '@/domains/home/components/features/SectionTitle';
import { MutedVideoScreen } from '@/domains/home/components/features/MutedVideoScreen';
import { GO_CLASS, SCREEN_CLASS, SPLIT_GRID } from '@/domains/home/components/features/videoStage';
import { LABELS } from '@/domains/home/data/homeVideo';
import { useMutedPlayer } from '@/domains/home/hooks/useMutedPlayer';
import { YoutubeThumb } from '@/shared/components/features/YoutubeThumb';
import { cn } from '@/shared/lib/utils';
import type { YTPlayer } from '@/shared/lib/youtubePlayer';

/** 띠에 보이고 차례로 도는 광고 수 — 그보다 지난 광고는 «지난 광고 모두 보기» */
const STRIP = 4;
const NOTICE_LIST = '/news/announcements';
// 넓은 화면은 영상(lg:order-first) 8 : 글 5
const GRID = cn(SPLIT_GRID, 'lg:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]');
const THUMB_SIZES = '(min-width: 1024px) 190px, 24vw';
const VIDEO_COL = 'flex min-w-0 flex-col gap-3 lg:order-first';

/** 불러오는 동안 — 같은 자리 · 같은 크기 */
const Skeleton = () => (
  <Section>
    <div className={GRID} aria-hidden>
      <div className="flex flex-col gap-3">
        <div className="bg-b1-border/60 h-4 w-24 rounded-full motion-safe:animate-pulse" />
        <div className="bg-b1-border/70 h-9 w-40 rounded-full motion-safe:animate-pulse" />
        <div className="bg-b1-border/50 mt-4 h-5 w-[70%] rounded-full motion-safe:animate-pulse" />
        <div className="bg-b1-border/50 h-11 w-36 rounded-full motion-safe:animate-pulse" />
      </div>
      <div className={VIDEO_COL}>
        <div className={cn(SCREEN_CLASS, 'bg-b1-border/40 motion-safe:animate-pulse')} />
        <div className="grid grid-cols-4 gap-2">
          {Array.from({ length: STRIP }, (_, i) => (
            <div
              key={i}
              className="bg-b1-border/50 aspect-video min-h-11 rounded-lg motion-safe:animate-pulse"
            />
          ))}
        </div>
      </div>
    </div>
  </Section>
);

export const NoticeReelSkeleton = Skeleton;

const Notices = ({ notices }: { notices: HomeVideo[] }) => {
  const list = notices.slice(0, STRIP);
  // 처음 본 광고의 id 로 시작 — 고르지 않은 채 보던 첫 광고도 새 광고가 앞에 끼면 바뀌지 않게
  const [pickedId, setPickedId] = useState<string | null>(() => notices[0]?.id ?? null);
  // 고른 광고가 피드에서 빠졌으면(목록이 바뀜) 맨 앞 광고
  const current = list.find(v => v.id === pickedId) ?? list[0];

  // 끝나면 다음 광고 — 플레이어가 콜백을 ref 로 들고 있어 늘 지금 목록 · 고른 광고를 읽는다
  const onEnded = (p: YTPlayer) => {
    if (list.length < 2) {
      p.playVideo(); // 하나뿐이면 처음부터(유튜브 종료 화면이 남지 않게)
      return;
    }
    const at = list.findIndex(v => v.id === current.id);
    setPickedId(list[(at + 1) % list.length].id);
  };

  const player = useMutedPlayer({
    videoId: current.id,
    audioId: 'reel',
    title: noticeLabel(current),
    onEnded,
  });
  const page = `${NOTICE_LIST}/${current.id}`;

  return (
    <Section>
      <div className={GRID}>
        <div className="min-w-0">
          <SectionTitle
            eyebrow={LABELS.noticeEyebrow}
            title={LABELS.noticeSection}
            className="mb-6 md:mb-6"
          />
          {/* 섹션 머리가 «주일 광고» 라 제목은 날짜만, 윗줄은 길이만(같은 말 · 날짜가 겹치지 않게) */}
          {current.durationSec !== null && (
            <div className="text-b1-sub text-body-sm">영상 {clipLength(current.durationSec)}</div>
          )}
          <h3 className="text-b1-text text-title m-0 mt-1 leading-[1.4] font-bold tracking-[-0.015em] text-balance">
            {noticeDayLabel(current)}
          </h3>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link href={page} className={GO_CLASS}>
              {LABELS.toNotice}
              <ArrowRight size={16} aria-hidden />
            </Link>
            <Link
              href={NOTICE_LIST}
              className="text-b1-sub hover:text-b1-text text-body-sm inline-flex min-h-11 items-center gap-1 font-medium no-underline"
            >
              {LABELS.allNotices}
              <ArrowRight size={14} aria-hidden />
            </Link>
          </div>
        </div>

        <div className={VIDEO_COL}>
          <MutedVideoScreen player={player} thumbnail={current.thumbnail} href={page} />
          {list.length > 1 && (
            <ul className="m-0 grid list-none grid-cols-4 gap-2 p-0">
              {list.map(v => {
                const on = v.id === current.id;
                return (
                  <li key={v.id}>
                    {/* 폰 375px 에서도 44px 이상(16:9 만으로는 약 43px) */}
                    <button
                      type="button"
                      onClick={() => setPickedId(v.id)}
                      aria-label={`${noticeDate(v).slice(5)} 주일 광고`}
                      aria-current={on ? 'true' : undefined}
                      className={cn(
                        'group focus-visible:ring-b1-accent relative block aspect-video min-h-11 w-full cursor-pointer overflow-hidden rounded-lg ring-offset-2 outline-none focus-visible:ring-4',
                        on && 'ring-b1-text ring-2'
                      )}
                    >
                      <YoutubeThumb
                        src={v.thumbnail}
                        alt=""
                        fill
                        sizes={THUMB_SIZES}
                        // 고르지 않은 칸은 그림만 흐리게 — 날짜 글씨는 늘 또렷하게(대비)
                        className={cn(
                          'object-cover transition-opacity',
                          !on &&
                            'opacity-70 group-hover:opacity-100 group-focus-visible:opacity-100'
                        )}
                      />
                      {/* 날짜는 단추 이름(aria-label)에도 그대로 — 음성 조작으로 «11.29» 를 말해도 찾게 */}
                      <span
                        aria-hidden
                        className="b1-mono text-caption absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 leading-none text-white"
                      >
                        {noticeDate(v).slice(5)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </Section>
  );
};

export const NoticeReel = () => {
  const feed = useHomeVideoFeed();
  if (feed.status === 'loading') return <Skeleton />;
  if (feed.notices.length === 0) return null;
  return <Notices notices={feed.notices} />;
};
