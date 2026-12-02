'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';

/** 줄에 이만큼 머물러야 미리 받는다 — 목록을 마우스로 훑을 때 줄마다 받지 않게 */
const PREFETCH_DELAY_MS = 100;

/**
 * 주보 · 교회앨범에서 다른 글 고르기 — 그 글의 주소로 옮긴다(서버가 그 글의 쪽 그림 · 사진만 실어 보낸다, 최적화 R5).
 * 기록을 쌓지 않는다(router.replace — «뒤로» 는 고른 글을 하나씩 되짚지 않고 이전 페이지로) · 스크롤은 그대로.
 * 옮기는 동안 selectedId 는 새로 고른 글(목록의 고름 표시를 바로 옮긴다), loading 이면 보던 화면을 흐리게.
 * 줄에 마우스 · 포커스가 잠시 머물면 prefetch — 누를 즈음엔 받아 두어 대부분 바로 바뀐다.
 */
export const useDetailSelect = (basePath: string, currentId: string | undefined) => {
  const router = useRouter();
  const [loading, startTransition] = useTransition();
  const [target, setTarget] = useState<string | null>(null);
  const hrefOf = (id: string) => `${basePath}/${encodeURIComponent(id)}`;
  // 옮기는 중이 아니면(도착 · 실패) 보고 있는 글이 고른 글
  const selectedId = loading && target !== null ? target : currentId;

  const select = (id: string) => {
    if (id === selectedId) return;
    setTarget(id);
    startTransition(() => router.replace(hrefOf(id), { scroll: false }));
  };
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const prefetch = (id: string) => {
    window.clearTimeout(timer.current);
    if (id === currentId) return;
    timer.current = window.setTimeout(() => router.prefetch(hrefOf(id)), PREFETCH_DELAY_MS);
  };
  return { selectedId, loading, select, prefetch };
};
