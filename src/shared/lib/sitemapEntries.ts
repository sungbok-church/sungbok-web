// sitemap.xml 의 줄 — 검색엔진에 «이 사이트의 페이지는 이것들» 을 알린다(app/sitemap.ts 가 데이터를 모아 여기로 넘긴다).
// 우선순위 · 바뀌는 주기는 넣지 않는다 — 구글은 읽지 않는다. 날짜(lastModified)는 확실한 것만.

import type { MetadataRoute } from 'next';

import type { NavSection } from '../config/siteNav';

export type SitemapPage = { path: string; lastModified?: string };

/** 메뉴의 페이지 주소 — 하위가 있으면 하위들(상위 주소는 첫 하위로 넘어가는 주소라 넣지 않는다), 없으면 자기 주소 */
export const menuPaths = (nav: readonly NavSection[]): string[] =>
  nav.flatMap(s =>
    s.children?.length ? s.children.map(c => `/${s.slug}/${c.slug}`) : [`/${s.slug}`]
  );

/** 홈 + 메뉴 + 글 페이지 → sitemap 줄(절대 주소, 같은 주소는 한 번). 글은 켜진 메뉴 아래(«/메뉴/하위/…») 것만 — 꺼진 메뉴 아래 글은 404 다 */
export const sitemapEntries = (
  origin: string,
  nav: readonly NavSection[],
  pages: readonly SitemapPage[]
): MetadataRoute.Sitemap => {
  const seen = new Set<string>();
  const menus = menuPaths(nav);
  const shown = new Set(menus);
  const under = (path: string) => shown.has(path.split('/').slice(0, 3).join('/'));
  const all: SitemapPage[] = [
    { path: '/' },
    ...menus.map(path => ({ path })),
    ...pages.filter(p => under(p.path)),
  ];
  return all.flatMap(({ path, lastModified }) => {
    // URL 이 한글 · 빈칸만 인코딩하고 이미 인코딩된 %XX(resourcePath 등)는 그대로 둔다
    const url = new URL(path, origin).href;
    if (seen.has(url)) return [];
    seen.add(url);
    return [lastModified ? { url, lastModified } : { url }];
  });
};
