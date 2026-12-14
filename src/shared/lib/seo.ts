// 검색 · 공유 미리보기(SEO)의 공통 규칙 — 페이지마다 같은 모양의 메타데이터를 만들고, 사이트 주소를 한곳에서 정한다.
// Next 는 레이아웃 · 페이지의 메타데이터를 «얕게» 합친다 — 페이지가 openGraph 를 주면 루트의 openGraph 가 통째로 사라진다.
// 그래서 공개 페이지는 모두 pageMetadata 로 제목 · 설명 · 대표 주소 · 미리보기를 한 번에 채운다.

import type { Metadata } from 'next';

import { pickVariant, type UploadedPhoto } from './photoVariant';

export const SITE_NAME = '성복교회';
export const SITE_DESCRIPTION =
  '삶에 기쁨과 소망을 주는 교회, 성복교회입니다. 예배 안내와 설교 영상, 교회 소식, 찾아오시는 길을 전합니다.';

export type OgImage = { url: string; width?: number; height?: number; alt?: string };

/** 링크 미리보기 기본 그림(1200×630) — `scripts/og-default.mjs` 가 만든다 */
export const DEFAULT_OG_IMAGE: OgImage = {
  url: '/og/default.png',
  width: 1200,
  height: 630,
  alt: SITE_NAME,
};

const LOCAL_ORIGIN = 'http://localhost:3005';

/**
 * 사이트의 대표 주소(검색엔진 · 미리보기가 쓰는 절대 주소의 앞부분) — 환경변수 SITE_URL(GitHub Secret → Sync env to Vercel).
 * 지금 `https://sungbok-web.vercel.app`, 도메인을 옮기면 `https://sungbok.or.kr`. Vercel 시스템 변수(VERCEL_PROJECT_PRODUCTION_URL)로
 * 넘어가지 않는다 — 운영 함수에 오지 않은 일이 있어(VERCEL_ENV, 2026-11-26 실측) 빌드와 재생성의 주소가 달라질 수 있다.
 * Vercel 위(VERCEL=1 — 빌드에는 늘 있다)에서 SITE_URL 이 없으면 던진다: 빠뜨리면 빌드가 실패해 드러난다. 로컬은 개발 서버.
 */
export const siteOrigin = (
  env: Readonly<Record<string, string | undefined>> = process.env
): string => {
  const site = env.SITE_URL?.trim().replace(/\/+$/, '');
  if (site) {
    if (!/^https?:\/\/[^/\s]+$/.test(site))
      throw new Error(`SITE_URL 은 https://도메인 모양이어야 한다: «${site}»`);
    return site;
  }
  if (env.VERCEL)
    throw new Error('SITE_URL 이 없다 — 사이트 대표 주소를 정할 수 없다(deploy-and-env.md 5절)');
  return LOCAL_ORIGIN;
};

const DESCRIPTION_MAX = 160;

/** 검색 결과에 보이는 설명 — 한 줄로, 너무 길면 자른다(검색엔진도 그쯤에서 자른다) */
const tidy = (text: string): string => {
  const one = text.replace(/\s+/g, ' ').trim();
  return one.length > DESCRIPTION_MAX ? `${one.slice(0, DESCRIPTION_MAX - 1)}…` : one;
};

export type PageSeo = {
  /** 탭 제목 그대로(«담임목사 | 성복교회») — 미리보기 제목도 같다 */
  title: string;
  description?: string;
  /** 이 페이지의 주소(«/about/pastor») — 대표 주소(canonical) · 미리보기 주소 */
  path: string;
  image?: OgImage;
  type?: 'website' | 'article' | 'video.other';
};

/** 공개 페이지의 메타데이터 — 제목 · 설명 · 대표 주소 · 공유 미리보기(카카오톡 · 페이스북 · X) */
export const pageMetadata = ({
  title,
  description = SITE_DESCRIPTION,
  path,
  image = DEFAULT_OG_IMAGE,
  type = 'website',
}: PageSeo): Metadata => {
  const desc = tidy(description);
  return {
    title,
    description: desc,
    alternates: { canonical: path },
    openGraph: {
      type,
      siteName: SITE_NAME,
      locale: 'ko_KR',
      title,
      description: desc,
      url: path,
      images: [image],
    },
    twitter: { card: 'summary_large_image', title, description: desc, images: [image.url] },
  };
};

/** «2026-12-07» → «2026년 12월 7일». 모양이 다르면 그대로 */
export const dateLabel = (iso: string): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[1]}년 ${Number(m[2])}월 ${Number(m[3])}일` : iso;
};

/**
 * 영상 한 편의 설명 — «2026년 12월 7일 · 이요셉 목사 · 요한복음 3:16 — 성복교회 주일예배 영상».
 * 날짜가 설교일이 아니라 유튜브 업로드 날짜면(dateFrom 'upload') «… 업로드» 를 붙인다 — 화면도 그렇게 적는다.
 */
export const sermonDescription = (
  v: { date: string; dateFrom?: 'sermon' | 'upload'; preacher?: string; passage?: string },
  pageLabel: string
): string => {
  const date = `${dateLabel(v.date)}${v.dateFrom === 'upload' ? ' 업로드' : ''}`;
  return `${[date, v.preacher, v.passage].filter(Boolean).join(' · ')} — ${SITE_NAME} ${pageLabel} 영상`;
};

/** 미리보기 그림이 받는 폭 — 카카오톡 · 페이스북 권장(1200×630) */
const OG_WIDTH = 1200;

/** 올린 사진 → 미리보기 그림(1200px 이상인 가장 작은 폭별 파일, 없으면 원본). 사진이 없으면 기본 그림 */
export const photoOgImage = (photo: UploadedPhoto | undefined, alt: string): OgImage => {
  if (!photo) return DEFAULT_OG_IMAGE;
  const url = pickVariant(photo.variants, photo.src, OG_WIDTH);
  const width = photo.variants.find(([, u]) => u === url)?.[0] ?? photo.width;
  return { url, width, height: Math.round((photo.height * width) / photo.width), alt };
};

export type ChurchInfo = {
  origin: string;
  address: string;
  phone: string;
  email: string | null;
  /** 사이트 안 경로(«/brand/logo/192?v=…» — 구글 로고 최소 112px 이상) — 없으면 null */
  logo: string | null;
  /** 같은 교회의 다른 공식 주소(유튜브 채널 등) */
  sameAs: readonly string[];
};

/** 교회 구조화 데이터(schema.org Church + Organization) — 검색엔진이 이름 · 주소 · 전화를 교회 정보로 읽는다. 홈에만 싣는다 */
export const churchJsonLd = ({ origin, address, phone, email, logo, sameAs }: ChurchInfo) => ({
  '@context': 'https://schema.org',
  // Church(장소 계열)만으로는 email · logo 가 인식되지 않는다 — 단체(Organization)를 함께 단다
  '@type': ['Church', 'Organization'],
  name: SITE_NAME,
  url: origin,
  address: { '@type': 'PostalAddress', streetAddress: address, addressCountry: 'KR' },
  telephone: phone,
  ...(email ? { email } : {}),
  ...(logo ? { logo: `${origin}${logo}` } : {}),
  ...(sameAs.length ? { sameAs: [...sameAs] } : {}),
});
