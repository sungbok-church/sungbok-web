// 이 페이지(문서)가 관리자 화면을 보인 적이 있는가 — 브라우저에서만 쓴다.
// Next 는 화면을 옮겨도 페이지를 새로 받지 않고 지나온 화면을 숨겨 둔다(Cache Components 의 Activity). 오래 쓰지 않아
// 로그아웃되면(proxy — idleSession) 다음 이동이 로그인 화면으로 바뀌는데, 이것도 화면만 옮기는 이동이라 앞사람의 관리자 화면이
// 그대로 숨어 있어 브라우저 «뒤로» 로 다시 보였다(2026-12-12). 로그인 화면은 이 값이 true 면 페이지를 새로 받는다(LoginForm).
import { hasAdminSessionCookie } from '@/shared/lib/adminWarmup';

import { reloadTo } from './authRedirect';

let shown = false;

/**
 * 브라우저가 떠난 페이지를 통째로 보관했다가(BFCache — Safari 는 저장 금지 페이지도 보관할 때가 있다) «뒤로» 에 되살린 때,
 * 로그인 표시(admin_signed_in)가 없으면(로그아웃 · 8시간) 새로 받는다 — 되살아난 페이지에는 앞사람의 관리자 화면이 숨어 있다.
 * 로그인한 채 공개 페이지에 갔다 «뒤로» 온 것이면 쓰던 화면 그대로 둔다.
 */
export const reloadOnRestore = (persisted: boolean, cookie: string) =>
  persisted && !hasAdminSessionCookie(cookie);

/** 관리자 틀이 보였다(SessionGuard). 처음 한 번 되살림을 지켜본다 — 화면(React)이 아니라 페이지가 끝날 때까지 */
export const notePanelShown = () => {
  if (shown) return;
  shown = true;
  window.addEventListener('pageshow', e => {
    // reloadTo — 되살아난 페이지에 바뀐 폼이 있어도 «나가시겠습니까» 를 묻지 않는다(거기서 머무르면 앞사람 화면이 남는다)
    if (reloadOnRestore(e.persisted, document.cookie))
      reloadTo(`${window.location.pathname}${window.location.search}`);
  });
};

/** 이 페이지가 관리자 틀을 보인 적이 있는가 — 페이지를 새로 받으면 다시 false */
export const panelWasShown = () => shown;
