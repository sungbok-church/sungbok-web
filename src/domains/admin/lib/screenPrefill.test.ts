import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import type { AdminNavGroup, Permission } from './adminNav';
import {
  CREATE_SCREENS,
  DETAIL_SCREENS,
  EDIT_SCREENS,
  PREFILL_PLACEHOLDER,
  SETTINGS_EDIT_SCREENS,
  prefillPaths,
  shouldPrefill,
} from './screenPrefill';

const PANEL = join(process.cwd(), 'src/app/admin/(panel)');
const perms = (...pairs: [string, Permission['action']][]): Permission[] =>
  pairs.map(([menuKey, action]) => ({ menuKey, action }));

const nav: AdminNavGroup[] = [
  { key: 'dashboard', label: '', items: [{ key: 'dashboard', href: '/admin', label: '대시보드' }] },
  {
    key: 'content',
    label: '콘텐츠',
    items: [
      { key: 'bulletin', href: '/admin/bulletin', label: '주보' },
      { key: 'categories', href: '/admin/categories', label: '분류 관리' },
    ],
  },
  {
    key: 'system',
    label: '시스템',
    items: [
      { key: 'codes', href: '/admin/codes', label: '코드 관리' },
      { key: 'codes-copy', href: '/admin/codes', label: '같은 주소' },
    ],
  },
];

describe('prefillPaths — 미리 받아 둘 화면(왼쪽 메뉴의 주소)', () => {
  it('메뉴 순서대로, 같은 주소는 한 번만', () => {
    expect(prefillPaths(nav, [])).toEqual([
      '/admin',
      '/admin/bulletin',
      '/admin/categories',
      '/admin/codes',
      `/admin/bulletin/${PREFILL_PLACEHOLDER}`,
    ]);
  });

  it('관리자 주소가 아니면 넣지 않는다', () => {
    const odd: AdminNavGroup[] = [
      {
        key: 'x',
        label: '',
        items: [
          { key: 'site', href: '/', label: '홈' },
          { key: 'ext', href: 'https://example.com/admin', label: '바깥' },
          { key: 'look', href: '/administrator', label: '비슷한 주소' },
        ],
      },
    ];
    expect(prefillPaths(odd, perms(['site', 'CREATE']))).toEqual([]);
  });
});

describe('prefillPaths — 등록 화면', () => {
  const withBulletin: AdminNavGroup[] = [
    {
      key: 'content',
      label: '콘텐츠',
      items: [
        { key: 'bulletin', href: '/admin/bulletin', label: '주보' },
        { key: 'resources', href: '/admin/resources', label: '설교 시트지' },
        { key: 'categories', href: '/admin/categories', label: '분류 관리' },
      ],
    },
  ];

  it('만들기 권한이 있는 메뉴의 등록 화면을 메뉴 화면들 다음에 넣는다', () => {
    expect(
      prefillPaths(withBulletin, perms(['bulletin', 'CREATE'], ['resources', 'READ'])).slice(0, 4)
    ).toEqual(['/admin/bulletin', '/admin/resources', '/admin/categories', '/admin/bulletin/new']);
    expect(
      prefillPaths(withBulletin, perms(['bulletin', 'CREATE'], ['resources', 'READ']))
    ).not.toContain('/admin/resources/new');
  });

  it('등록 화면이 없는 메뉴는 만들기 권한이 있어도 넣지 않는다', () => {
    expect(prefillPaths(withBulletin, perms(['categories', 'CREATE']))).not.toContain(
      '/admin/categories/new'
    );
  });

  it('CREATE_SCREENS 는 실제 등록 화면(<메뉴>/new/page.tsx)과 같다', () => {
    const actual = readdirSync(PANEL).filter(dir => existsSync(join(PANEL, dir, 'new/page.tsx')));
    expect([...CREATE_SCREENS].sort()).toEqual(actual.sort());
  });
});

