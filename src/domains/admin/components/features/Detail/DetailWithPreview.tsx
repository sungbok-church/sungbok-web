import { PreviewPane } from '@/domains/admin/components/features/PreviewPane';
import type { PreviewPayload } from '@/domains/admin/lib/preview';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader } from '@/shared/components/ui/empty';
import type { ReactNode } from 'react';

import { type DetailItem, DetailList } from './DetailList';

/**
 * 콘텐츠 상세의 몸(2026-11-30 C안) — 왼쪽은 공개 화면 그대로(미리보기 틀, 저장된 값), 오른쪽은 «기록»(분류 · 원본 · 주소 …
 * 화면에 보이지 않는 값과 등록 · 수정). 고치기는 머리의 [수정] 하나로 — 구역마다 [수정] 을 두지 않는다.
 */
export const DetailWithPreview = ({
  payload,
  empty,
  items,
  meta,
  title,
}: {
  /** 공개 화면으로 그릴 값 — 그릴 수 없으면(영상 없는 임시저장 등) null 과 empty 의 안내 */
  payload: PreviewPayload | null;
  empty?: string;
  /** 틀의 이름(낭독기) — 글 제목 */
  title: string;
  items: DetailItem[];
  /** 맨 아래 등록 · 수정 한 줄(RecordMeta) */
  meta: ReactNode;
}) => (
  <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
    {payload ? (
      <PreviewPane payload={payload} title={`공개 화면 미리보기 — ${title}`} />
    ) : (
      <Empty className="border">
        <EmptyHeader>
          <EmptyDescription>{empty ?? '공개 화면을 그릴 수 없습니다.'}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )}
    {/* 좁은 화면에서는 기록이 먼저 — 틀 안에 스크롤이 갇혀 아래 카드까지 내려가기 어렵지 않게 */}
    <Card size="sm" className="order-first lg:sticky lg:top-20 lg:order-none">
      <CardHeader>
        <CardTitle>기록</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <DetailList items={items} />
        {meta}
      </CardContent>
    </Card>
  </div>
);
