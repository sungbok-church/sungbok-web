import { describe, expect, it, vi } from 'vitest';

import { reloadIfSignedOut } from './idleProbe';

describe('reloadIfSignedOut — 오래 쉰 탭: 서버에 묻고, 로그아웃됐을 때만 새로 받는다', () => {
  it('로그인 화면으로 넘겨 보내면(redirect — 8시간이 지나 끊김) 새로 받고 true', async () => {
    const reload = vi.fn();
    await expect(reloadIfSignedOut(async () => 'redirect', reload)).resolves.toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it.each(['ok', 'error'] as const)(
    '%s 면(세션이 살아 있음 · 알 수 없음) 새로 받지 않고 false — 새로 받으면 그 요청이 세션을 늘린다',
    async answer => {
      const reload = vi.fn();
      await expect(reloadIfSignedOut(async () => answer, reload)).resolves.toBe(false);
      expect(reload).not.toHaveBeenCalled();
    }
  );

  it('묻다가 실패하면(망 오류) 새로 받지 않고 false', async () => {
    const reload = vi.fn();
    await expect(
      reloadIfSignedOut(() => Promise.reject(new Error('offline')), reload)
    ).resolves.toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
