import type { MetadataRoute } from 'next';

import { newsRepository } from '@/domains/news/api/newsRepository';
import { resourceRepository } from '@/domains/resources/api/resourceRepository';
import { resourcePath } from '@/domains/resources/config/resourceSections';
import type { ResourceSection } from '@/domains/resources/api/resource.types';
import { sermonPath } from '@/domains/worship-video/config/worshipPages';
import { fetchSermonLibrary } from '@/domains/worship-video/api/worshipVideo.server';
import { loadSiteNav } from '@/shared/api/siteNavLoad.server';
import { isRuntimeRegeneration } from '@/shared/lib/isRuntimeRegeneration';
import { siteOrigin } from '@/shared/lib/seo';
import { sitemapEntries, type SitemapPage } from '@/shared/lib/sitemapEntries';

// sitemap.xml — 홈 · 켜진 메뉴 · 글 페이지(예배 · 소식 영상, 주보, 교회앨범, 설교 시트지). 공개 화면과 같은 서버 캐시를 읽는다.
// 날짜(lastModified)는 예배 영상만(설교일 · 업로드일 — 올린 뒤의 날짜가 아니다). 소식 영상의 날짜는 관리자가 적는 «행사 날짜»,
// 주보 · 시트지는 «쓰는 주일» 이라 올린 날보다 뒤일 수 있어 넣지 않는다(틀린 날짜가 잦으면 구글이 이 칸을 믿지 않는다).
// 꺼진 메뉴 아래 글은 sitemapEntries 가 뺀다.

const SECTIONS: readonly ResourceSection[] = ['sunday', 'series', 'seasonal'];

// 운영 중 다시 만들다 실패하면 던진다 — Next 가 직전 sitemap 을 계속 준다(loadForPage 와 같은 규칙, ADR 0024).
// 빌드 · 개발 서버에서는 그 묶음만 빼고 만든다(배포를 막지 않게).
const safe = async (load: () => Promise<SitemapPage[]>): Promise<SitemapPage[]> => {
  try {
    return await load();
  } catch (e) {
    if (isRuntimeRegeneration()) throw e;
    return [];
  }
};

const videoPages = (page: string, withDate: boolean) =>
  safe(async () =>
    (await fetchSermonLibrary(page)).map(v => ({
      path: sermonPath(page, v.id),
      ...(withDate ? { lastModified: v.date } : {}),
    }))
  );

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const nav = await loadSiteNav();
  const worship = nav.find(s => s.slug === 'worship')?.children ?? [];
  const groups = await Promise.all([
    ...worship.map(c => videoPages(c.slug, true)),
    videoPages('announcements', false),
    videoPages('garden', false),
    safe(async () =>
      (await newsRepository.issues()).map(i => ({ path: `/news/bulletin/${i.id}` }))
    ),
    safe(async () => (await newsRepository.albums()).map(a => ({ path: `/news/album/${a.id}` }))),
    ...SECTIONS.map(section =>
      safe(async () =>
        (await resourceRepository.list(section)).map(r => ({ path: resourcePath(section, r.id) }))
      )
    ),
  ]);
  return sitemapEntries(siteOrigin(), nav, groups.flat());
}
