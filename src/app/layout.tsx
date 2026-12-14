import { brandAssetPath } from '@/shared/api/brand';
import { loadBrand } from '@/shared/api/brandLoad.server';
import { SITE_DESCRIPTION, SITE_NAME, pageMetadata, siteOrigin } from '@/shared/lib/seo';
import type { Metadata } from 'next';
// 폰트는 외부 CDN 없이 우리 도메인에서 제공한다(ADR 0009). 둘 다 unicode-range 조각이라 쓰인 글자만 받는다.
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
// 숫자·날짜·머리표(.b1-mono, 29개 파일) — 라틴 글자만 쓰므로 latin 조각만 넣는다
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-600.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import './globals.css';

// 파비콘 · 휴대폰 바로가기 아이콘은 관리자 «로고 · 파비콘» 설정에서(2026-12-01) — 설정이 바뀌면 주소(?v=)가 바뀐다.
// 올리지 않았으면 레포의 기본 파비콘(app/brand 가 public/default-favicon.png 로 보낸다).
// 검색 · 공유 미리보기의 기본값(seo.ts) — 대표 주소(metadataBase)는 운영 도메인을 따른다. 대표 주소(canonical)는 여기 두지 않는다
// (아래 페이지가 모두 물려받아 «홈» 을 가리키게 된다) — 공개 페이지가 각자 pageMetadata 로 단다.
export const generateMetadata = async (): Promise<Metadata> => {
  const { version } = await loadBrand();
  const { openGraph, twitter } = pageMetadata({ title: SITE_NAME, path: '/' });
  return {
    metadataBase: new URL(siteOrigin()),
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    openGraph: { ...openGraph, url: undefined },
    twitter,
    icons: {
      icon: [{ url: brandAssetPath('icon', 32, version), sizes: '32x32', type: 'image/png' }],
      apple: [{ url: brandAssetPath('icon', 180, version), sizes: '180x180', type: 'image/png' }],
    },
  };
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body
        suppressHydrationWarning
        className="bg-b1-bg text-b1-text flex min-h-dvh flex-col font-sans antialiased"
      >
        {/* 묵은 탭이 지워진 CSS 를 불러 글자만 남았으면 한 번 새로고침(shared/lib/staleStylesheetReload) — defer 라야
            <head> 의 스타일시트가 끝난 뒤에 돈다. Next 의 파일에 기대지 않는 고정 주소(묵은 HTML 에선 그 파일도 404) */}
        <script src="/stale-css-reload.js" defer />
        {/* 헤더·푸터는 묶음마다 다르다 — 공개 사이트는 (site)/layout.tsx, 관리자는 admin/layout.tsx */}
        {children}
      </body>
    </html>
  );
}
