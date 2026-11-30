import { describe, expect, it } from 'vitest';

import { slugFromLabel, uniqueSlug } from './slugFromLabel';

describe('slugFromLabel — 분류 이름으로 공개 주소 값을 저절로 만든다(사람이 영문을 짓지 않게, 2026-11-30 사용자)', () => {
  it('한글은 국어의 로마자 표기(기본 글자 대응)로, 띄어쓰기는 - 로', () => {
    expect(slugFromLabel('교회행사')).toBe('gyohoehaengsa');
    expect(slugFromLabel('다음세대')).toBe('daeumsedae');
    expect(slugFromLabel('부흥집회')).toBe('buheungjiphoe');
    expect(slugFromLabel('사도행전 강해')).toBe('sadohaengjeon-ganghae');
  });

  it('받침 ㄹ 뒤의 ㄹ 은 l', () => {
    expect(slugFromLabel('설립')).toBe('seollip');
  });

  it('영문 · 숫자는 소문자로 살리고, 그 밖의 글자는 - 로 접는다', () => {
    expect(slugFromLabel('2026 Summer!')).toBe('2026-summer');
    expect(slugFromLabel('죽음, 그리고 천국과 지옥')).toBe('jugeum-geurigo-cheongukgwa-jiok');
    expect(slugFromLabel('가정 · 명절')).toBe('gajeong-myeongjeol');
  });

  it('주소 규칙(소문자 · 숫자로 시작, 50자 이하)에 맞춘다 — 비면 빈 글자', () => {
    expect(slugFromLabel('  -- ')).toBe('');
    expect(slugFromLabel('ㅋㅋ')).toBe('');
    expect(slugFromLabel('가'.repeat(60)).length).toBeLessThanOrEqual(50);
    expect(slugFromLabel('가'.repeat(60))).toMatch(/^[a-z0-9][a-z0-9-]*$/);
  });
});

describe('uniqueSlug — 같은 묶음에 이미 있으면 -2, -3 …', () => {
  it('겹치지 않으면 그대로', () => {
    expect(uniqueSlug('gyohoehaengsa', ['next-generation'])).toBe('gyohoehaengsa');
  });

  it('겹치면 비어 있는 가장 작은 번호', () => {
    expect(uniqueSlug('feast', ['feast', 'feast-2'])).toBe('feast-3');
  });

  it('바탕이 비면 c 로 시작한다(주소 값은 비울 수 없다)', () => {
    expect(uniqueSlug('', [])).toBe('c');
    expect(uniqueSlug('', ['c'])).toBe('c-2');
  });

  it('번호를 붙여도 50자를 넘지 않는다', () => {
    const long = 'a'.repeat(50);
    expect(uniqueSlug(long, [long]).length).toBeLessThanOrEqual(50);
    expect(uniqueSlug(long, [long]).endsWith('-2')).toBe(true);
  });
});
