import { describe, expect, it } from 'vitest';

import {
  BACKFILL_MENUS,
  needsVariants,
  variantPath,
  variantTargets,
} from '../../scripts/lib/backfillVariants.mjs';

const LIST = '01a22e96-c19e-7378-954d-7c325ebce333';
const FILE = '01a22e96-c19e-7378-954d-7c325ebce334';
const NEW = '01a22e96-c19e-7378-954d-7c325ebce399';

describe('needsVariants — 이미 올린 그림 중 폭별 파일을 만들 것', () => {
  const row = {
    path: `bulletin/${LIST}/${FILE}.webp`,
    kind: 'IMAGE',
    width: 2000,
    height: 1414,
    variants: null,
  };
  it('주보 · 앨범의 그림이고 폭별 파일이 없으며 640 보다 넓을 때', () => {
    expect(needsVariants(row)).toBe(true);
    expect(needsVariants({ ...row, path: `album/${LIST}/${FILE}.jpg` })).toBe(true);
  });
  it('이미 있으면 · 그림이 아니면 · 다른 메뉴면 · 640 이하면 건너뛴다(여러 번 돌려도 같다)', () => {
    expect(needsVariants({ ...row, variants: [[640, 'x']] })).toBe(false);
    expect(needsVariants({ ...row, kind: 'PDF' })).toBe(false);
    expect(needsVariants({ ...row, path: `departments/${LIST}/${FILE}.webp` })).toBe(false);
    expect(needsVariants({ ...row, width: 640 })).toBe(false);
    expect(needsVariants({ ...row, width: null })).toBe(false);
  });
  it('대상 메뉴는 주보 · 앨범', () => {
    expect(BACKFILL_MENUS).toEqual(['bulletin', 'album']);
  });
});

describe('variantTargets — 올릴 때와 같은 폭(원본보다 좁은 640 · 960 · 1280 · 1920)', () => {
  it('비율대로, 높이는 반올림', () => {
    expect(variantTargets(2000, 1414)).toEqual([
      { width: 640, height: 452 },
      { width: 960, height: 679 },
      { width: 1280, height: 905 },
      { width: 1920, height: 1357 },
    ]);
    expect(variantTargets(1000, 1414).map(t => t.width)).toEqual([640, 960]);
  });
});

describe('variantPath — 원본과 같은 묶음 폴더, 새 파일 id(.webp) — 관리자 폼의 검사(isAllowedPath)를 지나는 모양', () => {
  it('<메뉴>/<묶음>/<새 id>.webp', () => {
    expect(variantPath(`album/${LIST}/${FILE}.jpg`, NEW)).toBe(`album/${LIST}/${NEW}.webp`);
  });
});
