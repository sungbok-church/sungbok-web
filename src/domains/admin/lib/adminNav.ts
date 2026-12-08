// 관리자 왼쪽 메뉴 — DB 의 menus(area = admin)와 로그인한 사람의 권한으로 만든다(설계 6.4 · 6.5).
// 메뉴 행과 권한 목록은 서버(adminContext.server.ts)가 읽어 넘기고, 여기서는 «무엇을 보일지» 만 정한다.
import type { Database } from '@/shared/api/supabase/database.types';
import { ADMIN_SCREENS_READY } from '@/shared/config/adminScreens';
import { sections as siteSections } from '@/shared/config/siteNav';

import { SECTION_CONFIG } from './resourceSection';

export type PermissionAction = Database['public']['Enums']['permission_action'];

/** 로그인한 사람이 가진 권한 한 칸(`rpc('my_permissions')` 한 줄). */
export type Permission = { menuKey: string; action: PermissionAction };

/** 메뉴 행(DB menus 에서 화면에 필요한 칸만). */
export type MenuRow = {
  id: string;
  key: string;
  parentId: string | null;
  label: string | null;
  defaultLabel: string;
  path: string | null;
  sort: number;
  isActive: boolean;
};

/** 메뉴 아래 링크 — 화면 · 권한은 메뉴 하나 그대로, 왼쪽 메뉴에서 바로 가는 길만(다음세대 8부서 · 자료실 시트지 3종) */
export type NavLink = { label: string; href: string };

export type AdminNavItem = {
  /** 메뉴 key(DB 의 menus.key) — 화면은 이 값으로 아이콘을 고른다 */
  key: string;
  href: string;
  label: string;
  /** 메뉴 아래 링크(adminNavLinks) — 묶음에 이 메뉴 하나뿐이면 왼쪽 메뉴는 메뉴 대신 링크를 늘어놓는다 */
  links?: readonly NavLink[];
  /** 처리할 건수(예: 처리 안 된 새가족) — 0 보다 크면 왼쪽 메뉴에 숫자로 보인다. 값은 loadAdminContext 가 채운다 */
  badge?: number;
};

/** 묶음(콘텐츠 · 시스템 등). 묶음 밖의 화면(첫 화면)은 이름 없는 묶음 하나가 된다. */
export type AdminNavGroup = { key: string; label: string; items: AdminNavItem[] };

const DASHBOARD = 'dashboard';

/** 화면이 만들어진 관리자 메뉴 — 목록은 shared/config/adminScreens(공개 페이지의 서버 미리 깨우기도 쓴다) */
export const SCREENS_READY: ReadonlySet<string> = ADMIN_SCREENS_READY;
const ROOT = '/admin';

/**
 * 왼쪽 메뉴 · 메뉴 관리에 그리지 않는 메뉴 — 분류 · 코드는 각 화면의 [○○ 편집] 창에서 고친다(2026-11-30 사용자).
 * 메뉴 행은 남긴다: DB 의 행 권한 규칙과 그룹 · 권한 화면이 이 메뉴의 권한(만들기 · 고치기 · 지우기)을 본다.
 * 주소(/admin/categories · /admin/codes)는 남아 있다 — 개발자가 잠긴 코드 묶음을 볼 때.
 */
export const NAV_HIDDEN: ReadonlySet<string> = new Set(['categories', 'codes', 'home-hero']);

/**
 * 왼쪽 메뉴에 없는 화면이 속한 메뉴(2026-12-07) — 첫 화면(홈 히어로)은 «홈» 화면 1번 구역에서 들어간다. 그 화면들에서는 «홈» 이
 * 켜지고 경로는 «홈 › 첫 화면 › …».
 */
const NAV_UNDER: Readonly<Record<string, { parent: string; label: string }>> = {
  [`${ROOT}/home-hero`]: { parent: `${ROOT}/home`, label: '첫 화면' },
};
const underOf = (pathname: string) =>
  Object.entries(NAV_UNDER).find(([href]) => pathname === href || pathname.startsWith(`${href}/`));

