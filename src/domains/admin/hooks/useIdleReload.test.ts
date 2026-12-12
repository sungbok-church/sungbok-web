// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useIdleReload } from './useIdleReload';

const LIMIT = 10_000;
const RETRY = 1_000;

describe('useIdleReload — 이 탭에서 오래 아무것도 하지 않으면 한 번 부른다', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('입력 없이 한도가 지나면 한 번 부른다', () => {
    const onIdle = vi.fn();
    renderHook(() => useIdleReload(onIdle, LIMIT, RETRY));
    act(() => vi.advanceTimersByTime(LIMIT - 1));
    expect(onIdle).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onIdle).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(LIMIT * 3));
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it.each(['keydown', 'pointerdown', 'wheel', 'touchstart', 'mousemove'])(
    '%s 가 있으면 그때부터 다시 센다',
    type => {
      const onIdle = vi.fn();
      renderHook(() => useIdleReload(onIdle, LIMIT, RETRY));
      act(() => vi.advanceTimersByTime(LIMIT - 1000));
      act(() => {
        window.dispatchEvent(new Event(type));
      });
      act(() => vi.advanceTimersByTime(LIMIT - 1));
      expect(onIdle).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(1));
      expect(onIdle).toHaveBeenCalledTimes(1);
    }
  );

  it('잠자기에서 깨어 탭이 다시 보일 때 한도가 지났으면 바로 부른다(멈춘 타이머를 기다리지 않는다)', () => {
    const onIdle = vi.fn();
    renderHook(() => useIdleReload(onIdle, LIMIT, RETRY));
    // 타이머는 돌지 않고 시계만 간 상태(노트북 덮개를 닫았다 연 때)
    vi.setSystemTime(Date.now() + LIMIT + 1);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it('부른 쪽이 «아직» 이라 하면(false — 다른 탭이 세션을 살려 둠) retryMs 뒤에 다시 부른다', async () => {
    const onIdle = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    renderHook(() => useIdleReload(onIdle, LIMIT, RETRY));
    await act(async () => vi.advanceTimersByTime(LIMIT));
    expect(onIdle).toHaveBeenCalledTimes(1);
    await act(async () => vi.advanceTimersByTime(RETRY - 1));
    expect(onIdle).toHaveBeenCalledTimes(1);
    await act(async () => vi.advanceTimersByTime(1));
    expect(onIdle).toHaveBeenCalledTimes(2);
    await act(async () => vi.advanceTimersByTime(LIMIT * 3));
    expect(onIdle).toHaveBeenCalledTimes(2);
  });

  it('«아직» 뒤에 입력이 있으면 한도를 처음부터 센다', async () => {
    const onIdle = vi.fn().mockResolvedValue(false);
    renderHook(() => useIdleReload(onIdle, LIMIT, RETRY));
    await act(async () => vi.advanceTimersByTime(LIMIT));
    act(() => {
      window.dispatchEvent(new Event('keydown'));
    });
    await act(async () => vi.advanceTimersByTime(LIMIT - 1));
    expect(onIdle).toHaveBeenCalledTimes(1);
    await act(async () => vi.advanceTimersByTime(1));
    expect(onIdle).toHaveBeenCalledTimes(2);
  });

  it('묻는 동안 탭이 다시 보이거나 입력이 와도 두 번 부르지 않는다', async () => {
    let answer!: (v: boolean) => void;
    const onIdle = vi.fn(() => new Promise<boolean>(r => (answer = r)));
    renderHook(() => useIdleReload(onIdle, LIMIT, RETRY));
    await act(async () => vi.advanceTimersByTime(LIMIT));
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await act(async () => vi.advanceTimersByTime(RETRY * 2));
    expect(onIdle).toHaveBeenCalledTimes(1);
    await act(async () => answer(true));
  });

  it('묻는 동안 화면이 사라지면 «아직» 이 와도 다시 걸지 않는다', async () => {
    let answer!: (v: boolean) => void;
    const onIdle = vi.fn(() => new Promise<boolean>(r => (answer = r)));
    const { unmount } = renderHook(() => useIdleReload(onIdle, LIMIT, RETRY));
    await act(async () => vi.advanceTimersByTime(LIMIT));
    unmount();
    await act(async () => answer(false));
    await act(async () => vi.advanceTimersByTime(LIMIT * 2));
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it('화면이 사라지면(다른 화면 · 숨김) 부르지 않는다', () => {
    const onIdle = vi.fn();
    const { unmount } = renderHook(() => useIdleReload(onIdle, LIMIT, RETRY));
    unmount();
    act(() => vi.advanceTimersByTime(LIMIT * 2));
    expect(onIdle).not.toHaveBeenCalled();
  });
});
