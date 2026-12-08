import { describe, expect, it } from 'vitest';

import { NEWCOMER_GUIDE_DEFAULTS } from './newcomerGuide';
import { newcomerGuideFrom } from './newcomerGuideLoad.server';

const BASE = 'https://x.supabase.co';
const ROW = {
  eyebrow: '윗줄',
  heading: '어서 오세요',
  lead: '소개',
  steps: [{ title: '등록', desc: '' }],
  weeks: [{ title: '소개', desc: '' }],
  bg: null,
};

describe('newcomerGuideFrom', () => {
  it('읽은 줄을 화면 값으로', () => {
    expect(newcomerGuideFrom({ data: ROW, error: null }, BASE).heading).toBe('어서 오세요');
  });

  it('줄이 없으면(옮기기 전) 기본값 — 홈이 비지 않는다', () => {
    expect(newcomerGuideFrom({ data: null, error: null }, BASE)).toEqual(NEWCOMER_GUIDE_DEFAULTS);
  });

  it('읽기 오류는 던진다 — 서버 캐시가 실패를 담고 운영에서는 직전 홈을 유지한다', () => {
    expect(() => newcomerGuideFrom({ data: null, error: { message: 'boom' } }, BASE)).toThrow(
      'boom'
    );
  });
});