export const can = (perms: readonly Permission[], menuKey: string, action: PermissionAction) =>
  perms.some(p => p.menuKey === menuKey && p.action === action);

const bySort = (a: MenuRow, b: MenuRow) => a.sort - b.sort;

/**
 * 사용 중이고 조회 권한이 있는 화면만, 묶음별 · 순서대로. 첫 화면은 로그인한 사람 모두에게 보인다.
 * 꺼진 묶음의 화면과 화면이 하나도 남지 않은 묶음은 뺀다.
 */
export const buildAdminNav = (
  menus: readonly MenuRow[],
  perms: readonly Permission[],
  /**
   * 화면이 만들어진 메뉴 key — 주면 그 밖의 메뉴는 뺀다. DB 메뉴는 먼저 들어가고 화면은 패키지마다 생긴다 —
   * 아직 없는 화면을 «준비 중» 으로 늘어놓으면 메뉴가 길고 어지러워서(2026-11-23 사용자) 생기는 대로 보인다.
   */
  ready?: ReadonlySet<string>,
  /** 메뉴 key → 메뉴 아래 링크(adminNavLinks) */
  links?: Readonly<Record<string, readonly NavLink[]>>
): AdminNavGroup[] => {
  const visible = (m: MenuRow): m is MenuRow & { path: string } =>
    m.isActive &&
    m.path !== null &&
    // 첫 화면은 «홈» 화면에서 들어가므로 숨긴다 — 단 «홈» 권한 없이 첫 화면 권한만 있으면 그린다(들어갈 길이 없어지지 않게)
    (!NAV_HIDDEN.has(m.key) || (m.key === 'home-hero' && !can(perms, 'home', 'READ'))) &&
    (!ready || ready.has(m.key)) &&
    (m.key === DASHBOARD || can(perms, m.key, 'READ'));
  const toItem = (m: MenuRow & { path: string }): AdminNavItem => ({
    key: m.key,
    href: m.path,
    label: m.label ?? m.defaultLabel,
    ...(links?.[m.key]?.length ? { links: links[m.key] } : {}),
  });

  return menus
    .filter(m => m.parentId === null && m.isActive)
    .sort(bySort)
    .map((top): AdminNavGroup => {
      if (top.path !== null) {
        return { key: top.key, label: '', items: visible(top) ? [toItem(top)] : [] };
      }
      const items = menus
        .filter(m => m.parentId === top.id)
        .sort(bySort)
        .filter(visible)
        .map(toItem);
      return { key: top.key, label: top.label ?? top.defaultLabel, items };
    })
    .filter(group => group.items.length > 0);
};

/**
 * 왼쪽 메뉴의 구역 — «관리»(홈페이지에 없는 것: 새가족 · 사이트 설정 · 사용자 · 권한)는 admin- 묶음, 나머지는 «홈페이지»
 * (홈페이지 메뉴와 같은 이름 · 순서, 2026-12-07 ADR 0035). 묶음 key 는 reference.sql 이 정한다.
 */
export const isManageGroup = (groupKey: string): boolean => groupKey.startsWith('admin-');

/** 왼쪽 메뉴 · 대시보드 지도의 구역 — 대시보드(맨 위) · «홈페이지» · «관리» */
export type NavSection = 'top' | 'site' | 'manage';
export const navSection = (group: AdminNavGroup): NavSection =>
  group.key === 'dashboard' ? 'top' : isManageGroup(group.key) ? 'manage' : 'site';

/** 묶음 안의 줄 하나 — link: 메뉴 아래 링크(다음세대 부서 · 시트지 종류)인가 */
export type NavRow = { key: string; label: string; href: string; badge?: number; link: boolean };

/**
 * 묶음 안의 줄 — 묶음에 메뉴 하나뿐이고 그 메뉴에 링크가 있으면 링크를(다음세대 8부서 · 시트지 3종), 아니면 메뉴를.
 * 왼쪽 메뉴와 대시보드 지도가 같은 줄을 쓴다.
 */
