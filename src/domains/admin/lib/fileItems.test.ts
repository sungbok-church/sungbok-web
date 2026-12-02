import { describe, expect, it } from 'vitest';

import { toFileItems } from './fileItems';

const row = {
  path: 'b/1.webp',
  kind: 'IMAGE' as const,
  width: 800,
  height: 1100,
  bytes: 1,
  original_name: '1.jpg',
  alt: null,
};

describe('toFileItems', () => {
  it('묶음의 파일 줄(순서 무관) → 폼의 파일 목록(순서대로, 칸 이름은 화면 모양)', () => {
    expect(
      toFileItems([
        { ...row, path: 'b/2.webp', sort: 1 },
        { ...row, sort: 0 },
      ]).map(f => f.path)
    ).toEqual(['b/1.webp', 'b/2.webp']);
    expect(toFileItems([{ ...row, sort: 0 }])[0]).toEqual({
      path: 'b/1.webp',
      kind: 'IMAGE',
      width: 800,
      height: 1100,
      bytes: 1,
      originalName: '1.jpg',
      alt: null,
    });
  });

  it('폭별 파일은 있을 때만 싣는다(부서 · 히어로 사진)', () => {
    const [f] = toFileItems([{ ...row, sort: 0, variants: [[640, 'b/1.w640.webp']] }]);
    expect(f.variants).toEqual([[640, 'b/1.w640.webp']]);
    expect(toFileItems([{ ...row, sort: 0, variants: [] }])[0]).not.toHaveProperty('variants');
  });
});
