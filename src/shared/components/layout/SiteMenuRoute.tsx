import { loadSiteNav } from '@/shared/api/siteNavLoad.server';
import { menuDescription } from '@/shared/config/pageDescriptions';
import { menuLabel } from '@/shared/config/siteMenu';
import { pageMetadata } from '@/shared/lib/seo';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

/**
 * 홈페이지 메뉴 한 칸의 레이아웃(설계 6.5) — 메뉴 페이지 폴더마다 둔다(`about/staff/layout.tsx` 등, siteNav.test 가 잠근다).
 *  · 그 메뉴가 꺼져 있으면 없는 페이지(404) — 그 아래 글 페이지(주보 한 호 등)도 함께.
 *  · 브라우저 제목은 메뉴 이름(관리자에서 바꾼 이름) · 설명 · 대표 주소 · 공유 미리보기(seo.pageMetadata) — 글 페이지는 자기 것으로 덮는다.
 */
export const siteMenuRoute = (path: string) => ({
  generateMetadata: async (): Promise<Metadata> => {
    const label = menuLabel(await loadSiteNav(), path);
    return label
      ? pageMetadata({
          title: `${label} | 성복교회`,
          description: menuDescription(path, label),
          path,
        })
      : {};
  },
  Layout: async ({ children }: { children: ReactNode }) => {
    if (!menuLabel(await loadSiteNav(), path)) notFound();
    return children;
  },
});

type PageParams = { params: Promise<{ page: string }> };

/**
 * 관리자에서 더하는 분류의 레이아웃(ADR 0034) — 분류 페이지가 `<메뉴>/[page]` 한 곳이라 주소의 분류 이름으로 같은 판정을 한다.
 * 그 분류가 없거나 꺼져 있으면 없는 페이지(404), 제목은 분류 이름.
 */
export const siteMenuPageRoute = (section: string) => ({
  generateMetadata: async ({ params }: PageParams): Promise<Metadata> => {
    const { page } = await params;
    const path = `/${section}/${page}`;
    const label = menuLabel(await loadSiteNav(), path);
    return label
      ? pageMetadata({
          title: `${label} | 성복교회`,
          description: menuDescription(path, label),
          path,
        })
      : {};
  },
  Layout: async ({ children, params }: PageParams & { children: ReactNode }) => {
    const { page } = await params;
    if (!menuLabel(await loadSiteNav(), `/${section}/${page}`)) notFound();
    return children;
  },
});