export const navRows = (group: AdminNavGroup): NavRow[] =>
  // 링크가 있는 메뉴는 링크로 펼친다(다음세대 8부서 · 시트지 3종 · 원로목사 · 담임목사) — 묶음의 다른 메뉴는 메뉴 그대로
  group.items.flatMap((i): NavRow[] =>
    i.links?.length
      ? i.links.map(l => ({ key: l.href, label: l.label, href: l.href, link: true }))
      : [
          {
            key: i.key,
            label: i.label,
            href: i.href,
            ...(i.badge ? { badge: i.badge } : {}),
            link: false,
          },
        ]
  );

/** 자료실 하위 페이지(홈페이지 주소 «<공개 이름>-sermon») → 관리자 시트지 목록의 종류 거르기(section) */
const RESOURCE_SECTION_OF: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(SECTION_CONFIG).map(([key, c]) => [`${c.publicSection}-sermon`, key])
);

const siteChildren = (slug: string) => siteSections.find(s => s.slug === slug)?.children ?? [];

/**
 * 메뉴 아래 링크 — 홈페이지 메뉴(siteNav)와 같은 이름 · 순서. 다음세대는 8부서(담당 부서가 정해진 사람은 그 부서만 — 부서
 * 화면도 그 부서만 연다), 자료실은 시트지 3종(목록을 그 종류로 거른 주소), 교회소개는 원로목사 · 담임목사(메뉴 하나 · 권한 하나).
 */
/** 교회소개 하위 페이지(홈페이지 주소) → 관리자 원로 · 담임목사 화면의 직분 주소 */
const PASTOR_ROLE_OF: Readonly<Record<string, string>> = {
  'pastor-emeritus': 'emeritus',
  pastor: 'lead',
};

export const adminNavLinks = (
  departmentLimit: string | null
): { departments: NavLink[]; resources: NavLink[]; pastors: NavLink[] } => ({
  pastors: siteChildren('about').flatMap(c =>
    PASTOR_ROLE_OF[c.slug]
      ? [{ label: c.label, href: `${ROOT}/pastors/${PASTOR_ROLE_OF[c.slug]}` }]
      : []
  ),
  departments: siteChildren('next-generation')
    .filter(c => !departmentLimit || c.slug === departmentLimit)
    .map(c => ({ label: c.label, href: `${ROOT}/departments/${c.slug}` })),
  resources: siteChildren('resources').flatMap(c =>
    RESOURCE_SECTION_OF[c.slug]
      ? [{ label: c.label, href: `${ROOT}/resources?section=${RESOURCE_SECTION_OF[c.slug]}` }]
      : []
  ),
});

/**
 * 지금 화면에 맞는 링크 — 주소가 같거나 그 아래(상세 · 수정)이고, 링크에 걸어 둔 조건(?section=…)이 지금 주소에도 있을 때.
 * 걸러 두지 않은 목록 · 글 하나의 화면은 링크를 고를 수 없다(undefined — 메뉴만 켜진다).
 */
export const activeNavLink = (
  pathname: string,
  search: string,
  links: readonly NavLink[]
): NavLink | undefined => {
  const now = new URLSearchParams(search);
  return links.find(link => {
    const url = new URL(link.href, 'http://x');
    const underPath = pathname === url.pathname || pathname.startsWith(`${url.pathname}/`);
    const params = [...url.searchParams];
    return params.length > 0
      ? pathname === url.pathname && params.every(([k, v]) => now.get(k) === v)
      : underPath;
  });
};

/** 펼친 메뉴 목록(지금 메뉴 판정 · 메뉴 찾기 · 첫 화면 바로 가기) */
export const flattenNav = (groups: readonly AdminNavGroup[]): AdminNavItem[] =>
  groups.flatMap(g => g.items);

/**
 * 지금 주소가 속한 메뉴. 등록·수정 같은 하위 주소(`/admin/bulletin/new`)에서도 그 메뉴가 켜진다.
 * 첫 화면(`/admin`)은 자기 주소일 때만 — 모든 관리자 주소가 `/admin` 으로 시작하기 때문이다.
 */
