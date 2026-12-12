'use client';

import { useEffect, useEffectEvent } from 'react';

// 사람이 쓰고 있다고 보는 입력 — 이 탭에서 이것들이 limitMs 동안 없으면 onIdle 을 한 번 부른다
const INPUTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'mousemove'] as const;

/**
 * 오래 쓰지 않은 관리자 탭을 정리한다(SessionGuard — 서버에 묻고 로그아웃됐으면 페이지를 새로 받는다, idleProbe).
 * 서버는 마지막 요청 뒤 8시간이 지나면 로그아웃하지만(proxy — idleSession), 다음 요청이 있을 때 판단하므로 아무도 누르지
 * 않으면 화면은 그대로 떠 있었다(공용 PC 에 앞사람의 접수 목록 등이 남는다, 2026-12-12).
 * 시간은 입력이 있을 때 다시 센다. 잠자기로 타이머가 멈췄다 깨면 탭이 다시 보일 때 바로 확인한다.
 * onIdle 이 false 를 돌려주면(«아직» — 다른 탭이 세션을 살려 두었다) retryMs 뒤에 다시 부른다. 다른 탭의 마지막 요청이
 * 언제인지 모르므로 한도를 통째로 기다리지 않는다(그사이 끊긴 세션의 화면이 몇 시간 더 떠 있게 된다). 입력이 있으면 처음부터 센다.
 */
export const useIdleReload = (
  onIdle: () => void | Promise<boolean>,
  limitMs: number,
  retryMs: number
) => {
  const fire = useEffectEvent(onIdle);
  useEffect(() => {
    let last = Date.now();
    let fired = false;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      if (fired) return;
      const left = last + limitMs - Date.now();
      clearTimeout(timer);
      if (left > 0) {
        timer = setTimeout(check, left);
        return;
      }
      fired = true;
      // «아직» (false — 다른 탭이 세션을 살려 두었다)이면 그때부터 다시 센다
      void Promise.resolve(fire()).then(done => {
        if (done !== false || !live) return;
        fired = false;
        // retryMs 뒤에 남은 시간이 0 이 되게 — 묻는 동안 · 그 뒤에 입력이 있었으면(touch) 한도를 처음부터 센다
        last = Math.max(last, Date.now() - limitMs + retryMs);
        timer = setTimeout(check, retryMs);
      });
    };
    // 입력마다 타이머를 다시 걸지 않는다 — 시각만 적고, 타이머가 울릴 때 남은 시간을 다시 잰다
    const touch = () => {
      last = Date.now();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    for (const type of INPUTS)
      window.addEventListener(type, touch, { capture: true, passive: true });
    document.addEventListener('visibilitychange', onVisible);
    timer = setTimeout(check, limitMs);
    return () => {
      live = false;
      for (const type of INPUTS) window.removeEventListener(type, touch, { capture: true });
      document.removeEventListener('visibilitychange', onVisible);
      clearTimeout(timer);
    };
  }, [limitMs, retryMs]);
};
