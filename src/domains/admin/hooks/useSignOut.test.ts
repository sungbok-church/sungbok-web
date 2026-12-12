// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { draftKey, writeDraft } from '../lib/formDraft';
import { pushRecentSearch, recentKey } from '../lib/recentSearches';
import { useSignOut } from './useSignOut';

const fetchMock = vi.hoisted(() => vi.fn(async () => new Response(null, { status: 204 })));
vi.stubGlobal('fetch', fetchMock);
const reloadTo = vi.hoisted(() => vi.fn());
vi.mock('../lib/authRedirect', async importOriginal => ({
  ...(await importOriginal<object>()),
  reloadTo,
}));

afterEach(() => {
  window.localStorage.clear();
  vi.clearAllMocks();
});

describe('useSignOut — 로그아웃(왼쪽 메뉴 · 비밀번호 변경 화면이 같이 쓴다)', () => {
  it('그 사용자의 임시 보관 · 최근 검색을 지우고 로그아웃한다 — 다른 사람 것은 남긴다', async () => {
    writeDraft(window.localStorage, draftKey('u1', 'groups:new'), { name: '가' }, Date.now());
    writeDraft(window.localStorage, draftKey('u2', 'groups:new'), { name: '나' }, Date.now());
    pushRecentSearch(window.localStorage, recentKey('u1', '/admin/users'), {
      query: 'q=a',
      label: '검색: a',
    });
    const { result } = renderHook(() => useSignOut('u1'));
    await act(async () => result.current.signOut());
    expect(window.localStorage.getItem(draftKey('u1', 'groups:new'))).toBeNull();
    expect(window.localStorage.getItem(recentKey('u1', '/admin/users'))).toBeNull();
    expect(window.localStorage.getItem(draftKey('u2', 'groups:new'))).not.toBeNull();
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/admin/logout', { method: 'POST' });
  });

  it('로그인 화면은 페이지를 통째로 새로 받아 간다 — 숨겨 둔 화면(입력한 비밀번호 등)이 다음 사람에게 남지 않게', async () => {
    const { result } = renderHook(() => useSignOut('u1'));
    await act(async () => result.current.signOut());
    expect(reloadTo).toHaveBeenCalledWith('/admin/login');
    expect(result.current.pending).toBe(true); // 새 페이지가 올 때까지 단추는 기다리는 모양
  });

  it('로그아웃 요청이 실패해도 로그인 화면으로 간다', async () => {
    fetchMock.mockRejectedValueOnce(new Error('fetch failed'));
    const { result } = renderHook(() => useSignOut('u1'));
    await act(async () => result.current.signOut());
    expect(reloadTo).toHaveBeenCalledWith('/admin/login');
  });
});
