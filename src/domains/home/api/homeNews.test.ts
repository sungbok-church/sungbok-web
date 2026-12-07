import { describe, expect, it } from 'vitest';

import { toHomeNews, type HomeNewsItem } from './homeNews';

const photo = { src: 'https://x/a.webp', width: 700, height: 998, variants: [] as const };
const album = (slug: string, date: string): HomeNewsItem => ({
  title: `앨범 ${slug}`,
  category: '교회행사',
  date,
  image: { type: 'photo', photo },
  href: `/news/album/${slug}`,
});
const garden = (id: string, date: string): HomeNewsItem => ({
  title: `영상 ${id}`,
  category: '부흥집회',
  date,
  image: { type: 'youtube', src: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` },
  href: `/news/garden/${id}`,
});

describe('toHomeNews', () => {
  it('성복의 뜰 · 교회앨범을 날짜순으로 섞어 첫 글은 헤드라인, 다음 4개는 카드', () => {
    const news = toHomeNews([
      garden('g1', '2026-11-27'),
      garden('g2', '2026-11-20'),
      garden('g3', '2026-10-02'),
      album('5', '2026-12-05'),
      album('4', '2026-08-01'),
      garden('g4', '2026-09-01'),
    ]);
    expect(news?.headline.href).toBe('/news/album/5');
    expect(news?.cards.map(c => c.href)).toEqual([
      '/news/garden/g1',
      '/news/garden/g2',
      '/news/garden/g3',
      '/news/garden/g4',
    ]);
  });

  it('날짜는 화면 표기(YYYY.MM.DD)로', () => {
    const news = toHomeNews([garden('g1', '2026-11-27')]);
    expect(news?.headline.date).toBe('2026.11.27');
  });

  it('같은 날짜면 받은 순서 그대로(앞이 먼저)', () => {
    const news = toHomeNews([album('5', '2026-08-01'), album('4', '2026-08-01')]);
    expect([news?.headline.href, news?.cards[0].href]).toEqual(['/news/album/5', '/news/album/4']);
  });

  it('글이 하나도 없으면 null(구역을 그리지 않는다)', () => {
    expect(toHomeNews([])).toBeNull();
  });
});
