import type { NextConfig } from 'next';
import { legacySiteRedirects } from './src/shared/config/legacySite';
import { buildRedirects } from './src/shared/config/siteNav';

// 모든 화면에 싣는 기본 보안 헤더(2026-12-18). 관리자는 proxy 가 CSP(frame-ancestors 포함 — adminCsp)를 따로 싣는다 —
// 두 헤더가 함께 있으면 브라우저는 CSP 의 frame-ancestors 를 따른다(관리자 화면은 그대로 'none', 미리보기 틀만 'self').
// · X-Frame-Options: 다른 사이트가 이 사이트를 틀(iframe) 안에 몰래 띄워 누르게 하는 것(clickjacking)을 막는다. 같은 사이트는 된다(관리자 미리보기 틀).
// · X-Content-Type-Options: 브라우저가 파일 종류를 짐작해 글을 스크립트로 실행하지 않게.
// · Referrer-Policy: 다른 사이트로 갈 때 주소 전체가 아니라 사이트 주소만 넘긴다(브라우저 기본값을 명시 — 지도 · 유튜브 틀은 사이트 주소로 확인한다).
const SECURITY_HEADERS = [
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
];

const nextConfig: NextConfig = {
  // 응답에 «X-Powered-By: Next.js» 를 싣지 않는다 — 쓰는 도구를 밖에 알릴 까닭이 없다
  poweredByHeader: false,
  // next/image 변환기(/_next/image)는 쓰지 않는다 — 레포 사진은 미리 만든 크기 파일(<Photo>),
  // 유튜브 썸네일은 유튜브의 크기별 주소(<YoutubeThumb>)로 받는다(ADR 0013). 외부 주소 허용 목록도 두지 않는다.
  output: 'standalone',
  // 캐시는 'use cache' + cacheLife 한 방식으로(ADR 0024). 링크 미리 받기는 경로마다 공용 틀 하나(Partial Prefetching) —
  // Next 의 새 프로젝트 권장 설정이고 다음 큰 버전부터 항상 켜진다.
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // 한 번 본 화면(요청마다 그리는 화면 — 관리자 전부)을 브라우저가 60초 들고 있다가, 그 안에 링크로 다시 가면 서버에 묻지 않고
    // 바로 보인다(Next 공식 설정, 기본 0초). 저장(Server Action 의 revalidatePath)은 들고 있던 화면을 버리므로 내가 고친 것은
    // 바로 보인다 — 다른 사람이 그 사이 고친 것만 최대 60초 늦게 보일 수 있다(2026-11-28 사용자 결정).
    staleTimes: { dynamic: 60 },
  },
  // 미리 만든 사진 크기 파일(scripts/photo-variants.mjs) — 이름에 원본 해시가 있어 내용이 바뀌면 주소가 바뀐다.
  // public 파일은 기본으로 매번 다시 묻게(max-age=0) 나가므로 /_next/static 과 같은 1년 캐시를 준다.
  async headers() {
    return [
      { source: '/:path*', headers: SECURITY_HEADERS },
      {
        source: '/sized/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
  // 상위 메뉴 → 첫 하위, 레거시 경로 → 새 경로. 목록은 siteNav 에서 파생(siteNav.test.ts 가 검증).
  async redirects() {
    // 예전 홈페이지(그누보드) 주소 넘기기는 도메인을 옮긴 뒤를 위한 것 — 지금도 걸려 있지만 vercel.app 으로 예전 주소가 올 일은 없다
    return [...buildRedirects(), ...legacySiteRedirects()];
  },
};

export default nextConfig;
