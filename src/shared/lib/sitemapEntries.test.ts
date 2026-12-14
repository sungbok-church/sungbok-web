import { describe, expect, it } from 'vitest';

import { menuPaths, sitemapEntries } from './sitemapEntries';

const nav = [
  {
    label: '교회소개',
    slug: 'about',
    children: [
      { label: '담임목사', slug: 'pastor' },
      { label: '연혁', slug: 'history' },
    ],
  },
  { label: '찾아오시는 길', slug: 'location' },
];

describe('menuPaths', () => {
  it('하위가 있는 메뉴는 하위 주소만, 없는 메뉴는 자기 주소', () => {
    expect(menuPaths(nav)).toEqual(['/about/pastor', '/about/history', '/location']);
  });
});

describe('sitemapEntries', () => {
  it('홈 · 메뉴 · 글 페이지를 절대 주소로 — 날짜가 있으면 lastModified', () => {
    expect(
      sitemapEntries('https://sungbok.or.kr', nav, [
        { path: '/about/pastor/2026-12-07', lastModified: '2026-12-07' },
        { path: '/about/history/abc' },
      ])
    ).toEqual([
      { url: 'https://sungbok.or.kr/' },
      { url: 'https://sungbok.or.kr/about/pastor' },
      { url: 'https://sungbok.or.kr/about/history' },
      { url: 'https://sungbok.or.kr/location' },
      { url: 'https://sungbok.or.kr/about/pastor/2026-12-07', lastModified: '2026-12-07' },
      { url: 'https://sungbok.or.kr/about/history/abc' },
    ]);
  });

  it('켜진 메뉴 아래 글만 — 꺼진 메뉴(메뉴 목록에 없는 주소) 아래 글은 404 라 뺀다', () => {
    const urls = sitemapEntries('https://x', nav, [
      { path: '/about/pastor/1' },
      { path: '/about/staff/2' },
      { path: '/news/album/3' },
    ]).map(e => e.url);
    expect(urls).toContain('https://x/about/pastor/1');
    expect(urls).not.toContain('https://x/about/staff/2');
    expect(urls).not.toContain('https://x/news/album/3');
  });

  it('같은 주소는 한 번만(먼저 나온 것)', () => {
    const urls = sitemapEntries('https://x', nav, [
      { path: '/about/pastor' },
      { path: '/about/pastor/a' },
      { path: '/about/pastor/a' },
    ]).map(e => e.url);
    expect(urls.filter(u => u === 'https://x/about/pastor')).toHaveLength(1);
    expect(urls.filter(u => u === 'https://x/about/pastor/a')).toHaveLength(1);
  });

  it('이미 인코딩된 주소는 두 번 인코딩하지 않는다', () => {
    expect(sitemapEntries('https://x', nav, [{ path: '/about/pastor/b%2Fc' }]).at(-1)?.url).toBe(
      'https://x/about/pastor/b%2Fc'
    );
  });

  it('주소의 한글 · 빈칸은 인코딩한다', () => {
    expect(sitemapEntries('https://x', nav, [{ path: '/about/pastor/설교 1' }]).at(-1)?.url).toBe(
      'https://x/about/pastor/%EC%84%A4%EA%B5%90%201'
    );
  });
});
