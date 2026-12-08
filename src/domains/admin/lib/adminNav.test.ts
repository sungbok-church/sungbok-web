import { describe, expect, it } from 'vitest';

import {
  activeNavItem,
  activeNavLink,
  adminNavLinks,
  isManageGroup,
  navRows,
  navSection,
  type AdminNavItem,
  buildAdminNav,
  NAV_HIDDEN,
  buildBreadcrumbs,
  can,
  flattenNav,
  type MenuRow,
  type Permission,
  screenLabel,
} from './adminNav';

const ITEMS: AdminNavItem[] = [
  { key: 'dashboard', href: '/admin', label: '대시보드' },
  { key: 'bulletin', href: '/admin/bulletin', label: '주보' },
  { key: 'bulletin-archive', href: '/admin/bulletin-archive', label: '지난 주보' },
];

describe('activeNavItem', () => {
  it.each([
    ['/admin', 'dashboard'],
    ['/admin/bulletin', 'bulletin'],
    ['/admin/bulletin/new', 'bulletin'], // 등록·수정 화면에서도 그 메뉴가 켜진다
    ['/admin/bulletin/2026-11-15', 'bulletin'],
    ['/admin/bulletin-archive', 'bulletin-archive'], // 앞부분만 같은 다른 메뉴와 섞이지 않는다
  ])('%s → %s', (pathname, key) => {
    expect(activeNavItem(pathname, ITEMS)?.key).toBe(key);
  });

  it('대시보드는 자기 주소일 때만 켜진다(모든 주소가 /admin 으로 시작한다)', () => {
    expect(activeNavItem('/admin/unknown', ITEMS)).toBeUndefined();
  });

  it('메뉴가 없으면 undefined', () => {
    expect(activeNavItem('/admin', [])).toBeUndefined();
  });
});

const menu = (over: Partial<MenuRow> & Pick<MenuRow, 'id' | 'key' | 'defaultLabel'>): MenuRow => ({
  parentId: null,
  label: null,
  path: null,
  sort: 0,
  isActive: true,
  ...over,
});

const MENUS: MenuRow[] = [
  menu({ id: 'm0', key: 'dashboard', defaultLabel: '대시보드', path: '/admin', sort: 0 }),
  menu({ id: 'g1', key: 'content', defaultLabel: '콘텐츠', sort: 10 }),
  menu({ id: 'g2', key: 'system', defaultLabel: '시스템', sort: 40 }),
  menu({
    id: 'c2',
    key: 'album',
    defaultLabel: '교회앨범',
    path: '/admin/album',
    parentId: 'g1',
    sort: 40,
  }),
  menu({
    id: 'c1',
    key: 'bulletin',
    defaultLabel: '주보',
    label: '주보 관리',
    path: '/admin/bulletin',
    parentId: 'g1',
    sort: 10,
  }),
  menu({
    id: 'c3',
    key: 'garden',
    defaultLabel: '성복의 뜰',
    path: '/admin/garden',
    parentId: 'g1',
    sort: 30,
    isActive: false,
  }),
  menu({
    id: 's1',
    key: 'users',
    defaultLabel: '사용자',
    path: '/admin/users',
    parentId: 'g2',
    sort: 10,
  }),
];

describe('can', () => {
  const perms: Permission[] = [{ menuKey: 'bulletin', action: 'READ' }];
  it('가진 권한이면 참, 아니면 거짓', () => {
    expect(can(perms, 'bulletin', 'READ')).toBe(true);
    expect(can(perms, 'bulletin', 'UPDATE')).toBe(false);
    expect(can(perms, 'album', 'READ')).toBe(false);
  });
});

const read = (...keys: string[]): Permission[] =>
  keys.map(menuKey => ({ menuKey, action: 'READ' }));

