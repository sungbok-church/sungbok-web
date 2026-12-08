import { describe, expect, it } from 'vitest';

import { objectJosa, subjectJosa } from './josa';

describe('objectJosa — 을 · 를', () => {
  it('받침이 있으면 «을», 없으면 «를»', () => {
    expect(objectJosa('과정')).toBe('을');
    expect(objectJosa('단계')).toBe('를');
    expect(objectJosa('목사')).toBe('를');
    expect(objectJosa('전도사')).toBe('를');
  });

  it('한글이 아니면 «를»(을/를 대신 보통 쓰는 쪽)', () => {
    expect(objectJosa('LP')).toBe('를');
    expect(objectJosa('')).toBe('를');
  });
});

describe('subjectJosa — 이 · 가', () => {
  it('받침이 있으면 «이», 없으면 «가»', () => {
    expect(subjectJosa('직분')).toBe('이');
    expect(subjectJosa('묶음')).toBe('이');
    expect(subjectJosa('분류')).toBe('가');
  });
});
