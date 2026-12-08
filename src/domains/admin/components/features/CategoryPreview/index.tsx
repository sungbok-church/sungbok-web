'use client';

import type { PreviewVideo } from '@/domains/admin/api/server/worshipVideos.server';
import { videosOf } from '@/domains/admin/lib/categoryVideos';
import { Badge } from '@/shared/components/ui/badge';
import { cn } from '@/shared/lib/utils';

export type PreviewCategory = { key: string; name: string; playlists: string[] };

/**
 * 예배 영상 미리보기(ADR 0034) — 홈페이지 설교 목록의 카테고리 줄 · 고른 카테고리의 영상 수 · 최근 영상. 재생목록이 없는
 * 카테고리는 홈페이지처럼 줄에 없다. marker 면 고치는 자리(카테고리 줄)를 파란 테두리로 짚고, 고른 카테고리에 동그라미.
 */
export const CategoryPreview = ({
  categories,
  rows,
  selected,
  onSelect,
  marker = false,
  limit = 8,
}: {
  categories: readonly PreviewCategory[];
  rows: readonly PreviewVideo[];
  /** 고른 카테고리 key — null 이면 «전체» */
  selected: string | null;
  onSelect: (key: string | null) => void;
  marker?: boolean;
  limit?: number;
}) => {
  const shown = categories.filter(c => c.playlists.length > 0);
  const cat = categories.find(c => c.key === selected);
  const videos = videosOf(rows, cat ? [cat] : categories);
  return (
    <div className="flex flex-col gap-4">
      <div
        className={cn(
          'relative',
          marker && 'border-primary mt-2 rounded-xl border-2 px-3 pt-4 pb-3'
        )}
      >
        {marker && <Badge className="absolute -top-3 left-3">카테고리</Badge>}
        <div className="flex flex-wrap gap-2">
          {[{ key: null, name: '전체' }, ...shown].map(c => {
            const on = (cat?.key ?? null) === c.key;
            return (
              <button
                key={c.key ?? 'all'}
                type="button"
                aria-pressed={on}
                onClick={() => onSelect(c.key)}
                className={cn(
                  'rounded-full border px-3 py-1 text-sm',
                  on ? 'bg-primary text-primary-foreground border-transparent' : 'bg-background',
                  marker && on && c.key && 'ring-primary/40 ring-4 ring-offset-2'
                )}
              >
                {c.name}
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-sm">
        {cat ? `«${cat.name}»` : '전체'} 영상 <strong>{videos.length}편</strong>
      </p>
      {videos.length === 0 ? (
        <p className="text-muted-foreground text-sm">영상 없음</p>
      ) : (
        <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 xl:grid-cols-4">
          {videos.slice(0, limit).map(v => (
            <li key={v.video_id} className="flex flex-col gap-1">
              {/* eslint-disable-next-line @next/next/no-img-element -- 유튜브가 주는 썸네일 그대로(ADR 0013) */}
              <img
                src={v.thumbnail}
                alt=""
                loading="lazy"
                className="aspect-video w-full rounded object-cover"
              />
              <span className="line-clamp-2 text-xs">{v.title}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