describe('buildAdminNav', () => {
  it('조회 권한이 있고 사용 중인 화면만, 묶음별 · 순서대로, 바꾼 이름으로', () => {
    expect(buildAdminNav(MENUS, read('bulletin', 'album', 'garden'))).toEqual([
      {
        key: 'dashboard',
        label: '',
        items: [{ key: 'dashboard', href: '/admin', label: '대시보드' }],
      },
      {
        key: 'content',
        label: '콘텐츠',
        items: [
          { key: 'bulletin', href: '/admin/bulletin', label: '주보 관리' },
          { key: 'album', href: '/admin/album', label: '교회앨범' },
        ],
      },
    ]);
  });

  it('대시보드는 권한이 없어도 보이고, 화면이 하나도 없는 묶음은 뺀다', () => {
    expect(buildAdminNav(MENUS, [])).toEqual([
      {
        key: 'dashboard',
        label: '',
        items: [{ key: 'dashboard', href: '/admin', label: '대시보드' }],
      },
    ]);
  });

  it('분류 관리 · 코드 관리는 왼쪽 메뉴에 그리지 않는다 — 각 화면의 [○○ 편집] 창이 대신하고, 메뉴는 권한의 그릇으로 남는다(2026-11-30 사용자)', () => {
    const menus = [
      ...MENUS,
      menu({
        id: 'c4',
        key: 'categories',
        defaultLabel: '분류 관리',
        path: '/admin/categories',
        parentId: 'g1',
        sort: 50,
      }),
      menu({
        id: 's2',
        key: 'codes',
        defaultLabel: '코드 관리',
        path: '/admin/codes',
        parentId: 'g2',
        sort: 20,
      }),
    ];
    const keys = buildAdminNav(menus, read('bulletin', 'categories', 'codes', 'users'))
      .flatMap(g => g.items)
      .map(i => i.key);
    expect(keys).toEqual(['dashboard', 'bulletin', 'users']);
    expect(NAV_HIDDEN.has('categories')).toBe(true);
  });

  it('조회가 아닌 권한만으로는 메뉴가 보이지 않는다', () => {
    const nav = buildAdminNav(MENUS, [{ menuKey: 'users', action: 'UPDATE' }]);
    expect(nav.flatMap(g => g.items).map(i => i.key)).toEqual(['dashboard']);
  });

  it('flattenNav 는 묶음을 펼친 항목 목록', () => {
    expect(flattenNav(buildAdminNav(MENUS, read('users'))).map(i => i.key)).toEqual([
      'dashboard',
      'users',
    ]);
  });

  it('화면이 아직 없는 메뉴는 보이지 않는다 — «준비 중» 으로 늘어놓지 않고, 화면이 하나도 없는 묶음도 뺀다', () => {
    const nav = buildAdminNav(MENUS, read('bulletin', 'users'), new Set(['dashboard', 'users']));
    expect(nav.find(g => g.key === 'content')).toBeUndefined();
    expect(flattenNav(nav).map(i => i.key)).toEqual(['dashboard', 'users']);
    expect(nav.flatMap(g => g.items).every(i => !('ready' in i))).toBe(true);
  });
});

