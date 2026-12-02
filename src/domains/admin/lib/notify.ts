// Server Action 결과를 토스트로 알린다(설계 6.10 «알림 · 확인»). 관리자 화면(클라이언트)에서만 쓴다.
import { toast } from '@/shared/components/ui/toast';

import type { ActionResult } from './actionResult';

export type ToastButton = { label: string; onClick: () => void };

export const notifyResult = (result: ActionResult<unknown>, button?: ToastButton) => {
  // 버튼(«되돌리기» 등)을 누르면 그 알림을 닫는다 — 알림의 버튼은 눌러도 닫히지 않아, 한 번 더 누르면 같은 일을 또 해
  // «찾는 항목이 없습니다» 가 함께 뜬다
  const id: string = toast.add({
    type: result.ok ? 'success' : 'error',
    title: result.ok ? (result.message ?? '저장했습니다.') : result.error.message,
    ...(button && {
      actionProps: {
        children: button.label,
        onClick: () => {
          toast.close(id);
          button.onClick();
        },
      },
    }),
  });
};
