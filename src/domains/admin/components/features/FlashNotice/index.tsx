'use client';

import { takeFlash } from '@/domains/admin/lib/flashNotice';
import { useToastManager } from '@/shared/components/ui/toast';
import { useEffect } from 'react';

/**
 * 페이지를 통째로 새로 받기 전에 남겨 둔 알림을 한 번 띄운다(flashNotice — 비밀번호를 바꾼 뒤 대시보드).
 * 알림 상자(Toaster) 안에 둔다 — 그 상자의 관리자로 띄워야 상자가 아직 귀 기울이기 전이어도 빠지지 않는다.
 */
export const FlashNotice = () => {
  // add 만 꺼낸다 — 관리자 값 전체는 알림이 뜨고 닫힐 때마다 새로 만들어진다
  const { add } = useToastManager();
  useEffect(() => {
    const message = takeFlash(window.sessionStorage);
    if (message) add({ type: 'success', title: message });
  }, [add]);
  return null;
};
