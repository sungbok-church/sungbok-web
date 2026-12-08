import { fail } from '@/shared/api/result';
import 'server-only';

import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';

import { fromDbSlug } from '@/domains/next-generation/config/departmentSlug';

import {
  type AdminNavGroup,
  adminNavLinks,
  buildAdminNav,
  can,
  type MenuRow,
  type Permission,
  type PermissionAction,
  SCREENS_READY,
} from '../../lib/adminNav';
import { type AdminUser, requireAdminUser } from './session.server';

export const PASSWORD_PATH = '/admin/password';
/** 꺼진 계정 · 사용자 정보가 없는 계정을 로그아웃시키는 주소(route handler — 서버 컴포넌트는 쿠키를 지우지 못한다) */
export const INACTIVE_LOGOUT_PATH = '/admin/logout?reason=inactive';

/** 권한 판단에 필요한 것 — 페이지 · Server Action 이 시작할 때마다 읽는다(loadAdminAccess). */
export type AdminAccess = {
  user: AdminUser;
  profile: { name: string; mustChangePassword: boolean };
  permissions: Permission[];
};

export type AdminContext = AdminAccess & { nav: AdminNavGroup[] };

/**
 * 로그인한 사람의 권한 — 사용자 정보 · 권한 목록(`rpc('my_permissions')`). 한 요청 안에서는 한 번만 읽는다.
 * 로그인하지 않았으면 로그인 화면으로 보낸다. DB 를 읽지 못하면 권한 없음으로 그린다 — 오류 화면을 내지 않고,
 * 막는 것은 어차피 DB(RLS)다. 사용자 정보가 없거나 꺼진 계정이면 로그아웃시킨다(INACTIVE_LOGOUT_PATH).
 * 왼쪽 메뉴(menus · 새가족 숫자)는 읽지 않는다 — 저장 · 이동마다 쓰지 않는 쿼리 둘을 덜기 위해 loadAdminNav 로 나눴다(2026-12-02).
 */
export const loadAdminAccess = cache(async (): Promise<AdminAccess> => {
  const user = await requireAdminUser();
  const supabase = await createSupabaseServerClient();
  // 판단은 아래가 한다 — 여기서는 읽기만
  const [profileRes, permRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('name, must_change_password, is_active')
      .eq('id', user.id)
      .maybeSingle(),
    supabase.rpc('my_permissions'),
  ]);

  // 사용자 정보가 없거나(계정만 남음) 꺼진 계정은 관리자가 아니다 — 레이아웃이 로그아웃시킨다
  if (!profileRes.error && (!profileRes.data || !profileRes.data.is_active))
    redirect(INACTIVE_LOGOUT_PATH);
  const profile = profileRes.data
    ? { name: profileRes.data.name, mustChangePassword: profileRes.data.must_change_password }
    : { name: '', mustChangePassword: false };
  const permissions: Permission[] =
    profileRes.data && !permRes.error
      ? (permRes.data ?? []).map(p => ({ menuKey: p.menu_key, action: p.action }))
      : [];
  return { user, profile, permissions };
});

/**
 * 로그인한 사람의 담당 부서 범위(`rpc('my_department_limit')` — DB 값, 없으면 null). 왼쪽 메뉴(다음세대 링크) · 예배 시간표 ·
 * 부서 · 사용자 화면이 함께 쓴다 — 한 요청 안에서는 한 번만 읽는다. 못 읽었는지(error)는 부르는 쪽이 본다(사용자 등록은 막는다).
 */
export const loadMyDepartmentLimit = cache(async () =>
  (await createSupabaseServerClient()).rpc('my_department_limit')
);

/**
 * 왼쪽 메뉴 — DB 메뉴 중 이 사람이 볼 수 있는 화면 + «새가족» 숫자. 레이아웃과 메뉴 이름이 필요한 페이지(제목)만 부른다.
 * 메뉴 · 숫자는 권한과 함께(동시에) 읽는다 — 레이아웃이 한 번 더 기다리지 않게.
 */
