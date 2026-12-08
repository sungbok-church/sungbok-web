import { describe, expect, it } from 'vitest';

import {
  courseHeading,
  eyebrowIsLatin,
  NEWCOMER_GUIDE_DEFAULTS,
  type NewcomerGuideRow,
  rowToNewcomerGuide,
  stepNo,
  weekLabel,
} from './newcomerGuide';

const BASE = 'https://x.supabase.co';
const ROW: NewcomerGuideRow = {
  eyebrow: 'NEW FAMILY',
  heading: '처음 오신 분께',
  lead: '정착 과정을 안내합니다.',
  steps: [
    { title: '등록카드', desc: '등록카드를 씁니다.' },
    { title: '심방', desc: '' },
  ],
  weeks: [{ title: '교회 소개', desc: '소개합니다.' }],
  bg: null,
};
const file = (sort: number, kind = 'IMAGE') => ({
  path: `newcomer-guide/L/${sort}.webp`,
  kind,
  width: 2000,
  height: 1200,
  alt: null,
  sort,
  variants: null as unknown,
});

describe('rowToNewcomerGuide', () => {
  it('글 · 절차 · 과정을 화면 값으로', () => {
    expect(rowToNewcomerGuide(BASE, ROW)).toEqual({
      eyebrow: 'NEW FAMILY',
      heading: '처음 오신 분께',
      lead: '정착 과정을 안내합니다.',
      steps: [
        { title: '등록카드', desc: '등록카드를 씁니다.' },
        { title: '심방', desc: '' },
      ],
      weeks: [{ title: '교회 소개', desc: '소개합니다.' }],
      bg: null,
    });
  });

  it('배경 사진 — 묶음의 첫 그림(그림이 아닌 파일은 뺀다), 없으면 null(화면이 레포의 사진)', () => {
    expect(
      rowToNewcomerGuide(BASE, { ...ROW, bg: { files: [file(2), file(1, 'PDF')] } }).bg?.src
    ).toBe(`${BASE}/storage/v1/object/public/media/newcomer-guide/L/2.webp`);
    expect(rowToNewcomerGuide(BASE, { ...ROW, bg: { files: [] } }).bg).toBeNull();
  });

  it('줄 모양이 틀린 항목은 빼고, 남는 것이 없으면 기본 목록 — 창이 비지 않게', () => {
    const page = rowToNewcomerGuide(BASE, {
      ...ROW,
      steps: [{ title: '등록카드' }, { desc: '제목 없음' }, 'x'],
      weeks: { title: '1주' },
    });
    expect(page.steps).toEqual([{ title: '등록카드', desc: '' }]);
    expect(page.weeks).toEqual(NEWCOMER_GUIDE_DEFAULTS.weeks);
  });

  it('기본값 — DB 를 읽지 못했을 때(지금 코드의 값과 같다)', () => {
    expect(NEWCOMER_GUIDE_DEFAULTS.steps).toHaveLength(6);
    expect(NEWCOMER_GUIDE_DEFAULTS.weeks).toHaveLength(5);
    expect(NEWCOMER_GUIDE_DEFAULTS.heading).toBe('처음 오신 분께');
    expect(NEWCOMER_GUIDE_DEFAULTS.bg).toBeNull();
  });
});

describe('stepNo · weekLabel · courseHeading · eyebrowIsLatin', () => {
  it('단계 번호는 순서로 두 자리', () => {
    expect(stepNo(0)).toBe('01');
    expect(stepNo(11)).toBe('12');
  });

  it('주 이름도 순서로 — 줄을 빼거나 옮겨도 제목의 주 수와 맞는다', () => {
    expect(weekLabel(0)).toBe('1주');
    expect(weekLabel(4)).toBe('5주');
  });

  it('윗줄이 영문 · 숫자 · 기호뿐인가 — 한글이면 화면이 작은 고정폭 글꼴 대신 본문 글꼴로 그린다', () => {
    expect(eyebrowIsLatin('NEW FAMILY')).toBe(true);
    expect(eyebrowIsLatin('WELCOME 2027')).toBe(true);
    expect(eyebrowIsLatin('새가족 안내')).toBe(false);
    expect(eyebrowIsLatin('NEW 가족')).toBe(false);
  });

  it('과정 제목은 주 수를 센다', () => {
    expect(courseHeading(NEWCOMER_GUIDE_DEFAULTS.weeks)).toBe('새가족 5주 과정');
    expect(courseHeading(NEWCOMER_GUIDE_DEFAULTS.weeks.slice(0, 3))).toBe('새가족 3주 과정');
  });
});
