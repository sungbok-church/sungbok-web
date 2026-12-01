import { SpeedInsights } from '@vercel/speed-insights/next';
import { brandAssetPath } from '@/shared/api/brand';
import { loadBrand } from '@/shared/api/brandLoad.server';
import type { Metadata } from 'next';
// 폰트는 외부 CDN 없이 우리 도메인에서 제공한다(ADR 0009). 둘 다 unicode-range 조각이라 쓰인 글자만 받는다.
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import '@fontsource/nanum-brush-script/400.css'; // 붓글씨(.b1-brush) 예비 — 평소엔 globals.css 의 'Sungbok Brush'(쓰는 글자만)로 끝난다
// 숫자·날짜·머리표(.b1-mono, 29개 파일) — 라틴 글자만 쓰므로 latin 조각만 넣는다
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-600.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import './globals.css';

// 파비콘 · 휴대폰 바로가기 아이콘은 관리자 «로고 · 파비콘» 설정에서(2026-12-01) — 설정이 바뀌면 주소(?v=)가 바뀐다.
// 올리지 않았으면 레포의 기본 파비콘(app/brand 가 public/default-favicon.png 로 보낸다).
export const generateMetadata = async (): Promise<Metadata> => {
  const { version } = await loadBrand();
  return {
    title: '성복교회',
    description: '성복교회 홈페이지',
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
        {/* 헤더·푸터는 묶음마다 다르다 — 공개 사이트는 (site)/layout.tsx, 관리자는 admin/layout.tsx */}
        {children}
        {/* 실제 방문자 폰의 첫 화면·LCP 측정(Vercel 대시보드 Speed Insights). 배포 환경에서만 수집한다. */}
        <SpeedInsights />
      </body>
    </html>
  );
}
