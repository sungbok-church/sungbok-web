import { AppProvider } from '@/app/_provider';
import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { PreviewFrame } from '@/domains/admin/components/features/PreviewFrame';
import { loadSiteNav } from '@/shared/api/siteNavLoad.server';
import { SiteNavProvider } from '@/shared/components/layout/SiteNavProvider';
import { siteNav } from '@/shared/config/siteNav';
import { notFound } from 'next/navigation';

// 콘텐츠 미리보기 틀(설계 6.10) — 등록 · 수정 · 상세 화면이 iframe 으로 연다. 고치는 내용의 공개 화면 부품만 그대로 그리고
// (헤더 · 꼬리말 · 섹션 머리는 빼고, 2026-12-01 사용자), 내용은 부모 화면이 보낸 저장 전 값이다(서버에 아무것도 남기지 않는다).
// 로그인한 그 메뉴의 조회 권한자만, 검색 제외(관리자 레이아웃). 이 주소만 이 사이트의 iframe 안에 들어갈 수 있다(proxy 의 CSP).
// 부모 창(등록 · 수정)이 iframe 으로 여는 미리보기 틀 — 요청 때 그려도 된다(ADR 0027)
export const instant = false;

/** 메뉴마다 섹션 화면(공개 화면의 폭 · 여백 틀 안)인가 — 홈 히어로 · 새가족 안내(홈 «처음 오신 분께»)는 화면 전체 */
const MENUS = {
  bulletin: { section: true },
  announcements: { section: true },
  garden: { section: true },
  album: { section: true },
  resources: { section: true },
  departments: { section: true },
  'home-hero': { section: false },
  'newcomer-guide': { section: false },
  location: { section: true },
  pastors: { section: true },
  staff: { section: true },
  training: { section: true },
  history: { section: true },
  'worship-videos': { section: true },
} as const;

export default async function AdminPreviewPage({ params }: { params: Promise<{ menu: string }> }) {
  const { menu } = await params;
  if (!Object.hasOwn(MENUS, menu)) notFound();
  const target = MENUS[menu as keyof typeof MENUS];
  // 공개 사이트와 같은 메뉴(관리자에서 바꾼 이름 · 순서)로 — 화면 부품이 메뉴를 쓸 때(목록 링크 등). 못 읽으면 코드 메뉴로
  const [, nav] = await Promise.all([
    requirePermission(menu, 'READ'),
    loadSiteNav().catch(() => siteNav),
  ]);
  // 고치는 내용만 그린다(2026-12-01 사용자 — 위쪽 메뉴 헤더 · 꼬리말 · 섹션 제목 · 탭 줄은 필요 없다). 섹션 화면은 공개 화면과
  // 같은 폭 · 여백의 틀 안에, 홈 히어로 · 새가족 안내는 화면 전체로
  return (
    <AppProvider>
      <SiteNavProvider nav={nav}>
        <main className="flex-1">
          {target.section ? (
            <div className="px-[6vw] py-8 md:py-12">
              <div className="mx-auto w-full max-w-[1320px]">
                <PreviewFrame menu={menu as keyof typeof MENUS} />
              </div>
            </div>
          ) : (
            <PreviewFrame menu={menu as keyof typeof MENUS} />
          )}
        </main>
      </SiteNavProvider>
    </AppProvider>
  );
}
