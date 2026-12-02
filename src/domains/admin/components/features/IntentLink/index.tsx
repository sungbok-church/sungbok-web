'use client';

import { useAdminNavigate } from '@/domains/admin/hooks/useAdminNavigate';
import { guardLeave, leaveHeld } from '@/domains/admin/lib/leaveGuard';
import Link from 'next/link';
import type { ComponentProps } from 'react';

/**
 * 관리자 화면의 링크 — Next 기본 미리 받기를 그대로 쓴다(ADR 0027 3번): 화면에 보이는 링크의 틀(미리 만든 화면)을 받아 두어
 * 누르는 즉시 그 화면의 틀(제목 · 머리 단추 · 폼)이 보이고, 서버에서 받는 내용(목록 줄 · 상세 값)은 뒤따라 온다.
 * 틀은 Vercel 캐시가 답해 화면을 다시 그리지 않지만 요청마다 proxy(로그인 확인)는 돈다 — 받은 틀은 약 5분(Next 기본) 들고 있어
 * 처음 접속 · 새로고침 때 28건(전체 관리 권한 · 대시보드 기준, 화면마다 구조 · 틀 2건), 옮길 때는 새로 보이는 링크만, 저장 뒤와
 * 5분이 지난 뒤 처음 옮길 때는 보이는 링크를 모두 다시 받는다(31건 안팎). 그래서 Vercel 방화벽의 /admin 요청 제한이 한 IP 60초 3000건이어야 한다(2026-11-28 사용자 결정 · deploy-and-env 7절).
 * 관리자 코드는 next/link 를 직접 쓰지 않고 이것을 쓴다(lint) — 미리 받기 방식을 한 곳에서 정하려고. 서버에 묻지 않고 화면 안에서
 * 바로 바꾸는 링크(GroupNav, data-in-place)는 미리 받을 것이 없어 보통 링크다. 저장하지 않은 폼이 있으면 옮기기 전에 묻는다.
 */
export const IntentLink = ({
  onNavigate,
  ...props
}: Omit<ComponentProps<typeof Link>, 'prefetch'>) => {
  const navigate = useAdminNavigate();
  return (
    <Link
      {...props}
      // 저장하지 않은 폼이 있으면 옮기기 전에 묻는다(lib/leaveGuard) — [나가기] 를 고르면 그때 옮긴다. 새 탭 열기(⌘ · Ctrl 누름)는
      // Next 가 이것을 부르지 않아 그대로 열린다
      onNavigate={e => {
        onNavigate?.(e);
        if (!leaveHeld() || typeof props.href !== 'string') return;
        e.preventDefault();
        const href = props.href;
        // [나가기] 뒤에도 링크의 뜻대로 — replace 링크는 기록을 남기지 않는다(scroll 은 Next 기본과 같게 맨 위로)
        guardLeave(() => navigate(href, { replace: props.replace }));
      }}
    />
  );
};
