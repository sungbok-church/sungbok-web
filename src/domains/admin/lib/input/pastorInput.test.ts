import { describe, expect, it } from 'vitest';

import { pastorRoleSchema, pastorSaveSchema } from './pastorInput';

const LIST = '0190a0b0-0000-7000-8000-000000000001';
const img = (n: number, kind = 'IMAGE') => ({
  path: `pastors/${LIST}/0190a0b0-0000-7000-8000-00000000000${n}.webp`,
  kind,
  width: 800,
  height: 1000,
  bytes: 1,
  originalName: `${n}.webp`,
  alt: null,
});
const valid = {
  name: ' 이요셉 ',
  salutation: '할렐루야!',
  headline: '환영합니다.',
  greeting: '첫 줄\n\n둘째 문단',
  photo: [img(2)],
  sign: [],
  updatedAt: 't1',
};

describe('pastorSaveSchema', () => {
  it('앞뒤 빈칸을 지우고, 인사말의 줄바꿈 · 빈 줄은 그대로', () => {
    expect(pastorSaveSchema.parse(valid)).toMatchObject({
      name: '이요셉',
      greeting: '첫 줄\n\n둘째 문단',
      sign: [],
    });
  });

  it('이름 · 첫 줄 · 큰 글 · 인사말은 꼭', () => {
    const r = pastorSaveSchema.safeParse({
      ...valid,
      name: '',
      salutation: ' ',
      headline: '',
      greeting: '',
    });
    expect(r.error?.issues.map(i => i.path.join('.'))).toEqual([
      'name',
      'salutation',
      'headline',
      'greeting',
    ]);
  });

  it('사진 · 서명은 그림 한 장까지(비우면 기본 그림)', () => {
    expect(pastorSaveSchema.safeParse({ ...valid, photo: [img(2), img(3)] }).success).toBe(false);
    expect(pastorSaveSchema.safeParse({ ...valid, sign: [img(2, 'PDF')] }).success).toBe(false);
  });
});

describe('pastorRoleSchema', () => {
  it('주소의 직분(lead · emeritus) → DB 직분', () => {
    expect(pastorRoleSchema.parse('lead')).toBe('LEAD');
    expect(pastorRoleSchema.parse('emeritus')).toBe('EMERITUS');
    expect(pastorRoleSchema.safeParse('LEAD').success).toBe(false);
  });
});
