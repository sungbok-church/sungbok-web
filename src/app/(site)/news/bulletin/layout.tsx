import { siteMenuRoute } from '@/shared/components/layout/SiteMenuRoute';
import { KeepStateProvider } from '@/shared/lib/hooks/useKeptState';
import type { ReactNode } from 'react';

// 메뉴가 꺼지면 404 · 제목은 메뉴 이름(설계 6.5)
const route = siteMenuRoute('/news/bulletin');
export const generateMetadata = route.generateMetadata;

// 다른 글을 고르면 그 글의 페이지로 옮겨 화면이 새로 만들어진다 — 글과 상관없는 화면 상태(검색어 · 분류 · 펼친 연도 등)는
// 고를 때 다시 만들어지지 않는 이 레이아웃에 둔다(useKeptState, 최적화 R5)
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <route.Layout>
      <KeepStateProvider>{children}</KeepStateProvider>
    </route.Layout>
  );
}
