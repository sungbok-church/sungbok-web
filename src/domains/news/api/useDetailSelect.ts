'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';

/** 줄에 이만큼 머물러야 미리 받는다 — 목록을 마우스로 훑을 때 줄마다 받지 않게 */
const PREFETCH_DELAY_MS = 100;

/**
 * 다른 글을 받는 동안 보던 화면을 흐리게(주보 · 교회앨범 공용) — DIM_BASE 는 늘, DIMMED 는 loading 일 때.
 * 150ms 기다렸다가 흐린다 — 미리 받아 두어 금방 끝나면 흐렸다 돌아오는 깜빡임이 없게. 움직임 줄이기면 전환만 즉시
 * (transition-none 은 기다림까지 지워 그때만 깜빡인다)
 */
export const DIM_BASE = 'transition-opacity duration-base motion-reduce:duration-0';
export const DIMMED = 'opacity-60 delay-150';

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
