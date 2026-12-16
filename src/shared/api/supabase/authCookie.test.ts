import { afterEach, describe, expect, it, vi } from 'vitest';

import { SESSION_MARK_COOKIE, authCookieOptions, withSessionMark } from './authCookie';

afterEach(() => vi.unstubAllEnvs());

describe('authCookieOptions — 로그인 쿠키는 스크립트가 읽지 못하게', () => {
  it('httpOnly 이고, 운영에서는 https 로만 보낸다', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(authCookieOptions()).toEqual({ httpOnly: true, secure: true });
  });

  it('개발 서버는 http(휴대폰으로 사내 주소 접속)라 secure 를 끈다', () => {
    vi.stubEnv('NODE_ENV', 'development');
    expect(authCookieOptions()).toEqual({ httpOnly: true, secure: false });
  });
});

describe('withSessionMark — 로그인 쿠키를 쓰고 지울 때 «로그인 중» 표시 쿠키를 같이', () => {
  const set = { path: '/', sameSite: 'lax' as const, httpOnly: true, secure: true, maxAge: 400 };
  const removed = { ...set, maxAge: 0 };

  it('로그인 쿠키를 쓰면 표시를 켠다 — 값 없이 1, 스크립트가 읽을 수 있게, 같은 수명', () => {
    const out = withSessionMark([{ name: 'sb-abcd-auth-token', value: 'base64-x', options: set }]);
    expect(out).toEqual([
      { name: 'sb-abcd-auth-token', value: 'base64-x', options: set },
      {
        name: SESSION_MARK_COOKIE,
        value: '1',
        options: { path: '/', sameSite: 'lax', httpOnly: false, secure: true, maxAge: 400 },
      },
    ]);
  });

  it('나눠 담은 쿠키는 하나라도 값이 있으면 켠다(남는 조각을 지우는 것과 같이 와도)', () => {
    const out = withSessionMark([
      { name: 'sb-abcd-auth-token.0', value: 'a', options: set },
      { name: 'sb-abcd-auth-token.1', value: '', options: removed },
    ]);
    expect(out.at(-1)).toMatchObject({ name: SESSION_MARK_COOKIE, value: '1' });
  });

  it('로그인 쿠키를 모두 지우면(로그아웃) 표시도 지운다', () => {
    const out = withSessionMark([
      { name: 'sb-abcd-auth-token.0', value: '', options: removed },
      { name: 'sb-abcd-auth-token.1', value: '', options: removed },
    ]);
    expect(out.at(-1)).toEqual({
      name: SESSION_MARK_COOKIE,
      value: '',
      options: { path: '/', sameSite: 'lax', httpOnly: false, secure: true, maxAge: 0 },
    });
  });

  it('개발 서버(secure 끔)면 표시도 secure 를 끈다 — 사내 주소 http 에서 표시만 버려지지 않게', () => {
    const dev = { ...set, secure: false };
    const out = withSessionMark([{ name: 'sb-abcd-auth-token', value: 'x', options: dev }]);
    expect(out.at(-1)?.options.secure).toBe(false);
  });

  it('로그인 쿠키가 아닌 것만 오면 표시는 건드리지 않는다(PKCE code-verifier 등)', () => {
    const only = [
      { name: 'sb-abcd-auth-token-code-verifier', value: 'v', options: set },
      { name: 'sb-abcd-auth-token-flow-abc123-code-verifier', value: 'v', options: set },
      { name: 'sb-abcd-auth-token-flows-code-verifier', value: 'v', options: set },
    ];
    expect(withSessionMark(only)).toEqual(only);
    expect(withSessionMark([])).toEqual([]);
  });
});
