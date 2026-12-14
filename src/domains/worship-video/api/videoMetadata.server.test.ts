import { beforeEach, describe, expect, it, vi } from 'vitest';

const server = vi.hoisted(() => ({ fetchSermonLibrary: vi.fn() }));
vi.mock('./worshipVideo.server', () => server);

import { DEFAULT_OG_IMAGE } from '@/shared/lib/seo';

import { videoPageMetadata } from './videoMetadata.server';

beforeEach(() => {
  server.fetchSermonLibrary.mockReset();
});

describe('videoPageMetadata — 영상 한 편 페이지의 제목 · 설명 · 대표 주소 · 미리보기', () => {
  beforeEach(() => {
    server.fetchSermonLibrary.mockResolvedValue([
      {
        id: 'abc',
        title: '도장 깨기',
        date: '2026-12-07',
        preacher: '이요셉 목사',
        passage: '요한복음 3:16',
        poster: 'https://i.ytimg.com/vi/abc/maxresdefault.jpg',
      },
    ]);
  });

  it('영상 제목 · 날짜 · 설교자 · 본문, 미리보기 그림은 영상 포스터', async () => {
    const m = await videoPageMetadata('sunday', 'abc', '주일예배');
    expect(m.title).toBe('도장 깨기 | 주일예배 | 성복교회');
    expect(m.description).toBe(
      '2026년 12월 7일 · 이요셉 목사 · 요한복음 3:16 — 성복교회 주일예배 영상'
    );
    expect(m.alternates).toEqual({ canonical: '/worship/sunday/abc' });
    expect(m.openGraph).toMatchObject({
      type: 'video.other',
      images: [{ url: 'https://i.ytimg.com/vi/abc/maxresdefault.jpg', alt: '도장 깨기' }],
    });
  });

  it('목록에 없거나 못 받으면 페이지 이름 · 기본 그림(던지지 않는다)', async () => {
    const m = await videoPageMetadata('garden', 'nope', '성복의 뜰');
    expect(m.title).toBe('성복의 뜰 | 성복교회');
    expect(m.alternates).toEqual({ canonical: '/news/garden/nope' });
    expect(m.openGraph).toMatchObject({ images: [DEFAULT_OG_IMAGE] });
    server.fetchSermonLibrary.mockRejectedValue(new Error('quota'));
    expect((await videoPageMetadata('sunday', 'abc', '주일예배')).title).toBe(
      '주일예배 | 성복교회'
    );
  });
});