describe('buildBreadcrumbs', () => {
  const NAV = buildAdminNav(MENUS, read('users', 'bulletin'));

  it('메뉴 아래 다른 화면 묶음의 더하기 · 수정(메뉴 관리 › 영상 분류) — «새로 만들기» · «수정»(«상세» 아님)', () => {
    expect(buildBreadcrumbs('/admin/users/video/new', NAV).at(-1)).toEqual({
      label: '새로 만들기',
    });
    expect(
      buildBreadcrumbs('/admin/users/video/0190a0b0-0000-7000-8000-000000000001/edit', NAV).at(-1)
    ).toEqual({
      label: '수정',
    });
  });

  it('대메뉴 › 메뉴', () => {
    expect(buildBreadcrumbs('/admin/users', NAV)).toEqual([
      { label: '시스템' },
      { label: '사용자', href: '/admin/users' },
    ]);
  });

  it('등록 · 상세 · 수정 화면은 끝에 칸이 더 붙는다(상세는 수정 화면에서 누를 수 있게)', () => {
    const ID = '0190a0b0-0000-7000-8000-000000000001';
    expect(buildBreadcrumbs('/admin/users/new', NAV).at(-1)).toEqual({ label: '새로 만들기' });
    expect(buildBreadcrumbs(`/admin/users/${ID}`, NAV).at(-1)).toEqual({ label: '상세' });
    expect(buildBreadcrumbs(`/admin/users/${ID}/edit`, NAV).slice(-2)).toEqual([
      { label: '상세', href: `/admin/users/${ID}` },
      { label: '수정' },
    ]);
  });

  it('한 화면짜리 메뉴(홈 히어로 · 예배 시간표)의 «edit» 는 보기 › 수정', () => {
    expect(buildBreadcrumbs('/admin/users/edit', NAV).slice(1)).toEqual([
      { label: '사용자', href: '/admin/users' },
      { label: '수정' },
    ]);
  });

  it('메뉴 아래 링크의 화면(담임목사 · 부서)은 링크 이름 — «원로 · 담임목사 › 상세» 대신 «담임목사», 그 아래 edit 는 수정', () => {
    const links = { users: [{ label: '담임목사', href: '/admin/users/lead' }] };
    const nav = buildAdminNav(MENUS, read('users'), undefined, links);
    expect(buildBreadcrumbs('/admin/users/lead', nav)).toEqual([
      { label: '시스템' },
      { label: '담임목사', href: '/admin/users/lead' },
    ]);
    expect(buildBreadcrumbs('/admin/users/lead/edit', nav).slice(1)).toEqual([
      { label: '담임목사', href: '/admin/users/lead' },
      { label: '수정' },
    ]);
    // 링크가 아닌 주소(메뉴 주소 · 다른 글)는 그대로
    expect(buildBreadcrumbs('/admin/users/other', nav).at(-1)).toEqual({ label: '상세' });
  });

  it('대시보드 · 모르는 주소', () => {
    expect(buildBreadcrumbs('/admin', NAV)).toEqual([{ label: '대시보드', href: '/admin' }]);
    expect(buildBreadcrumbs('/admin/nope', NAV)).toEqual([{ label: '관리자' }]);
  });
});

describe('screenLabel', () => {
  it('메뉴 관리에서 바꾼 이름을 화면 제목으로 쓴다(없으면 기본값)', () => {
    const nav = buildAdminNav(MENUS, read('bulletin'));
    expect(screenLabel(nav, 'bulletin', '주보')).toBe('주보 관리');
    expect(screenLabel(nav, 'users', '사용자')).toBe('사용자');
  });
});

describe('isManageGroup', () => {
  it('«관리» 구역은 admin- 묶음(새가족 · 사이트 설정 · 사용자 · 권한), 나머지는 «홈페이지» 구역(2026-12-07)', () => {
    expect(isManageGroup('admin-newcomers')).toBe(true);
    expect(isManageGroup('admin-people')).toBe(true);
    expect(isManageGroup('site-news')).toBe(false);
    expect(isManageGroup('home-hero')).toBe(false);
  });
});

