// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NAVIGATION_START } from '../lib/navigationProgress';
import { useAdminNavigate } from './useAdminNavigate';

const push = vi.hoisted(() => vi.fn());
const replace = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, replace }) }));

afterEach(() => vi.clearAllMocks());

describe('useAdminNavigate — router.push 로 옮길 때 진행 표시줄도 켠다', () => {
  it('다른 화면이면 표시줄 신호를 보내고 옮긴다', () => {
    const heard = vi.fn();
    window.addEventListener(NAVIGATION_START, heard);
    const { result } = renderHook(() => useAdminNavigate());
    result.current('/admin/groups');
    expect(heard).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith('/admin/groups');
    window.removeEventListener(NAVIGATION_START, heard);
  });

  it('지금 화면으로 옮겨도 갈 곳을 실어 알린다 — 앞서 누른 이동을 대신하므로 뼈대 · 표시줄이 거둔다(표시줄은 새로 켜지 않는다)', () => {
    const heard: string[] = [];
    const listen = (e: Event) => heard.push((e as CustomEvent<{ href: string }>).detail.href);
    window.addEventListener(NAVIGATION_START, listen);
    const { result } = renderHook(() => useAdminNavigate());
    result.current(window.location.pathname + window.location.search);
    expect(heard).toEqual([window.location.href]);
    expect(push).toHaveBeenCalledTimes(1);
    window.removeEventListener(NAVIGATION_START, listen);
  });

  it('replace 를 주면 기록을 남기지 않고 옮긴다(replace 링크를 나가기 확인 뒤에 옮길 때)', () => {
    const { result } = renderHook(() => useAdminNavigate());
    result.current('/admin/groups', { replace: true });
    expect(replace).toHaveBeenCalledWith('/admin/groups');
    expect(push).not.toHaveBeenCalled();
  });
});