describe('prefillPaths — 상세 · 수정 화면(글마다 주소가 달라도 화면 종류마다 한 번이면 된다)', () => {
  const withAlbum: AdminNavGroup[] = [
    {
      key: 'content',
      label: '콘텐츠',
      items: [
        { key: 'album', href: '/admin/album', label: '교회앨범' },
        { key: 'newcomers', href: '/admin/newcomers', label: '새가족' },
        { key: 'codes', href: '/admin/codes', label: '코드 관리' },
      ],
    },
  ];
  const X = PREFILL_PLACEHOLDER;

  it('상세는 보이는 메뉴면, 수정은 고치기 권한이 있으면 — 없는 글의 주소 하나로, 등록 화면 다음에', () => {
    expect(
      prefillPaths(
        withAlbum,
        perms(['album', 'CREATE'], ['album', 'UPDATE'], ['newcomers', 'UPDATE'])
      )
    ).toEqual([
      '/admin/album',
      '/admin/newcomers',
      '/admin/codes',
      '/admin/album/new',
      `/admin/album/${X}`,
      `/admin/newcomers/${X}`,
      `/admin/album/${X}/edit`,
    ]);
  });

  it('고치기 권한이 없으면 수정 화면은 넣지 않는다', () => {
    expect(prefillPaths(withAlbum, perms(['album', 'READ']))).not.toContain(
      `/admin/album/${X}/edit`
    );
  });

  it('DETAIL_SCREENS · EDIT_SCREENS 는 실제 화면(<메뉴>/[id]/page.tsx · [id]/edit/page.tsx)과 같다', () => {
    const dirs = readdirSync(PANEL, { withFileTypes: true })
      .filter(e => e.isDirectory())
      .map(e => e.name);
    const detail = dirs.filter(dir =>
      readdirSync(join(PANEL, dir), { withFileTypes: true }).some(
        e =>
          e.isDirectory() &&
          /^\[[a-z]+\]$/.test(e.name) &&
          existsSync(join(PANEL, dir, e.name, 'page.tsx'))
      )
    );
    const edit = dirs.filter(dir =>
      readdirSync(join(PANEL, dir), { withFileTypes: true }).some(
        e =>
          e.isDirectory() &&
          /^\[[a-z]+\]$/.test(e.name) &&
          existsSync(join(PANEL, dir, e.name, 'edit/page.tsx'))
      )
    );
    expect([...DETAIL_SCREENS].sort()).toEqual(detail.sort());
    expect([...EDIT_SCREENS].sort()).toEqual(edit.sort());
  });
});

describe('prefillPaths — 설정 화면의 수정(<메뉴>/edit — 글 하나뿐인 설정)', () => {
  const settings: AdminNavGroup[] = [
    {
      key: 'site',
      label: '사이트 화면',
      items: [
        { key: 'worship', href: '/admin/worship', label: '예배 시간표' },
        { key: 'brand', href: '/admin/brand', label: '로고 · 파비콘' },
      ],
    },
  ];

  it('고치기 권한이 있으면 <메뉴>/edit 를 넣는다', () => {
    const paths = prefillPaths(settings, perms(['worship', 'UPDATE'], ['brand', 'READ']));
    expect(paths).toContain('/admin/worship/edit');
    expect(paths).not.toContain('/admin/brand/edit');
  });

  it('SETTINGS_EDIT_SCREENS 는 실제 화면(<메뉴>/edit/page.tsx)과 같다', () => {
    const actual = readdirSync(PANEL).filter(dir => existsSync(join(PANEL, dir, 'edit/page.tsx')));
    expect([...SETTINGS_EDIT_SCREENS].sort()).toEqual(actual.sort());
  });
});

describe('shouldPrefill — 이 배포에서 이 브라우저가 아직 미리 받지 않았는가', () => {
  it('배포 표시가 없으면(로컬 개발) 받지 않는다', () => {
    expect(shouldPrefill(null, '')).toBe(false);
  });

  it('처음이거나 배포가 바뀌었으면 받는다', () => {
    expect(shouldPrefill(null, 'dpl_b')).toBe(true);
    expect(shouldPrefill('dpl_a', 'dpl_b')).toBe(true);
  });

  it('이 배포에서 이미 받았으면 받지 않는다', () => {
    expect(shouldPrefill('dpl_b', 'dpl_b')).toBe(false);
  });
});
