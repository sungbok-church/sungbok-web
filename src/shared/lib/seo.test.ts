import { describe, expect, it } from 'vitest';

import {
  DEFAULT_OG_IMAGE,
  SITE_DESCRIPTION,
  SITE_NAME,
  churchJsonLd,
  dateLabel,
  pageMetadata,
  photoOgImage,
  sermonDescription,
  siteOrigin,
} from './seo';

describe('siteOrigin', () => {
  it('SITE_URL 그대로 — 끝 빗금 · 앞뒤 공백은 지운다', () => {
    expect(siteOrigin({ SITE_URL: ' https://sungbok.or.kr/ ', VERCEL: '1' })).toBe(
      'https://sungbok.or.kr'
    );
  });

  it('로컬(Vercel 밖)에서 SITE_URL 이 없으면 개발 서버 주소', () => {
    expect(siteOrigin({})).toBe('http://localhost:3005');
    expect(siteOrigin({ SITE_URL: '  ' })).toBe('http://localhost:3005');
  });

  it('Vercel 위(VERCEL=1)에서 SITE_URL 이 없으면 던진다 — 시스템 변수로 넘어가지 않는다(빠뜨리면 빌드가 실패해 드러난다)', () => {
    expect(() => siteOrigin({ VERCEL: '1' })).toThrow(/SITE_URL/);
    expect(() =>
      siteOrigin({ VERCEL: '1', VERCEL_PROJECT_PRODUCTION_URL: 'sungbok-web.vercel.app' })
    ).toThrow(/SITE_URL/);
  });

  it('SITE_URL 이 http(s) 주소가 아니면 던진다', () => {
    expect(() => siteOrigin({ SITE_URL: 'sungbok.or.kr' })).toThrow(/SITE_URL/);
  });
});

describe('pageMetadata', () => {
  it('제목 · 설명 · 대표 주소 · 공유 미리보기를 한 번에 — 미리보기 그림이 없으면 기본 그림', () => {
    const m = pageMetadata({
      title: '담임목사 | 성복교회',
      description: '담임목사 소개',
      path: '/about/pastor',
    });
    expect(m.title).toBe('담임목사 | 성복교회');
    expect(m.description).toBe('담임목사 소개');
    expect(m.alternates).toEqual({ canonical: '/about/pastor' });
    expect(m.openGraph).toMatchObject({
      type: 'website',
      siteName: SITE_NAME,
      locale: 'ko_KR',
      title: '담임목사 | 성복교회',
      description: '담임목사 소개',
      url: '/about/pastor',
      images: [DEFAULT_OG_IMAGE],
    });
    expect(m.twitter).toMatchObject({
      card: 'summary_large_image',
      title: '담임목사 | 성복교회',
      images: [DEFAULT_OG_IMAGE.url],
    });
  });

  it('설명이 없으면 사이트 설명', () => {
    const m = pageMetadata({ title: '성복교회', path: '/' });
    expect(m.description).toBe(SITE_DESCRIPTION);
    expect(m.openGraph?.description).toBe(SITE_DESCRIPTION);
  });

  it('그림 · 종류를 주면 그것으로', () => {
    const image = { url: 'https://i.ytimg.com/vi/abc/maxresdefault.jpg', width: 1280, height: 720 };
    const m = pageMetadata({ title: 't', path: '/x', image, type: 'video.other' });
    expect(m.openGraph).toMatchObject({ type: 'video.other', images: [image] });
    expect(m.twitter).toMatchObject({ images: [image.url] });
  });

  it('설명은 줄바꿈 · 겹친 공백을 한 칸으로, 160자를 넘으면 자르고 …', () => {
    const long = '가'.repeat(200);
    expect(pageMetadata({ title: 't', path: '/', description: 'a\n\n b' }).description).toBe('a b');
    const d = pageMetadata({ title: 't', path: '/', description: long }).description!;
    expect(d).toHaveLength(160);
    expect(d.endsWith('…')).toBe(true);
  });
});

