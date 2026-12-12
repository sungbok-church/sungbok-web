import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  allowUnload,
  guardLeave,
  holdLeave,
  leaveHeld,
  pendingLeave,
  resolveLeave,
  subscribeLeave,
  unloadAllowed,
} from './leaveGuard';

const releases: (() => void)[] = [];
const hold = () => {
  const release = holdLeave();
  releases.push(release);
  return release;
};
afterEach(() => {
  releases.splice(0).forEach(r => r());
  resolveLeave(false);
});

describe('leaveGuard', () => {
  it('쓰던 폼이 없으면 바로 간다', () => {
    const go = vi.fn();
    guardLeave(go);
    expect(go).toHaveBeenCalledTimes(1);
    expect(pendingLeave()).toBeNull();
  });

  it('쓰던 폼이 있으면 가지 않고 묻는다 — [나가기] 면 가고, [계속 쓰기] 면 머문다', () => {
    hold();
    const listener = vi.fn();
    const unsubscribe = subscribeLeave(listener);
    const go = vi.fn();
    guardLeave(go);
    expect(go).not.toHaveBeenCalled();
    expect(pendingLeave()).not.toBeNull();
    expect(listener).toHaveBeenCalled();

    resolveLeave(false);
    expect(go).not.toHaveBeenCalled();
    expect(pendingLeave()).toBeNull();

    guardLeave(go);
    resolveLeave(true);
    expect(go).toHaveBeenCalledTimes(1);
    expect(pendingLeave()).toBeNull();
    unsubscribe();
  });

  it('폼마다 따로 잡고 놓는다 — 하나라도 잡고 있으면 막힌다. 같은 놓기를 두 번 불러도 다른 폼의 것을 풀지 않는다', () => {
    const a = hold();
    const b = hold();
    a();
    a();
    expect(leaveHeld()).toBe(true);
    b();
    expect(leaveHeld()).toBe(false);
  });

  it('일부러 페이지를 떠날 때(로그아웃 · 비밀번호 바꾼 뒤)는 브라우저가 다시 묻지 않게 표시한다', () => {
    expect(unloadAllowed()).toBe(false);
    allowUnload();
    expect(unloadAllowed()).toBe(true);
  });
});