describe('메뉴 아래 링크(다음세대 8부서 · 자료실 시트지 3종)', () => {
  const menus = [
    menu({ id: 'g', key: 'site-news', defaultLabel: '교회소식', sort: 50 }),
    menu({
      id: 'b',
      key: 'bulletin',
      defaultLabel: '주보',
      path: '/admin/bulletin',
      parentId: 'g',
      sort: 10,
    }),
  ];

  it('링크를 준 메뉴에만 붙는다 — 화면 · 권한은 메뉴 하나 그대로', () => {
    const links = { bulletin: [{ label: '올해', href: '/admin/bulletin?year=2026' }] };
    const [news] = buildAdminNav(menus, read('bulletin'), undefined, links);
    expect(news.items[0].links).toEqual(links.bulletin);
    expect(buildAdminNav(menus, read('bulletin'))[0].items[0]).not.toHaveProperty('links');
  });

  it('adminNavLinks — 다음세대는 홈페이지와 같은 이름 · 순서로 8부서, 담당 부서가 정해졌으면 그 부서만', () => {
    const all = adminNavLinks(null).departments;
    expect(all.map(l => l.label)).toEqual([
      '영아부',
      '유치부',
      '유년부',
      '초등부',
      '중등부',
      '고등부',
      '청년부',
      '영어예배부',
    ]);
    expect(all[0].href).toBe('/admin/departments/infant');
    expect(adminNavLinks('young-adult').departments).toEqual([
      { label: '청년부', href: '/admin/departments/young-adult' },
    ]);
  });

  it('adminNavLinks — 자료실은 홈페이지와 같은 이름으로 시트지 3종(목록을 그 종류로 걸러서)', () => {
    expect(adminNavLinks(null).resources).toEqual([
      { label: '주일 설교 시트지', href: '/admin/resources?section=SUNDAY' },
      { label: '시리즈 설교 시트지', href: '/admin/resources?section=SERIES' },
      { label: '가정·명절·절기 설교 시트지', href: '/admin/resources?section=SEASONAL' },
    ]);
  });

  it('다음세대 부서 화면의 경로 표시는 «다음세대 › 고등부 › 수정»(메뉴 아래 링크 이름)', () => {
    const menus = [
      menu({ id: 'g', key: 'site-next-generation', defaultLabel: '다음세대', sort: 40 }),
      menu({
        id: 'd',
        key: 'departments',
        defaultLabel: '다음세대 부서',
        path: '/admin/departments',
        parentId: 'g',
        sort: 10,
      }),
    ];
    const nav = buildAdminNav(menus, read('departments'), undefined, {
      departments: adminNavLinks(null).departments,
    });
    expect(buildBreadcrumbs('/admin/departments/high/edit', nav)).toEqual([
      { label: '다음세대' },
      { label: '고등부', href: '/admin/departments/high' },
      { label: '수정' },
    ]);
  });

  it('adminNavLinks — 원로 · 담임목사는 홈페이지와 같은 이름 · 순서로 두 줄', () => {
    expect(adminNavLinks(null).pastors).toEqual([
      { label: '원로목사', href: '/admin/pastors/emeritus' },
      { label: '담임목사', href: '/admin/pastors/lead' },
    ]);
    expect(activeNavLink('/admin/pastors/lead/edit', '', adminNavLinks(null).pastors)?.label).toBe(
      '담임목사'
    );
  });

  it('activeNavLink — 주소와 걸러 둔 조건이 맞는 링크, 하위 화면(상세 · 수정)도 그 링크', () => {
    const { departments, resources } = adminNavLinks(null);
    expect(activeNavLink('/admin/departments/high/edit', '', departments)?.label).toBe('고등부');
    expect(activeNavLink('/admin/resources', '?section=SERIES&page=2', resources)?.label).toBe(
      '시리즈 설교 시트지'
    );
    // 걸러 두지 않은 목록 · 글 하나의 화면은 링크를 고를 수 없다 — 메뉴(설교 시트지)만 켜진다
    expect(activeNavLink('/admin/resources', '', resources)).toBeUndefined();
    expect(activeNavLink('/admin/resources/abc', '', resources)).toBeUndefined();
    expect(activeNavLink('/admin/departments', '', departments)).toBeUndefined();
  });
});

