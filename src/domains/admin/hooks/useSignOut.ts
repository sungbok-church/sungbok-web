'use client';

// 로그아웃 — 왼쪽 메뉴(UserMenu)와 비밀번호를 꼭 바꿔야 하는 화면(LogoutButton)이 같이 쓴다.
// 쓰던 내용 임시 보관 · 최근 검색 조건은 공용 PC 에 남지 않게 먼저 지운다(설계 6.10).
// 세션은 route handler(POST /admin/logout)가 끊고, 로그인 화면은 페이지째 새로 받는다 — 화면만 바꾸면 숨겨 둔 화면(입력한
// 비밀번호 등)이 같은 PC 의 다음 사람에게 남는다(reloadTo). 새 페이지가 올 때까지 단추는 기다리는 모양 그대로다.
import { useState } from 'react';

import { ADMIN_LOGIN, reloadTo } from '../lib/authRedirect';
import { clearDrafts } from '../lib/formDraft';
import { clearRecentSearches } from '../lib/recentSearches';

const LOGOUT_PATH = '/admin/logout';

export const useSignOut = (userId: string) => {
  const [pending, setPending] = useState(false);
  const signOut = async () => {
    if (pending) return;
    setPending(true);
    clearDrafts(window.localStorage, userId);
    clearRecentSearches(window.localStorage, userId);
    try {
      await fetch(LOGOUT_PATH, { method: 'POST' });
    } catch {
      // 연결이 끊겨도 로그인 화면으로는 간다(세션이 남아 있으면 proxy 가 다시 관리자 화면으로 보낸다)
    }
    reloadTo(ADMIN_LOGIN);
  };
  return { pending, signOut };
};
