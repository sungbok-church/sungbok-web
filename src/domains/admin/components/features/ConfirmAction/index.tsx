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
import { useOnHide } from '@/shared/lib/hooks/useOnHide';
import { type ReactElement, type RefObject, useState } from 'react';

export type ConfirmKind =
  | 'trash'
  | 'purge'
  | 'delete'
  | 'deleteVideoMenu'
  | 'unpublish'
  | 'deactivate'
  | 'deactivateGroup'
  | 'reset'
  | 'makeDefault';

// 문구는 설계 6.10 «알림 · 확인» 에 고정돼 있다. 끄기는 대상마다 뜻이 달라 사용자(deactivate) · 그룹(deactivateGroup)을 나눈다.
// 확인 단추 색(ADR 0029 — 하는 일별 색): 되돌릴 수 있는 지우기(휴지통)는 연한 빨강, 되돌릴 수 없는 지우기는 빨강 채움.
type Tone = 'default' | 'destructive' | 'danger';
const COPY: Record<ConfirmKind, { title: string; body: string; action: string; tone: Tone }> = {
  trash: {
    title: '휴지통으로 보낼까요?',
    body: '30일 안에 복구할 수 있습니다.',
    action: '휴지통으로',
    tone: 'destructive',
  },
  purge: {
    title: '완전히 지울까요?',
    body: '되돌릴 수 없습니다.',
    action: '완전히 지우기',
    tone: 'danger',
  },
  // 한 번도 쓰이지 않은 사용자 · 그룹 · 분류 · 코드 지우기(2026-11-30) — 메뉴 · 단추 이름 «삭제» 와 같은 말로
  delete: {
    title: '지울까요?',
    body: '되돌릴 수 없습니다.',
    action: '삭제',
    tone: 'danger',
  },
  // 영상 분류 지우기(ADR 0034) — 공개 메뉴 · 페이지가 사라지고 받아 둔 영상 줄도 지워진다(유튜브의 영상은 그대로)
  deleteVideoMenu: {
    title: '이 분류를 삭제할까요?',
    body: '안의 카테고리 · 영상도 함께 삭제됩니다. 되돌릴 수 없습니다.',
    action: '삭제',
    tone: 'danger',
  },
  unpublish: {
    title: '임시저장으로 바꿀까요?',
    body: '사이트에서 사라집니다.',
    action: '임시저장으로',
    tone: 'default',
  },
  reset: {
    title: '비밀번호를 초기화할까요?',
    body: '지금 비밀번호로는 더 로그인할 수 없고, 새 임시 비밀번호를 전달해야 합니다.',
    action: '초기화',
    tone: 'default',
  },
  deactivate: {
    title: '끌까요?',
    body: '끄면 로그인 · 선택 목록에서 빠집니다. 다시 켤 수 있습니다.',
    action: '끄기',
    tone: 'default',
  },
  deactivateGroup: {
    title: '그룹을 끌까요?',
    body: '끄면 구성원이 이 그룹으로 받은 권한을 쓸 수 없고, 선택 목록에서 빠집니다. 다시 켤 수 있습니다.',
    action: '끄기',
    tone: 'default',
  },
  // 홈 히어로 «기본으로 정하기»(2026-12-02 사용자 결정) — 그 모습에 정해 둔 기간이 지워진다(되돌릴 수 없다). 오늘 기간이 걸린
  // 다른 모습이 있으면 홈은 그 모습이 먼저라(pickHomeHero) «바로 보입니다» 라고 쓰지 않는다
  makeDefault: {
    title: '기본으로 정할까요?',
    body: '기간을 정한 모습이 없는 날 홈에 이 모습이 보입니다. 이 모습에 정해 둔 보이기 기간은 지워집니다.',
    action: '기본으로 정하기',
    tone: 'default',
  },
};

type Props = {
  kind: ConfirmKind;
  onConfirm: () => Promise<ActionResult<unknown>>;
  /** 성공 토스트에 함께 다는 버튼(휴지통 → «되돌리기») */
  undo?: ToastButton;
  /** 닫힌 뒤 포커스를 둘 곳 — 지운 줄의 단추는 줄과 함께 사라진다(이웃 줄로) */
  finalFocus?: RefObject<HTMLElement | null>;
  /** 실패했을 때(창은 열어 둔다) — 충돌이면 화면을 새로 읽는 등 */
  onFailed?: () => void;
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
export const ConfirmAction = ({
  kind,
  trigger,
  onConfirm,
  undo,
  finalFocus,
  onFailed,
  ...controlled
}: Props) => {
  const [ownOpen, setOwnOpen] = useState(false);
  const round = useOnHide(() => setOwnOpen(false)); // 밖에서 여는 창은 연 쪽이 닫는다
  const open = controlled.open ?? ownOpen;
  const setOpen = controlled.onOpenChange ?? setOwnOpen;
  const { pending, run } = useAdminAction();
  const copy = COPY[kind];

  const confirm = () =>
    run(
      onConfirm,
      result => {
        if (result.ok) setOpen(false);
        else onFailed?.();
      },
      undo
    );

  return (
    <AlertDialog key={round} open={open} onOpenChange={setOpen}>
      {trigger && <AlertDialogTrigger render={trigger} />}
      <AlertDialogContent finalFocus={finalFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.title}</AlertDialogTitle>
          <AlertDialogDescription>{copy.body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>취소</AlertDialogCancel>
          <AlertDialogAction variant={copy.tone} disabled={pending} onClick={confirm}>
            {pending && <Spinner data-icon="inline-start" />}
            {copy.action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
