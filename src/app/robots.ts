import type { MetadataRoute } from 'next';

import { siteOrigin } from '@/shared/lib/seo';

// robots.txt — 검색엔진에 «관리자 · 예약 작업은 수집하지 말고, 페이지 목록은 sitemap.xml» 을 알린다.
// 공개 읽기 API(/api/home-video · /api/worship-video)는 막지 않는다 — 서버에서 못 받은 화면은 브라우저가 이것으로 채우는데,
// 막으면 검색엔진이 빈 목록 화면을 수집한다(구글: 화면을 그리는 데 필요한 자원은 막지 말 것).
// 견본(/design) · 기획(/plan) 은 막지 않는다 — 페이지마다 noindex 를 달아 두었고, 막으면 그 표시를 읽지 못한다.
// 미리보기 배포는 Vercel 이 응답 헤더(X-Robots-Tag: noindex)로 따로 막는다.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/cron/'] },
    sitemap: `${siteOrigin()}/sitemap.xml`,
  };
}
