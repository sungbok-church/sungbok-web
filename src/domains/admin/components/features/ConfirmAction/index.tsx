'use client';

import type { ActionResult } from '@/domains/admin/lib/actionResult';
import type { ToastButton } from '@/domains/admin/lib/notify';
import { useAdminAction } from '@/domains/admin/hooks/useAdminAction';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/components/ui/alert-dialog';
import { Spinner } from '@/shared/components/ui/spinner';
import { type ReactElement, useState } from 'react';

export type ConfirmKind =
  'trash' | 'purge' | 'delete' | 'unpublish' | 'deactivate' | 'deactivateGroup' | 'reset';

// 문구는 설계 6.10 «알림 · 확인» 에 고정돼 있다. 끄기는 대상마다 뜻이 달라 사용자(deactivate) · 그룹(deactivateGroup)을 나눈다.
const COPY: Record<ConfirmKind, { title: string; body: string; action: string; danger: boolean }> =
  {
    trash: {
      title: '휴지통으로 보낼까요?',
      body: '30일 안에 복구할 수 있습니다.',
      action: '휴지통으로',
      danger: false,
    },
    purge: {
      title: '완전히 지울까요?',
      body: '되돌릴 수 없습니다.',
      action: '완전히 지우기',
      danger: true,
    },
    // 한 번도 쓰이지 않은 사용자 · 그룹 · 분류 · 코드 지우기(2026-11-30) — 메뉴 · 단추 이름 «삭제» 와 같은 말로
    delete: {
      title: '지울까요?',
      body: '되돌릴 수 없습니다.',
      action: '삭제',
      danger: true,
    },
    unpublish: {
      title: '임시저장으로 바꿀까요?',
      body: '사이트에서 사라집니다.',
      action: '임시저장으로',
      danger: false,
    },
    reset: {
      title: '비밀번호를 초기화할까요?',
      body: '지금 비밀번호로는 더 로그인할 수 없고, 새 임시 비밀번호를 전달해야 합니다.',
      action: '초기화',
      danger: false,
    },
    deactivate: {
      title: '끌까요?',
      body: '끄면 로그인 · 선택 목록에서 빠집니다. 다시 켤 수 있습니다.',
      action: '끄기',
      danger: false,
    },
    deactivateGroup: {
      title: '그룹을 끌까요?',
      body: '끄면 구성원이 이 그룹으로 받은 권한을 쓸 수 없고, 선택 목록에서 빠집니다. 다시 켤 수 있습니다.',
      action: '끄기',
      danger: false,
    },
  };

type Props = {
  kind: ConfirmKind;
  onConfirm: () => Promise<ActionResult<unknown>>;
  /** 성공 토스트에 함께 다는 버튼(휴지통 → «되돌리기») */
  undo?: ToastButton;
} & (
  | {
      /** 창을 여는 버튼 — Base UI `render` 로 그린다 */
      trigger: ReactElement;
      open?: never;
      onOpenChange?: never;
    }
  | {
      /** 버튼 없이 밖에서 연다(«더 보기» 메뉴의 항목 등) — 메뉴는 고르면 닫히며 사라지므로 창을 메뉴 밖에 둔다 */
      trigger?: never;
      open: boolean;
      onOpenChange: (open: boolean) => void;
    }
);

/** 지우기 · 끄기처럼 되돌리기 어려운 동작 앞의 확인 창. 결과는 토스트로 알린다. */
export const ConfirmAction = ({ kind, trigger, onConfirm, undo, ...controlled }: Props) => {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = controlled.open ?? ownOpen;
  const setOpen = controlled.onOpenChange ?? setOwnOpen;
  const { pending, run } = useAdminAction();
  const copy = COPY[kind];

  const confirm = () =>
    run(
      onConfirm,
      result => {
        if (result.ok) setOpen(false);
      },
      undo
    );

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      {trigger && <AlertDialogTrigger render={trigger} />}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.title}</AlertDialogTitle>
          <AlertDialogDescription>{copy.body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>취소</AlertDialogCancel>
          <AlertDialogAction
            variant={copy.danger ? 'destructive' : 'default'}
            disabled={pending}
            onClick={confirm}
          >
            {pending && <Spinner data-icon="inline-start" />}
            {copy.action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
