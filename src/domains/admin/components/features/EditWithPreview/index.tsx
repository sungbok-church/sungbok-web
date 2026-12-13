'use client';

import { PreviewPane } from '@/domains/admin/components/features/PreviewPane';
import type { PreviewPayload, PreviewSpot, PreviewTarget } from '@/domains/admin/lib/preview';
import { firstSpot, focusFieldIds } from '@/domains/admin/lib/previewSpot';
import { Empty, EmptyDescription, EmptyHeader } from '@/shared/components/ui/empty';
import { cn } from '@/shared/lib/utils';
import { type ReactNode, useState } from 'react';

/**
 * 수정 화면 C안(2026-11-30 사용자 결정) — 왼쪽은 공개 화면 그대로(고치는 값을 바로 보낸다), 오른쪽은 좁은 편집 패널.
 * 좁은 화면에서는 패널이 먼저(고치는 일이 먼저), 미리보기는 그 아래. 패널은 넓은 화면에서 머리 밑에 붙어 따라온다.
 * 고치는 자리 표시(2026-12-13 사용자 — 시안 A): 탭을 고르면 그 탭의 자리(spot), 칸에 들어가면 그 칸의 자리(spotOf)에 미리보기가
 * 테두리와 칸 이름을 붙인다. 나중에 고른 쪽이 이긴다 — 칸에 들어간 뒤 탭을 바꾸면 탭의 자리로.
 */
export const EditWithPreview = ({
  payload,
  empty,
  title,
  target,
  spot,
  spotOf,
  tabKey,
  stickyPreview = false,
  children,
}: {
  /** 편집 패널이 화면보다 길 때(섬기는 이들 · 양육·훈련) — 미리보기가 따라와 아래 칸을 고칠 때도 보이게 */
  stickyPreview?: boolean;
  /** 고치는 자리(탭) — 미리보기가 그 자리로 옮긴다 */
  target?: PreviewTarget;
  /** 지금 탭의 자리(탭이 없는 화면은 비운다) */
  spot?: PreviewSpot | null;
  /** 칸의 id → 그 칸의 자리(없으면 null — 탭의 자리로) */
  spotOf?: (fieldId: string) => PreviewSpot | null;
  /** 지금 탭(탭이 있는 화면) — 바뀌면 칸의 자리를 버리고 탭의 자리로 */
  tabKey?: string | number;
  /** 지금 값 — 그릴 수 없으면(사진이 아직 없음 등) null 과 empty 의 안내 */
  payload: PreviewPayload | null;
  empty?: string;
  /** 틀의 이름(낭독기) */
  title: string;
  /** 편집 패널(카드 · 탭) */
  children: ReactNode;
}) => {
  // 들어간 칸의 id 후보 — 자리는 그릴 때마다 지금 값으로 다시 센다(줄을 더하거나 주 · 이름을 지웠다 다시 치면 공개 화면의 줄
  // 순서가 바뀐다). 짝이 없으면(빈 줄 등) 탭의 자리
  const [focusIds, setFocusIds] = useState<readonly string[]>([]);
  // 탭이 바뀌면 칸의 자리를 버린다 — 누를 때(Safari 는 눌러도 포커스가 가지 않는다)도, 저장 오류로 폼이 탭을 열 때도. 탭의 «자리»
  // 가 아니라 탭 값으로 본다: 양육·훈련은 주를 지우면 그 코스가 숨어 자리가 바뀌는데, 다시 치면 고치던 칸을 가리켜야 한다
  const [seenTab, setSeenTab] = useState(tabKey);
  if (seenTab !== tabKey) {
    setSeenTab(tabKey);
    setFocusIds([]);
  }
  const active = (spotOf && firstSpot(focusIds, spotOf)) ?? spot ?? null;
  const marking = spot !== undefined || spotOf !== undefined;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div
        className={cn('order-last min-w-0 lg:order-none', stickyPreview && 'lg:sticky lg:top-20')}
      >
        {payload ? (
          <PreviewPane
            payload={payload}
            title={title}
            target={target}
            spot={marking ? active : undefined}
          />
        ) : (
          <Empty className="border">
            <EmptyHeader>
              <EmptyDescription>
                {empty ?? '값을 넣으면 공개 화면이 여기에 보입니다.'}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </div>
      <div
        className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-20"
        onFocus={
          spotOf &&
          (e => {
            // 떠 있는 창(날짜 고르기 · 목록)의 포커스는 React 트리를 타고 올라온다 — 패널 밖이니 고르던 칸을 그대로 둔다
            if (!e.currentTarget.contains(e.target)) return;
            setFocusIds(focusFieldIds(e.target, e.currentTarget));
          })
        }
      >
        {children}
      </div>
    </div>
  );
};
