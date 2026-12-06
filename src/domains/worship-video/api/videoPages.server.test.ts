import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
// 예배 분류는 메뉴(관리자에서 더한 분류 포함 — ADR 0034)에서 온다
const nav = vi.hoisted(() => ({
  loadSiteNav: vi.fn(async () => [
    {
      label: '예배',
      slug: 'worship',
      children: [
        { label: '주일예배', slug: 'sunday' },
        { label: '금요', slug: 'friday' },
      ],
    },
  ]),
}));
vi.mock('@/shared/api/siteNavLoad.server', () => nav);

import { isKnownVideoPage, worshipPages } from './videoPages.server';

describe('worshipPages — 켜진 예배 분류(메뉴 순서)', () => {
  it('메뉴의 예배 하위 순서대로', async () => {
    expect(await worshipPages()).toEqual(['sunday', 'friday']);
  });

  it('메뉴에 예배 하위가 없으면 주일예배만(코드의 잠긴 분류)', async () => {
    nav.loadSiteNav.mockResolvedValueOnce([]);
    expect(await worshipPages()).toEqual(['sunday']);
  });
});

describe('isKnownVideoPage — 있는 영상 페이지인지(/api 가 임의 이름으로 캐시를 채우지 않게)', () => {
  it('켜진 예배 분류 · 교회소식 영상 메뉴만 참', async () => {
    expect(await isKnownVideoPage('friday')).toBe(true);
    expect(await isKnownVideoPage('announcements')).toBe(true);
    expect(await isKnownVideoPage('nope')).toBe(false);
    expect(await isKnownVideoPage('Bad_Slug')).toBe(false);
    expect(await isKnownVideoPage(null)).toBe(false);
  });
});