describe('dateLabel', () => {
  it('YYYY-MM-DD → «2026년 12월 7일»', () => {
    expect(dateLabel('2026-12-07')).toBe('2026년 12월 7일');
  });
  it('모양이 다르면 그대로', () => {
    expect(dateLabel('2026')).toBe('2026');
  });
});

describe('sermonDescription', () => {
  it('날짜 · 설교자 · 본문 · 페이지 이름을 잇는다', () => {
    expect(
      sermonDescription(
        { date: '2026-12-07', preacher: '이요셉 목사', passage: '요한복음 3:16' },
        '주일예배'
      )
    ).toBe('2026년 12월 7일 · 이요셉 목사 · 요한복음 3:16 — 성복교회 주일예배 영상');
  });
  it('날짜가 설교일이 아니라 업로드 날짜면 «업로드» 를 붙인다(화면과 같다)', () => {
    expect(sermonDescription({ date: '2026-12-07', dateFrom: 'upload' }, '성복의 뜰')).toBe(
      '2026년 12월 7일 업로드 — 성복교회 성복의 뜰 영상'
    );
  });
  it('없는 칸은 건너뛴다', () => {
    expect(sermonDescription({ date: '2026-12-07' }, '주일광고')).toBe(
      '2026년 12월 7일 — 성복교회 주일광고 영상'
    );
  });
});

describe('photoOgImage', () => {
  const photo = {
    src: 'https://x.supabase.co/o.jpg',
    width: 4000,
    height: 3000,
    variants: [
      [640, 'https://x.supabase.co/640.jpg'],
      [1280, 'https://x.supabase.co/1280.jpg'],
    ] as const,
  };
  it('1200px 이상인 가장 작은 폭별 파일 — 크기는 비율대로', () => {
    expect(photoOgImage(photo, '앨범')).toEqual({
      url: 'https://x.supabase.co/1280.jpg',
      width: 1280,
      height: 960,
      alt: '앨범',
    });
  });
  it('폭별 파일이 없으면 원본', () => {
    expect(photoOgImage({ ...photo, variants: [] }, '앨범')).toEqual({
      url: 'https://x.supabase.co/o.jpg',
      width: 4000,
      height: 3000,
      alt: '앨범',
    });
  });
  it('사진이 없으면 기본 그림', () => {
    expect(photoOgImage(undefined, '앨범')).toBe(DEFAULT_OG_IMAGE);
  });
});

describe('churchJsonLd', () => {
  it('교회(Church) 구조화 데이터 — 이름 · 주소 · 전화 · 주소지 · 유튜브', () => {
    expect(
      churchJsonLd({
        origin: 'https://sungbok.or.kr',
        address: '서울 성북구 어딘가로 1',
        phone: '02-000-0000',
        email: 'church@example.com',
        logo: '/brand/logo/192?v=1',
        sameAs: ['https://www.youtube.com/channel/UC1'],
      })
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': ['Church', 'Organization'],
      name: '성복교회',
      url: 'https://sungbok.or.kr',
      address: {
        '@type': 'PostalAddress',
        streetAddress: '서울 성북구 어딘가로 1',
        addressCountry: 'KR',
      },
      telephone: '02-000-0000',
      email: 'church@example.com',
      logo: 'https://sungbok.or.kr/brand/logo/192?v=1',
      sameAs: ['https://www.youtube.com/channel/UC1'],
    });
  });
  it('없는 칸(메일 · 로고)은 넣지 않는다', () => {
    const ld = churchJsonLd({
      origin: 'https://sungbok.or.kr',
      address: '주소',
      phone: '02',
      email: null,
      logo: null,
      sameAs: [],
    });
    expect(ld).not.toHaveProperty('email');
    expect(ld).not.toHaveProperty('logo');
    expect(ld).not.toHaveProperty('sameAs');
  });
});
