import { describe, expect, it } from 'vitest';

import { HOME_PAGE_DEFAULTS } from './homePage';
import { homePageFrom } from './homePageLoad.server';

const BASE = 'https://x.supabase.co';
const ROW = {
  motto_eyebrow: '2027년 표어',
  motto_text: '한 줄',
  motto_accent: null,
  motto_verse: null,
  youth_video_id: 'abcDEF12345',
  youth_eyebrow: '윗줄',
  youth_title: '제목',
  youth_channel_label: null,
  youth_channel_href: null,
  youth_when: null,
  strip: null,
};

describe('homePageFrom', () => {
  it('읽은 줄을 화면 값으로', () => {
    expect(homePageFrom({ data: ROW, error: null }, BASE).motto.eyebrow).toBe('2027년 표어');
  });

  it('줄이 없으면(옮기기 전) 기본값 — 홈이 비지 않는다', () => {
    expect(homePageFrom({ data: null, error: null }, BASE)).toEqual(HOME_PAGE_DEFAULTS);
  });

  it('읽기 오류는 던진다 — 서버 캐시가 실패를 담고 운영에서는 직전 홈을 유지한다', () => {
    expect(() => homePageFrom({ data: null, error: { message: 'boom' } }, BASE)).toThrow('boom');
  });
});