const findAt = (path: string, items: readonly AdminNavItem[]) =>
  items.find(item =>
    item.href === ROOT ? path === ROOT : path === item.href || path.startsWith(`${item.href}/`)
  );

export const activeNavItem = (
  pathname: string,
  items: AdminNavItem[]
): AdminNavItem | undefined => {
  // 왼쪽 메뉴에 없는 화면은 그 위 메뉴(첫 화면 → 홈)로 — 그 메뉴가 없으면(첫 화면 권한만) 원래 주소로
  const under = underOf(pathname);
  return (under && findAt(under[1].parent, items)) || findAt(pathname, items);
};

export type Crumb = { label: string; href?: string };

/**
 * 위쪽 막대의 경로 표시(대메뉴 › 메뉴 › 새로 만들기 · 상세 › 수정) — 스타터의 Breadcrumbs 와 같은 자리.
 * 메뉴 아래 `new` = «새로 만들기», `edit` = «수정»(한 화면짜리 메뉴), `<id>` = «상세», `<id>/edit` = «상세 › 수정»(설계 6.10 «목록 → 상세 → 수정»).
 */
export const buildBreadcrumbs = (pathname: string, nav: readonly AdminNavGroup[]): Crumb[] => {
  const group = nav.find(g => g.items.some(i => activeNavItem(pathname, [i])));
  const item = group && activeNavItem(pathname, group.items);
  if (!group || !item) return [{ label: '관리자' }];
  const crumbs: Crumb[] = [];
  if (group.label) crumbs.push({ label: group.label });
  // 메뉴 아래 링크의 화면(담임목사 · 다음세대 부서) — 메뉴 이름 · «상세» 대신 링크 이름(왼쪽 메뉴에 보이는 그 줄), edit 는 수정
  const link = item.links && activeNavLink(pathname, '', item.links);
  if (link) {
    crumbs.push({ label: link.label, href: link.href });
    if (pathname.slice(link.href.length) === '/edit') crumbs.push({ label: '수정' });
    return crumbs;
  }
  crumbs.push({ label: item.label, href: item.href });
  // 왼쪽 메뉴에 없는 화면(첫 화면) — 그 화면의 칸을 하나 더 두고, 그 아래를 센다
  // 첫 화면이 왼쪽 메뉴에 그대로 있으면(«홈» 권한 없이 첫 화면 권한만) 그 칸이 이미 있다 — 한 번만
  const under = underOf(pathname);
  const nested = under && item.href !== under[0] ? under : undefined;
  const base = nested ? nested[0] : item.href;
  if (nested) crumbs.push({ label: nested[1].label, href: nested[0] });
  const [first, second, third] = pathname.slice(base.length).split('/').filter(Boolean);
  // 메뉴 아래 다른 화면 묶음(메뉴 관리 › 영상 분류 — /menus/video/new · /menus/video/<id>/edit)
  if (second === 'new') crumbs.push({ label: '새로 만들기' });
  else if (third === 'edit') crumbs.push({ label: '수정' });
  else if (first === 'new') crumbs.push({ label: '새로 만들기' });
  // 한 화면짜리 메뉴(홈 히어로 · 예배 시간표) — 메뉴 주소가 보기, 그 아래 edit 가 고치기(2026-12-01)
  else if (first === 'edit') crumbs.push({ label: '수정' });
  else if (first && second === 'edit') {
    crumbs.push({ label: '상세', href: `${base}/${first}` }, { label: '수정' });
  } else if (first) crumbs.push({ label: '상세' });
  return crumbs;
};

/** 화면 제목 — 메뉴 관리에서 바꾼 이름을 따른다(메뉴가 보이지 않으면 기본값). */
export const screenLabel = (nav: readonly AdminNavGroup[], key: string, fallback: string): string =>
  nav.flatMap(g => g.items).find(i => i.key === key)?.label ?? fallback;
