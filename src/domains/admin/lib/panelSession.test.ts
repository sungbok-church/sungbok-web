// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

// 페이지(문서)마다 한 번 정해지는 값이라 테스트마다 모듈을 새로 불러온다
const load = () => import('./panelSession');

describe('panelSession — 이 페이지가 관리자 화면을 보였는가', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('새로 받은 페이지는 아직 보이지 않았다', async () => {
    const { panelWasShown } = await load();
    expect(panelWasShown()).toBe(false);
  });

  it('관리자 틀이 보이면 그 페이지가 끝날 때까지 true', async () => {
    const { notePanelShown, panelWasShown } = await load();
    notePanelShown();
    expect(panelWasShown()).toBe(true);
    notePanelShown();
    expect(panelWasShown()).toBe(true);
  });

  it.each([
    [true, '', true], // 되살아났는데 로그인 쿠키가 없다(로그아웃 · 8시간) — 새로 받는다
    [true, 'sb-127-auth-token=abc', false], // 로그인한 채 공개 페이지에서 «뒤로» — 쓰던 화면 그대로
    [false, '', false], // 새로 받은 페이지
  ])('되살아남(persisted %s) · 쿠키 «%s» → 새로 받기 %s', async (persisted, cookie, expected) => {
    const { reloadOnRestore } = await load();
    expect(reloadOnRestore(persisted, cookie)).toBe(expected);
  });

  it('관리자 틀을 보인 페이지가 로그인 쿠키 없이 되살아나면 «나가시겠습니까» 없이 새로 받는다(리스너는 한 번)', async () => {
    const reloadTo = vi.fn();
    vi.doMock('./authRedirect', () => ({ reloadTo }));
    const { notePanelShown } = await load();
    notePanelShown();
    notePanelShown();
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    expect(reloadTo).toHaveBeenCalledTimes(1);
    vi.doUnmock('./authRedirect');
  });
});
