'use client';

import { pendingLeave, resolveLeave, subscribeLeave } from '@/domains/admin/lib/leaveGuard';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/components/ui/alert-dialog';
import { useSyncExternalStore } from 'react';

/**
 * 저장하지 않은 폼이 있을 때 화면 안에서 옮기려 하면 묻는 창(lib/leaveGuard) — 관리자 틀에 하나. 쓰던 내용은 임시 보관이 있는
 * 화면이면 다시 열었을 때 불러올 수 있지만, 사용자 등록 · 새가족 · 올리던 파일은 남지 않아 «사라질 수 있습니다» 로 쓴다.
 */
export const LeaveGuardDialog = () => {
  const open = useSyncExternalStore(
    subscribeLeave,
    () => pendingLeave() !== null,
    () => false
  );
  return (
    <AlertDialog
      open={open}
      onOpenChange={next => {
        if (!next) resolveLeave(false);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>저장하지 않고 나갈까요?</AlertDialogTitle>
          <AlertDialogDescription>저장하지 않은 내용은 사라질 수 있습니다.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>계속 쓰기</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => resolveLeave(true)}>
            나가기
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
