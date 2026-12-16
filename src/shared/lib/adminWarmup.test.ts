import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ADMIN_WARM_HEADER,
  ADMIN_WARM_INTERVAL_MS,
  adminWarmPaths,
  fetchAdminScreen,
  hasAdminSessionCookie,
  shouldWarmAdmin,
} from './adminWarmup';

describe('hasAdminSessionCookie — 이 브라우저가 관리자로 로그인해 있는가', () => {
  // 로그인 쿠키(sb-…-auth-token)는 httpOnly 라 화면에서 보이지 않는다 — 함께 켜고 끄는 «로그인 중» 표시를 본다(authCookie)
  it('«로그인 중» 표시가 있으면 그렇다', () => {
    expect(hasAdminSessionCookie('admin_signed_in=1')).toBe(true);
    expect(hasAdminSessionCookie('theme=light; admin_signed_in=1; a=1')).toBe(true);
  });

  it('표시가 없으면 아니다(이름에 섞인 글자 · 예전 로그인 쿠키 이름은 치지 않는다)', () => {
    expect(hasAdminSessionCookie('')).toBe(false);
    expect(hasAdminSessionCookie('theme=light; sidebar_state=true')).toBe(false);
    expect(hasAdminSessionCookie('xadmin_signed_in=1')).toBe(false);
    expect(hasAdminSessionCookie('sb-abcd-auth-token=base64-xyz')).toBe(false);
  });

  it('비운 표시(로그아웃 뒤 값만 지운 것)는 치지 않는다', () => {
    expect(hasAdminSessionCookie('admin_signed_in=; theme=light')).toBe(false);
  });
});

describe('shouldWarmAdmin — 깨운 지 얼마 안 됐으면 다시 부르지 않는다', () => {
  const now = 1_000_000_000;
  it('깨운 적이 없으면 부른다', () => {
    expect(shouldWarmAdmin(null, now)).toBe(true);
  });
  it('간격 안이면 부르지 않고, 지나면 부른다', () => {
    expect(shouldWarmAdmin(now - ADMIN_WARM_INTERVAL_MS + 1, now)).toBe(false);
    expect(shouldWarmAdmin(now - ADMIN_WARM_INTERVAL_MS, now)).toBe(true);
  });
  it('적힌 시각이 미래(시계가 바뀐 경우)거나 숫자가 아니면 부른다', () => {
    expect(shouldWarmAdmin(now + 60_000, now)).toBe(true);
    expect(shouldWarmAdmin(Number.NaN, now)).toBe(true);
  });
});

describe('adminWarmPaths — 이어서 불러 둘 관리자 화면', () => {
  it('순서대로, 만든 화면만, 정한 개수까지 /admin/<key> 로', () => {
    const ready = new Set(['dashboard', 'users', 'groups', 'audit', 'bulletin']);
    const order = ['bulletin', 'newcomers', 'users', 'groups', 'audit'];
    expect(adminWarmPaths(ready, order, 3)).toEqual([
      '/admin/bulletin',
      '/admin/users',
      '/admin/groups',
    ]);
  });

  it('첫 화면은 넣지 않는다(따로 먼저 그린다)', () => {
    expect(adminWarmPaths(new Set(['dashboard']), ['dashboard'], 6)).toEqual([]);
  });
});

describe('fetchAdminScreen — 관리자 화면 하나를 받아 버린다(깨우기 · 미리 받기)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('깨우기 표시를 달고 넘겨 보내기는 따라가지 않는다 — 화면 데이터(RSC)로 받을 때는 RSC 표시도', async () => {
    const fetchMock = vi.fn(async () => new Response('x'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchAdminScreen('/admin/codes', { rsc: true })).resolves.toBe('ok');
    expect(fetchMock).toHaveBeenCalledWith('/admin/codes', {
      cache: 'no-store',
      credentials: 'same-origin',
      redirect: 'manual',
      keepalive: true,
      headers: { [ADMIN_WARM_HEADER]: '1', RSC: '1' },
    });
    await fetchAdminScreen('/admin');
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/admin',
      expect.objectContaining({ headers: { [ADMIN_WARM_HEADER]: '1' } })
    );
  });

  it('넘겨 보내면(로그인이 끊김 — 따라가지 않은 응답) redirect', async () => {
    const opaque = {
      type: 'opaqueredirect',
      ok: false,
      arrayBuffer: async () => new ArrayBuffer(0),
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => opaque)
    );
    await expect(fetchAdminScreen('/admin/codes', { rsc: true })).resolves.toBe('redirect');
  });

  it('그 밖에 그려지지 않으면(없는 화면 · 오류) error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 404 }))
    );
    await expect(fetchAdminScreen('/admin/codes', { rsc: true })).resolves.toBe('error');
  });
});