describe('navRows', () => {
  it('묶음 안의 줄 — 메뉴 하나에 링크가 있으면 링크를(다음세대 8부서 · 시트지 3종), 아니면 메뉴를', () => {
    const links = [{ label: '고등부', href: '/admin/departments/high' }];
    expect(
      navRows({
        key: 'site-next-generation',
        label: '다음세대',
        items: [{ key: 'departments', href: '/admin/departments', label: '다음세대 부서', links }],
      })
    ).toEqual([
      {
        key: '/admin/departments/high',
        label: '고등부',
        href: '/admin/departments/high',
        link: true,
      },
    ]);
    expect(
      navRows({
        key: 'admin-newcomers',
        label: '새가족',
        items: [{ key: 'newcomers', href: '/admin/newcomers', label: '접수', badge: 3 }],
      })
    ).toEqual([
      { key: 'newcomers', label: '접수', href: '/admin/newcomers', badge: 3, link: false },
    ]);
  });

  it('묶음에 메뉴가 여럿이어도 링크가 있는 메뉴는 링크로 펼친다(교회소개 — 원로목사 · 담임목사 + 다른 메뉴)', () => {
    expect(
      navRows({
        key: 'site-about',
        label: '교회소개',
        items: [
          {
            key: 'pastors',
            href: '/admin/pastors',
            label: '원로 · 담임목사',
            links: [
              { label: '원로목사', href: '/admin/pastors/emeritus' },
              { label: '담임목사', href: '/admin/pastors/lead' },
            ],
          },
          { key: 'staff', href: '/admin/staff', label: '섬기는 이들' },
        ],
      }).map(r => [r.label, r.link])
    ).toEqual([
      ['원로목사', true],
      ['담임목사', true],
      ['섬기는 이들', false],
    ]);
  });

  it('navSection — 대시보드 묶음은 «홈페이지» 도 «관리» 도 아니다', () => {
    expect(navSection({ key: 'dashboard', label: '', items: [] })).toBe('top');
    expect(navSection({ key: 'home-hero', label: '', items: [] })).toBe('site');
    expect(navSection({ key: 'admin-people', label: '사용자 · 권한', items: [] })).toBe('manage');
  });
});

describe('첫 화면(홈 히어로) — 왼쪽 메뉴에는 없고 «홈» 아래(2026-12-07)', () => {
  const menus = [
    menu({ id: 'd', key: 'dashboard', defaultLabel: '대시보드', path: '/admin', sort: 0 }),
    menu({ id: 'h', key: 'home', defaultLabel: '홈', path: '/admin/home', sort: 5 }),
    menu({
      id: 'hh',
      key: 'home-hero',
      defaultLabel: '첫 화면',
      path: '/admin/home-hero',
      sort: 10,
    }),
  ];
  const nav = buildAdminNav(menus, read('home', 'home-hero'));

  it('왼쪽 메뉴에 그리지 않는다', () => {
    expect(NAV_HIDDEN.has('home-hero')).toBe(true);
    expect(flattenNav(nav).map(i => i.key)).toEqual(['dashboard', 'home']);
  });

  it('«홈» 권한 없이 첫 화면 권한만 있으면 첫 화면을 그린다 — 들어갈 길이 없어지지 않게', () => {
    const only = buildAdminNav(menus, read('home-hero'));
    expect(flattenNav(only).map(i => i.key)).toEqual(['dashboard', 'home-hero']);
  });

  it('첫 화면 권한만 있는 사람 — 그 메뉴가 켜지고 경로는 «첫 화면 › …» 하나', () => {
    const only = buildAdminNav(menus, read('home-hero'));
    expect(activeNavItem('/admin/home-hero/abc', flattenNav(only))?.key).toBe('home-hero');
    expect(buildBreadcrumbs('/admin/home-hero/abc/edit', only)).toEqual([
      { label: '첫 화면', href: '/admin/home-hero' },
      { label: '상세', href: '/admin/home-hero/abc' },
      { label: '수정' },
    ]);
  });

  it('첫 화면 화면들에서는 «홈» 이 켜진다', () => {
    expect(activeNavItem('/admin/home-hero', flattenNav(nav))?.key).toBe('home');
    expect(activeNavItem('/admin/home-hero/abc/edit', flattenNav(nav))?.key).toBe('home');
  });

  it('경로는 홈 › 첫 화면 › …', () => {
    expect(buildBreadcrumbs('/admin/home-hero', nav)).toEqual([
      { label: '홈', href: '/admin/home' },
      { label: '첫 화면', href: '/admin/home-hero' },
    ]);
    expect(buildBreadcrumbs('/admin/home-hero/abc/edit', nav)).toEqual([
      { label: '홈', href: '/admin/home' },
      { label: '첫 화면', href: '/admin/home-hero' },
      { label: '상세', href: '/admin/home-hero/abc' },
      { label: '수정' },
    ]);
  });
});