export const loadAdminNav = cache(async (): Promise<AdminNavGroup[]> => {
  // 로그인 확인은 loadAdminAccess 가 한다(아니면 로그인 화면으로) — 그동안 메뉴 · 숫자는 RLS 가 비워 준다
  const supabase = await createSupabaseServerClient();
  const [{ permissions }, menuRes, newcomersRes, limitRes] = await Promise.all([
    loadAdminAccess(),
    supabase
      .from('menus')
      .select('id, key, parent_id, label, default_label, path, sort, is_active')
      .eq('area', 'ADMIN')
      .order('sort'),
    // 왼쪽 메뉴의 «새가족» 숫자 — 아직 연락하지 않은 접수(조회 권한이 없으면 RLS 가 0 으로 준다)
    supabase.from('newcomers').select('id', { count: 'exact', head: true }).eq('status', 'NEW'),
    // 다음세대 링크(8부서) — 담당 부서가 정해진 사람은 그 부서만
    loadMyDepartmentLimit(),
  ]);
  const menus: MenuRow[] = menuRes.error
    ? []
    : (menuRes.data ?? []).map(m => ({
        id: m.id,
        key: m.key,
        parentId: m.parent_id,
        label: m.label,
        defaultLabel: m.default_label,
        path: m.path,
        sort: m.sort,
        isActive: m.is_active,
      }));

  const badges: Record<string, number> = { newcomers: newcomersRes.count ?? 0 };
  const limit = !limitRes.error && limitRes.data ? fromDbSlug(limitRes.data) : null;
  return buildAdminNav(menus, permissions, SCREENS_READY, adminNavLinks(limit)).map(group => ({
    ...group,
    items: group.items.map(item =>
      badges[item.key] ? { ...item, badge: badges[item.key] } : item
    ),
  }));
});

/** 권한 + 왼쪽 메뉴 — 관리자 틀(레이아웃) · 대시보드처럼 둘 다 그리는 곳. */
export const loadAdminContext = cache(async (): Promise<AdminContext> => {
  const [access, nav] = await Promise.all([loadAdminAccess(), loadAdminNav()]);
  return { ...access, nav };
});

/**
 * 페이지 · Server Action 이 시작할 때 부른다. 권한이 없으면 없는 페이지(404) — 메뉴가 있는지조차 드러내지 않는다(설계 6.4).
 * 첫 로그인 등으로 비밀번호를 바꿔야 하면 비밀번호 변경 화면으로 보낸다.
 */
export const requirePermission = async (
  menuKey: string,
  action: PermissionAction
): Promise<AdminAccess> => {
  const ctx = await loadAdminAccess();
  if (ctx.profile.mustChangePassword) redirect(PASSWORD_PATH);
  if (!can(ctx.permissions, menuKey, action)) notFound();
  return ctx;
};

/** Server Action 의 권한 거절 결과 — 화면이 토스트로 알린다. */
export const NO_PERMISSION = fail('NO_PERMISSION');

/**
 * Server Action 이 시작할 때 부른다. 페이지와 달리 404 를 던지지 않고 null 을 돌려준다 — 열려 있던 화면에서
 * 권한이 빠졌을 때 오류 화면이 아니라 «권한이 없습니다» 토스트가 뜨게(부르는 쪽이 NO_PERMISSION 을 돌려준다).
 * 비밀번호를 바꿔야 하는 계정도 권한이 없는 것으로 본다.
 */
export const actionPermission = async (
  menuKey: string,
  action: PermissionAction
): Promise<AdminAccess | null> => {
  const ctx = await loadAdminAccess();
  return !ctx.profile.mustChangePassword && can(ctx.permissions, menuKey, action) ? ctx : null;
};

/**
 * actionPermission 의 여러 메뉴판 — 그중 하나라도 그 권한이 있으면 맥락(한 표를 두 메뉴가 나눠 쓰는 변경 이력 등).
 * 권한은 한 번만 읽는다 — Server Action 안에서는 React cache 가 겹친 읽기를 덜지 못해 actionPermission 을 메뉴마다 부르면
 * 사용자 · 권한을 메뉴 수만큼 다시 읽는다.
 */
export const actionPermissionAny = async (
  menuKeys: readonly string[],
  action: PermissionAction
): Promise<AdminAccess | null> => {
  if (menuKeys.length === 0) return null;
  const ctx = await loadAdminAccess();
  return !ctx.profile.mustChangePassword && menuKeys.some(key => can(ctx.permissions, key, action))
    ? ctx
    : null;
};
