import type { CookieOptions } from '@supabase/ssr';

/**
 * 로그인 쿠키(@supabase/ssr 의 sb-<프로젝트>-auth-token) 규칙 — 서버의 두 클라이언트(serverClient · proxySession)가 같이 쓴다.
 * 기본값(httpOnly: false)이면 화면에 끼어든 스크립트가 토큰을 읽어 가 그대로 로그인할 수 있다(관리자 CSP 는 인라인 스크립트를 허용한다 — ADR 0027).
 * 브라우저가 Supabase 를 직접 부르는 곳이 없어(모든 호출이 서버) 스크립트가 읽을 이유가 없다.
 */

/** 화면이 «관리자로 로그인해 있나» 만 보는 표시 쿠키 — 토큰이 없다(값은 1). 공개 페이지(AdminWarmup)도 보므로 경로는 / */
export const SESSION_MARK_COOKIE = 'admin_signed_in';

type CookieToSet = { name: string; value: string; options: CookieOptions };

/** createServerClient 의 cookieOptions — 개발 서버는 http(휴대폰으로 사내 주소 접속)라 secure 를 끈다(proxy 의 IDLE_COOKIE 와 같다) */
export const authCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV !== 'development',
});

// 나눠 담으면 .0 · .1 이 붙는다. PKCE 의 sb-…-auth-token-code-verifier 는 로그인 쿠키가 아니다.
const AUTH_TOKEN = /^sb-.+-auth-token(?:\.\d+)?$/;

/**
 * Supabase 가 쓰려는 쿠키에 «로그인 중» 표시를 덧붙인다 — 로그인 쿠키에 값이 하나라도 있으면 켜고, 모두 지우면 끈다.
 * 로그인 · 토큰 갱신 · 로그아웃 · 8시간 끊기가 모두 여기를 지나므로 표시가 로그인 쿠키와 함께 움직인다.
 * 로그인 쿠키가 없는 묶음은 그대로 둔다.
 */
export const withSessionMark = (cookiesToSet: CookieToSet[]): CookieToSet[] => {
  const auth = cookiesToSet.filter(c => AUTH_TOKEN.test(c.name));
  if (auth.length === 0) return cookiesToSet;
  const live = auth.find(c => c.value !== '');
  const base = (live ?? auth[0]).options;
  return [
    ...cookiesToSet,
    {
      name: SESSION_MARK_COOKIE,
      value: live ? '1' : '',
      options: {
        path: '/',
        sameSite: 'lax',
        httpOnly: false,
        secure: base.secure,
        maxAge: live ? base.maxAge : 0,
      },
    },
  ];
};
