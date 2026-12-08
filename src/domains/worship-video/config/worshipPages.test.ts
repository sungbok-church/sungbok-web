import { describe, expect, it } from 'vitest';

import { videoPageProfile } from './videoPageProfile';
import { isVideoPage, isWorshipPage, sermonPath } from './worshipPages';

// 예배의 분류(영상 페이지)는 관리자에서 더한다(ADR 0034) — 페이지 이름 = 분류의 영문 주소. 코드는 모양만 본다(있는지는 DB).
describe('worshipPages', () => {
  it('isWorshipPage — 영문 주소 모양이고 교회소식 영상 메뉴가 아니면 예배 분류(주소 값 검사용)', () => {
    expect(isWorshipPage('sunday')).toBe(true);
    expect(isWorshipPage('dawn-2')).toBe(true);
    expect(isWorshipPage('announcements')).toBe(false);
    expect(isWorshipPage('garden')).toBe(false);
    expect(isWorshipPage('Bad_Slug')).toBe(false);
    expect(isWorshipPage('a'.repeat(31))).toBe(false);
    expect(isWorshipPage(null)).toBe(false);
    expect(isWorshipPage(undefined)).toBe(false);
  });

  it('isVideoPage — 예배 분류 모양 + 교회소식 영상 메뉴(주일광고 · 성복의 뜰)', () => {
    expect(isVideoPage('announcements')).toBe(true);
    expect(isVideoPage('garden')).toBe(true);
    expect(isVideoPage('sunday')).toBe(true);
    expect(isVideoPage('../x')).toBe(false);
    expect(isVideoPage(42)).toBe(false);
  });

  it('sermonPath — 예배 분류는 /worship/분류, 한 편은 그 아래 영상 id', () => {
    expect(sermonPath('sunday')).toBe('/worship/sunday');
    expect(sermonPath('friday', 'K8Zr0-Jjj1g')).toBe('/worship/friday/K8Zr0-Jjj1g');
    // 주소에 못 쓰는 글자는 인코딩한다(유튜브 id 에는 없지만 값이 밖에서 올 수 있다)
    expect(sermonPath('sunday', 'a/b?c')).toBe('/worship/sunday/a%2Fb%3Fc');
  });

  it('sermonPath — 교회소식 영상은 /news 아래', () => {
    expect(sermonPath('announcements')).toBe('/news/announcements');
    expect(sermonPath('garden', '0pqWUN2ekzg')).toBe('/news/garden/0pqWUN2ekzg');
  });

  it('videoPageProfile — 교회소식 영상 메뉴는 그 문구, 예배 분류는 모두 «설교» 문구', () => {
    expect(videoPageProfile('announcements').item).toBe('주일광고');
    expect(videoPageProfile('garden').item).toBe('영상');
    expect(videoPageProfile('sunday').item).toBe('설교');
    expect(videoPageProfile('dawn')).toBe(videoPageProfile('sunday'));
  });
});
