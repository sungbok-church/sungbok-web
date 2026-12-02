import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useDetailSelect } from './useDetailSelect';

const router = vi.hoisted(() => ({ replace: vi.fn(), prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

beforeEach(() => {
  router.replace.mockReset();
  router.prefetch.mockReset();
});

describe('useDetailSelect — 주보 · 앨범에서 다른 글 고르기', () => {
  it('고르면 그 글의 주소로 옮긴다 — 기록을 쌓지 않고(«뒤로» 는 이전 페이지) 스크롤은 그대로', () => {
    const { result } = renderHook(() => useDetailSelect('/news/bulletin', '2026-11-29'));
    act(() => result.current.select('2026-11-22'));
    expect(router.replace).toHaveBeenCalledWith('/news/bulletin/2026-11-22', { scroll: false });
  });

  it('보고 있는 글을 다시 고르면 옮기지 않는다', () => {
    const { result } = renderHook(() => useDetailSelect('/news/bulletin', '2026-11-29'));
    act(() => result.current.select('2026-11-29'));
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('줄에 마우스 · 포커스가 잠시 머물면 그 글을 미리 받는다 — 목록을 훑을 때 줄마다 받지 않게, 보고 있는 글은 빼고 · 주소는 인코딩', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useDetailSelect('/news/album', '1000'));
    act(() => {
      result.current.prefetch('1001');
      result.current.prefetch('1002');
    });
    act(() => vi.advanceTimersByTime(150));
    expect(router.prefetch.mock.calls).toEqual([['/news/album/1002']]);
    act(() => result.current.prefetch('1000'));
    act(() => result.current.prefetch('행사 1'));
    act(() => vi.advanceTimersByTime(150));
    expect(router.prefetch.mock.calls.at(-1)).toEqual(['/news/album/%ED%96%89%EC%82%AC%201']);
    expect(router.prefetch).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it('지금 고른 글은 보고 있는 글 — 옮기는 동안만 새로 고른 글', () => {
    const { result } = renderHook(() => useDetailSelect('/news/album', '1000'));
    expect(result.current.selectedId).toBe('1000');
    expect(result.current.loading).toBe(false);
  });
});
