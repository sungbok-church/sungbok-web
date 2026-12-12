'use client';

import { Button } from '@/shared/components/ui/button';
import { Separator } from '@/shared/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/components/ui/tooltip';
import { ArrowDownIcon, ArrowUpIcon, XIcon } from 'lucide-react';
import type { ReactElement, ReactNode, Ref } from 'react';

/** 아이콘 단추 + 풍선 도움말 — 아이콘만으로는 무엇인지 모른다(2026-12-12 사용자) */
const Tip = ({ tip, button, icon }: { tip: string; button: ReactElement; icon: ReactNode }) => (
  <Tooltip>
    <TooltipTrigger render={button}>{icon}</TooltipTrigger>
    <TooltipContent>{tip}</TooltipContent>
  </Tooltip>
);

/**
 * 줄 목록 한 줄의 [위로] [아래로] | [빼기] — 줄 목록(RowList) · 파일 칸(FileListField)이 같이 쓴다.
 * 32px 단추 · 풍선 도움말, [빼기] 는 구분선으로 떼어 놓는다([아래로] 를 누르려다 빼지 않게, 2026-12-12 사용자).
 * 단추 이름은 «{name} 위로» 꼴. 옮기기 단추는 onUp · onDown 을 줄 때만(한 줄뿐이면 옮길 데가 없다).
 */
export const RowControls = ({
  name,
  disabled,
  first,
  last,
  removeDisabled = false,
  onUp,
  onDown,
  onRemove,
  upRef,
  downRef,
  removeRef,
}: {
  /** «2번째 단계» · «2쪽» */
  name: string;
  /** 저장하는 동안 — 모두 막는다 */
  disabled: boolean;
  first: boolean;
  last: boolean;
  /** 빼면 안 될 때(한 줄은 남기는 목록) */
  removeDisabled?: boolean;
  onUp?: () => void;
  onDown?: () => void;
  onRemove: () => void;
  upRef?: Ref<HTMLButtonElement>;
  downRef?: Ref<HTMLButtonElement>;
  removeRef?: Ref<HTMLButtonElement>;
}) => (
  <div className="flex shrink-0 items-center gap-1">
    {onUp && onDown && (
      <>
        <Tip
          tip="위로"
          icon={<ArrowUpIcon />}
          button={
            <Button
              ref={upRef}
              type="button"
              size="icon"
              variant="ghost"
              aria-label={`${name} 위로`}
              disabled={disabled || first}
              onClick={onUp}
            />
          }
        />
        <Tip
          tip="아래로"
          icon={<ArrowDownIcon />}
          button={
            <Button
              ref={downRef}
              type="button"
              size="icon"
              variant="ghost"
              aria-label={`${name} 아래로`}
              disabled={disabled || last}
              onClick={onDown}
            />
          }
        />
        <Separator orientation="vertical" className="mx-1 my-1.5" />
      </>
    )}
    <Tip
      tip="빼기"
      icon={<XIcon />}
      button={
        <Button
          ref={removeRef}
          type="button"
          size="icon"
          variant="destructive"
          aria-label={`${name} 빼기`}
          disabled={disabled || removeDisabled}
          onClick={onRemove}
        />
      }
    />
  </div>
);
