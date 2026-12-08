import { PreviewPane } from '@/domains/admin/components/features/PreviewPane';
import type { PreviewPayload, PreviewTarget } from '@/domains/admin/lib/preview';
import { Empty, EmptyDescription, EmptyHeader } from '@/shared/components/ui/empty';
import { cn } from '@/shared/lib/utils';
import type { ReactNode } from 'react';

/**
 * 수정 화면 C안(2026-11-30 사용자 결정) — 왼쪽은 공개 화면 그대로(고치는 값을 바로 보낸다), 오른쪽은 좁은 편집 패널.
 * 좁은 화면에서는 패널이 먼저(고치는 일이 먼저), 미리보기는 그 아래. 패널은 넓은 화면에서 머리 밑에 붙어 따라온다.
 */
export const EditWithPreview = ({
  payload,
  empty,
  title,
  target,
  stickyPreview = false,
  children,
}: {
  /** 편집 패널이 화면보다 길 때(섬기는 이들 · 양육·훈련) — 미리보기가 따라와 아래 칸을 고칠 때도 보이게 */
  stickyPreview?: boolean;
  /** 고치는 자리(탭) — 미리보기가 그 자리로 옮긴다 */
  target?: PreviewTarget;
  /** 지금 값 — 그릴 수 없으면(사진이 아직 없음 등) null 과 empty 의 안내 */
  payload: PreviewPayload | null;
  empty?: string;
  /** 틀의 이름(낭독기) */
  title: string;
  /** 편집 패널(카드 · 탭) */
  children: ReactNode;
}) => (
  <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
    <div className={cn('order-last min-w-0 lg:order-none', stickyPreview && 'lg:sticky lg:top-20')}>
      {payload ? (
        <PreviewPane payload={payload} title={title} target={target} />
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
    <div className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-20">{children}</div>
  </div>
);
