'use client';

import type { PreviewVideo, VideoSection } from '@/domains/admin/api/server/worshipVideos.server';
import { CategoryPreview } from '@/domains/admin/components/features/CategoryPreview';
import { DetailList } from '@/domains/admin/components/features/Detail/DetailList';
import { videosOf } from '@/domains/admin/lib/categoryVideos';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { type ReactNode, useState } from 'react';

/**
 * 예배 영상 › 분류 상세(ADR 0034) — 다른 상세처럼 왼쪽 미리보기(카테고리를 눌러 볼 수 있다) · 오른쪽 «기록».
 * 고치기는 머리의 [수정] 하나로.
 */
export const WorshipVideoDetail = ({
  section,
  rows,
  meta,
}: {
  section: VideoSection;
  rows: PreviewVideo[];
  /** 맨 아래 수정 시각 · 사람(RecordMeta) */
  meta: ReactNode;
}) => {
  const [selected, setSelected] = useState<string | null>(null);
  const categories = section.categories.map(c => ({ key: c.id, ...c }));
  const playlists = new Set(categories.flatMap(c => c.playlists)).size;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>미리보기</CardTitle>
        </CardHeader>
        <CardContent>
          <CategoryPreview
            categories={categories}
            rows={rows}
            selected={selected}
            onSelect={setSelected}
            limit={12}
          />
        </CardContent>
      </Card>
      <Card size="sm" className="order-first lg:sticky lg:top-20 lg:order-none">
        <CardHeader>
          <CardTitle>기록</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <DetailList
            items={[
              { label: '주소', value: section.path },
              { label: '카테고리', value: `${categories.length}개` },
              { label: '재생목록', value: `${playlists}개` },
              { label: '영상', value: `${videosOf(rows, categories).length}편` },
            ]}
          />
          {meta}
        </CardContent>
      </Card>
    </div>
  );
};
