import { describe, expect, it } from 'vitest';

import {
  mergeSiteNav,
  menuLabel,
  sectionLanding,
  type SiteMenuOverride,
  videoMenuShown,
} from './siteMenu';
import type { NavSection } from './siteNav';

const NAV: readonly NavSection[] = [
  {
    label: '교회소개',
    slug: 'about',
    children: [
      { label: '원로목사', slug: 'pastor-emeritus' },
      { label: '담임목사', slug: 'pastor' },
      { label: '연혁', slug: 'history' },
    ],
  },
  { label: '예배', slug: 'worship', children: [{ label: '주일예배', slug: 'sunday' }] },
  { label: '찾아오시는 길', slug: 'location' },
];

const row = (path: string, o: Partial<SiteMenuOverride> = {}): SiteMenuOverride => ({
  path,
  label: null,
  sort: 0,
  active: true,
  ...o,
});

describe('mergeSiteNav', () => {
  it('DB 값이 없으면 코드 그대로', () => {
    expect(mergeSiteNav(NAV, [])).toEqual(NAV);
  });

  it('이름을 덮어쓰고, 비어 있으면 코드 이름', () => {
    const nav = mergeSiteNav(NAV, [
      row('/about', { label: '우리 교회', sort: 10 }),
      row('/about/history', { label: '교회 연혁', sort: 30 }),
      row('/worship', { label: null, sort: 20 }),
    ]);
    expect(nav[0].label).toBe('우리 교회');
    expect(nav[0].children?.[2].label).toBe('교회 연혁');
    expect(nav[1].label).toBe('예배');
  });

  it('DB 순서대로 — 같은 순서면 코드 순서, DB 에 없는 항목은 코드 자리', () => {
    const nav = mergeSiteNav(NAV, [
      row('/about', { sort: 30 }),
      row('/worship', { sort: 10 }),
      row('/location', { sort: 20 }),
      row('/about/pastor-emeritus', { sort: 20 }),
      row('/about/pastor', { sort: 10 }),
    ]);
    expect(nav.map(s => s.slug)).toEqual(['worship', 'location', 'about']);
    // 연혁은 DB 에 없다 → 코드 자리(세 번째 = 30)
    expect(nav[2].children?.map(c => c.slug)).toEqual(['pastor', 'pastor-emeritus', 'history']);
  });

  it('화면에서 더한 분류(added)는 코드에 없어도 그 메뉴 밑에 넣는다 — 이름 · 순서 · 사용 여부도 같은 규칙', () => {
    const nav = mergeSiteNav(NAV, [
      row('/worship/sunday', { sort: 10 }),
      row('/worship/friday', { added: true, defaultLabel: '금요 생수의 강', sort: 20 }),
      row('/worship/dawn', { added: true, defaultLabel: '새벽예배', label: '새벽 기도', sort: 5 }),
      row('/worship/off', { added: true, defaultLabel: '꺼진 분류', sort: 30, active: false }),
    ]);
    expect(nav[1].children).toEqual([
      { label: '새벽 기도', slug: 'dawn' },
      { label: '주일예배', slug: 'sunday' },
      { label: '금요 생수의 강', slug: 'friday' },
    ]);
  });

  it('더한 분류라도 상위 메뉴가 코드에 없거나 주소가 한 단계가 아니면 넣지 않는다', () => {
    const nav = mergeSiteNav(NAV, [
      row('/unknown/x', { added: true, defaultLabel: '없는 상위' }),
      row('/worship/a/b', { added: true, defaultLabel: '두 단계' }),
    ]);
    expect(nav).toEqual(NAV);
  });

  it('코드에 하위가 없는 메뉴(찾아오시는 길)에도 더한 분류가 있으면 하위로 넣는다', () => {
    const nav = mergeSiteNav(NAV, [row('/location/x', { added: true, defaultLabel: '주차' })]);
    expect(nav[2].children).toEqual([{ label: '주차', slug: 'x' }]);
  });

  it('끈 메뉴는 빠지고, 하위가 모두 꺼진 상위도 빠진다', () => {
    const nav = mergeSiteNav(NAV, [
      row('/about/history', { active: false, sort: 30 }),
      row('/worship/sunday', { active: false, sort: 10 }),
      row('/location', { active: false, sort: 30 }),
    ]);
    expect(nav.map(s => s.slug)).toEqual(['about']);
    expect(nav[0].children?.map(c => c.slug)).toEqual(['pastor-emeritus', 'pastor']);
  });

  it('상위를 끄면 하위가 켜져 있어도 빠진다', () => {
    const nav = mergeSiteNav(NAV, [row('/about', { active: false, sort: 10 })]);
    expect(nav.map(s => s.slug)).toEqual(['worship', 'location']);
  });

  it('코드에 없는 DB 줄은 무시한다(페이지가 있는지는 코드가 정한다)', () => {
    expect(mergeSiteNav(NAV, [row('/about/gone', { label: '없는 페이지', sort: 1 })])).toEqual(NAV);
  });
});

describe('menuLabel — 켜져 있는 메뉴의 이름(꺼졌거나 없으면 undefined)', () => {
  const nav = mergeSiteNav(NAV, [
    row('/about/history', { label: '교회 연혁', sort: 30 }),
    row('/about/pastor', { active: false, sort: 20 }),
  ]);
  it('하위 · 하위 없는 상위', () => {
    expect(menuLabel(nav, '/about/history')).toBe('교회 연혁');
    expect(menuLabel(nav, '/location')).toBe('찾아오시는 길');
  });
  it('끈 메뉴 · 없는 주소', () => {
    expect(menuLabel(nav, '/about/pastor')).toBeUndefined();
    expect(menuLabel(nav, '/about/nope')).toBeUndefined();
  });
});

describe('sectionLanding — 상위 주소가 넘어갈 곳(켜진 첫 하위)', () => {
  it('켜진 첫 하위', () => {
    const nav = mergeSiteNav(NAV, [row('/about/pastor-emeritus', { active: false, sort: 10 })]);
    expect(sectionLanding(nav, 'about')).toBe('/about/pastor');
  });
  it('상위가 꺼졌거나 하위가 없으면 undefined', () => {
    const nav = mergeSiteNav(NAV, [row('/worship', { active: false, sort: 20 })]);
    expect(sectionLanding(nav, 'worship')).toBeUndefined();
    expect(sectionLanding(nav, 'location')).toBeUndefined();
  });
});

describe('videoMenuShown — 영상 분류가 홈페이지 메뉴에 보이는가(ADR 0034)', () => {
  const video = (playlists: number[], is_locked = false) => ({
    kind: 'VIDEO',
    is_locked,
    video_categories: playlists.map(n => ({
      video_playlists: Array.from({ length: n }, (_, i) => ({ playlist_id: `PL${i}` })),
    })),
  });

  it('재생목록을 하나라도 넣었으면 보인다', () => {
    expect(videoMenuShown(video([0, 1]))).toBe(true);
  });

  it('카테고리가 없거나 모두 비었으면 숨긴다(빈 페이지가 보이지 않게)', () => {
    expect(videoMenuShown(video([]))).toBe(false);
    expect(videoMenuShown(video([0, 0]))).toBe(false);
  });

  it('잠긴 분류(홈 · 자료실이 가리키는 주일예배)는 비어도 보인다 — 숨기면 그 주소가 없는 페이지가 된다', () => {
    expect(videoMenuShown(video([], true))).toBe(true);
  });

  it('영상 분류가 아니면 늘 보인다', () => {
    expect(videoMenuShown({ kind: 'BUILTIN', is_locked: false, video_categories: [] })).toBe(true);
  });
});
