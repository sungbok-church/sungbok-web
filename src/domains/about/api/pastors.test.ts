import { describe, expect, it } from 'vitest';

import { greetingParagraphs, PASTOR_DEFAULTS, type PastorRow, rowToPastor } from './pastors';

const BASE = 'https://x.supabase.co';
const img = (path: string) => ({
  path,
  kind: 'IMAGE',
  width: 800,
  height: 1000,
  sort: 1,
  variants: null,
});
const ROW: PastorRow = {
  role: 'LEAD',
  name: '이요셉',
  salutation: '할렐루야!',
  headline: '환영합니다.',
  greeting: '첫 줄\n둘째 줄\n\n\n새 문단 ',
  photo: null,
  sign: null,
};

describe('greetingParagraphs', () => {
  it('빈 줄이 문단, 줄바꿈이 줄(앞뒤 빈칸 · 빈 줄 없이)', () => {
    expect(greetingParagraphs('첫 줄\n둘째 줄\n\n\n새 문단 ')).toEqual([
      ['첫 줄', '둘째 줄'],
      ['새 문단'],
    ]);
  });
});

describe('rowToPastor', () => {
  it('글 · 직분 이름을 화면 값으로, 올린 그림이 없으면 레포의 사진 · 서명', () => {
    const p = rowToPastor(BASE, ROW);
    expect(p).toMatchObject({
      role: 'LEAD',
      roleLabel: '담임목사',
      church: '성복교회',
      name: '이요셉',
      salutation: '할렐루야!',
      headline: '환영합니다.',
      paragraphs: [['첫 줄', '둘째 줄'], ['새 문단']],
    });
    expect(p.photo).toBe(PASTOR_DEFAULTS.LEAD.photo);
    expect(p.sign).toBe(PASTOR_DEFAULTS.LEAD.sign);
  });

  it('올린 사진 · 서명이 있으면 그것(첫 그림)', () => {
    const p = rowToPastor(BASE, {
      ...ROW,
      photo: { files: [img('pastors/L/p.webp')] },
      sign: { files: [img('pastors/S/s.webp')] },
    });
    expect(p.photo).toMatchObject({
      src: `${BASE}/storage/v1/object/public/media/pastors/L/p.webp`,
    });
    expect(p.sign).toMatchObject({
      src: `${BASE}/storage/v1/object/public/media/pastors/S/s.webp`,
    });
  });

  it('기본값 — DB 를 읽지 못했을 때(코드에 있던 값과 같다)', () => {
    expect(PASTOR_DEFAULTS.LEAD.name).toBe('이요셉');
    expect(PASTOR_DEFAULTS.EMERITUS.roleLabel).toBe('원로목사');
    expect(PASTOR_DEFAULTS.LEAD.paragraphs).toHaveLength(3);
  });
});
