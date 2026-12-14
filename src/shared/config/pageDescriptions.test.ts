import { describe, expect, it } from 'vitest';

import { siteNav } from './siteNav';
import { menuDescription } from './pageDescriptions';

describe('menuDescription', () => {
  it('정해 둔 문장이 있으면 그것', () => {
    expect(menuDescription('/about/pastor', '담임목사')).toBe('성복교회 담임목사를 소개합니다.');
  });

  it('관리자에서 더한 예배 분류는 «성복교회 {이름} 영상입니다.»', () => {
    expect(menuDescription('/worship/wednesday', '수요예배')).toBe('성복교회 수요예배 영상입니다.');
  });

  it('그 밖의 없는 주소는 메뉴 이름으로 기본 문장', () => {
    expect(menuDescription('/news/extra', '행사')).toBe('성복교회 행사 페이지입니다.');
  });

  it('코드 메뉴의 페이지는 모두 정해 둔 문장이 있다', () => {
    const paths = siteNav.flatMap(s =>
      'children' in s ? s.children.map(c => `/${s.slug}/${c.slug}`) : [`/${s.slug}`]
    );
    // 기본 문장(«…페이지입니다» · 예배 «…영상입니다»)은 메뉴 이름을 넣는다 — 이름이 들어가 있으면 정해 둔 문장이 없는 것
    for (const p of paths) expect(menuDescription(p, '__이름__'), p).not.toContain('__이름__');
  });
});
