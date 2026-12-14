// Next 가 redirects 의 source 를 맞출 때 쓰는 것과 같은 판 · 같은 옵션(next/dist/lib/build-custom-route.js)
// @ts-expect-error -- Next 안에 넣어 둔 판이라 타입 선언이 없다(pathToRegexp(source) 하나만 쓴다)
import { pathToRegexp } from 'next/dist/compiled/path-to-regexp';
import { describe, expect, it } from 'vitest';

import { LEGACY_BOARDS, legacySiteRedirects } from './legacySite';
import { siteNav } from './siteNav';

// 코드 메뉴 주소 + 관리자에서 더한 예배 분류(운영 메뉴, 2026-12-14) + 홈 영역
const codePaths = new Set(
  siteNav.flatMap(s =>
    'children' in s ? s.children.map(c => `/${s.slug}/${c.slug}`) : [`/${s.slug}`]
  )
);
const knownPaths = new Set([
  ...codePaths,
  '/worship/friday',
  '/worship/special',
  '/worship/weekday',
  '/',
]);

describe('LEGACY_BOARDS — 예전 홈페이지(그누보드) 게시판 번호 → 새 페이지', () => {
  it('예전 첫 화면에 걸린 게시판 28개를 모두 갖는다', () => {
    const boards = (
      '0101 0102 0104 0105 0106 0107 0109 0111 0201 0202 0203 0204 0301 0302 0303 0304 0305 0306 ' +
      '0307 0308 0309 0401 0402 0404 0406 0407 0408 0409'
    ).split(' ');
    for (const b of boards) expect(LEGACY_BOARDS, b).toHaveProperty(b);
  });

  it('보내는 곳은 새 사이트에 있는 주소다(#자리는 떼고 본다)', () => {
    for (const [board, to] of Object.entries(LEGACY_BOARDS))
      expect(knownPaths.has(to.split('#')[0]), `${board} → ${to}`).toBe(true);
  });
});

describe('legacySiteRedirects', () => {
  const rules = legacySiteRedirects();

  it('게시판마다 한 줄 — 예전 /bbs/ 아래 어느 파일이든(board.php · download.php 등) 그 번호(bo_table)면 영구 이동(308)', () => {
    expect(rules).toContainEqual({
      source: '/bbs/:path*',
      has: [{ type: 'query', key: 'bo_table', value: '0402' }],
      destination: '/news/bulletin',
      permanent: true,
    });
  });

  it('게시판 줄이 «나머지는 홈» 줄보다 앞에 온다(먼저 맞는 줄이 쓰인다)', () => {
    const lastBoard = rules.findLastIndex(r => 'has' in r);
    const firstCatchAll = rules.findIndex(r => !('has' in r));
    expect(lastBoard).toBeLessThan(firstCatchAll);
  });

  it('그 밖의 예전 주소(/bbs/* · /adm · /adm/* · /index.php)는 홈으로 영구 이동', () => {
    for (const source of ['/bbs/:path*', '/adm/:path*', '/index.php'])
      expect(rules).toContainEqual({ source, destination: '/', permanent: true });
  });

  const matches = (path: string) =>
    rules.some(r =>
      (
        pathToRegexp(r.source, [], { strict: true, sensitive: false, delimiter: '/' }) as RegExp
      ).test(path)
    );

  it('예전 주소에는 맞는다', () => {
    for (const path of [
      '/bbs/board.php',
      '/bbs/download.php',
      '/bbs',
      '/adm',
      '/adm/member_list.php',
      '/index.php',
    ])
      expect(matches(path), path).toBe(true);
  });

  it('새 사이트의 주소에는 맞지 않는다(관리자 /admin · API 포함)', () => {
    for (const path of [
      ...knownPaths,
      '/admin',
      '/admin/login',
      '/api/home-video',
      '/brand/icon/32',
      '/news/bulletin/2026-12-07',
      '/robots.txt',
      '/sitemap.xml',
    ])
      expect(matches(path), path).toBe(false);
  });
});
