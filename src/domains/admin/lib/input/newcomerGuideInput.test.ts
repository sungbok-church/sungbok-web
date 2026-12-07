import { describe, expect, it } from 'vitest';

import { MAX_GUIDE_ROWS, newcomerGuideSaveSchema } from './newcomerGuideInput';

const LIST = '0190a0b0-0000-7000-8000-000000000001';
const photo = (n: number, kind = 'IMAGE') => ({
  path: `newcomer-guide/${LIST}/0190a0b0-0000-7000-8000-00000000000${n}.webp`,
  kind,
  width: 2000,
  height: 1200,
  bytes: 1,
  originalName: `${n}.webp`,
  alt: null,
});
const valid = {
  bg: [photo(2)],
  eyebrow: ' NEW FAMILY ',
  heading: ' 처음 오신 분께 ',
  lead: '정착 과정을 안내합니다.',
  steps: [
    { key: 'a', title: ' 등록카드 ', desc: ' 등록카드를 씁니다. ' },
    { key: 'b', title: '심방', desc: '' },
  ],
  weeks: [{ key: 'c', title: '교회 소개', desc: '소개합니다.' }],
  updatedAt: 't1',
};

describe('newcomerGuideSaveSchema', () => {
  it('앞뒤 빈칸을 지우고, 화면에서만 쓰는 줄 key 는 버린다', () => {
    expect(newcomerGuideSaveSchema.parse(valid)).toMatchObject({
      eyebrow: 'NEW FAMILY',
      heading: '처음 오신 분께',
      steps: [
        { title: '등록카드', desc: '등록카드를 씁니다.' },
        { title: '심방', desc: '' },
      ],
      weeks: [{ title: '교회 소개', desc: '소개합니다.' }],
    });
    expect(newcomerGuideSaveSchema.parse(valid).steps[0]).not.toHaveProperty('key');
  });

  it('제목 · 소개 글은 꼭', () => {
    const r = newcomerGuideSaveSchema.safeParse({ ...valid, heading: ' ', lead: '' });
    expect(r.error?.issues.map(i => [i.path.join('.'), i.message])).toEqual([
      ['heading', '제목을 넣어 주세요.'],
      ['lead', '소개 글을 넣어 주세요.'],
    ]);
  });

  it('등록 절차 · 새가족 과정은 한 줄 이상, 줄마다 이름은 꼭', () => {
    const empty = newcomerGuideSaveSchema.safeParse({ ...valid, steps: [], weeks: [] });
    expect(empty.error?.issues.map(i => [i.path.join('.'), i.message])).toEqual([
      ['steps', '등록 절차를 한 단계 이상 넣어 주세요.'],
      ['weeks', '새가족 과정을 한 주 이상 넣어 주세요.'],
    ]);
    const blank = newcomerGuideSaveSchema.safeParse({
      ...valid,
      steps: [{ key: 'a', title: ' ', desc: '' }],
      weeks: [{ key: 'c', title: '', desc: '' }],
    });
    expect(blank.error?.issues.map(i => [i.path.join('.'), i.message])).toEqual([
      ['steps.0.title', '단계 이름을 넣어 주세요.'],
      ['weeks.0.title', '제목을 넣어 주세요.'],
    ]);
  });

  it(`줄은 ${MAX_GUIDE_ROWS}개까지(DB 와 같다)`, () => {
    const many = Array.from({ length: MAX_GUIDE_ROWS + 1 }, (_, i) => ({
      key: String(i),
      title: '단계',
      desc: '',
    }));
    expect(newcomerGuideSaveSchema.safeParse({ ...valid, steps: many }).success).toBe(false);
  });

  it('배경 사진은 그림 한 장까지, 비우면 레포의 사진', () => {
    expect(newcomerGuideSaveSchema.parse({ ...valid, bg: [] }).bg).toEqual([]);
    expect(newcomerGuideSaveSchema.safeParse({ ...valid, bg: [photo(2), photo(3)] }).success).toBe(
      false
    );
    expect(newcomerGuideSaveSchema.safeParse({ ...valid, bg: [photo(2, 'PDF')] }).success).toBe(
      false
    );
  });
});
