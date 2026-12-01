import { describe, expect, it } from 'vitest';

import { brandSaveSchema } from './brandInput';

const LIST = '0190a0b0-0000-7000-8000-000000000001';
const img = (n: number) => ({
  path: `brand/${LIST}/0190a0b0-0000-7000-8000-00000000000${n}.webp`,
  kind: 'IMAGE',
  width: 512,
  height: 512,
  bytes: 1,
  originalName: `${n}.webp`,
  alt: null,
});
const base = {
  logo: [img(2)],
  faviconFrom: 'OWN',
  favicon: [img(3)],
  updatedAt: 't1',
};

describe('brandSaveSchema — 로고 · 파비콘 저장의 입력', () => {
  it('로고 · 파비콘은 그림 한 장까지(없어도 된다 — 지금 모습)', () => {
    expect(brandSaveSchema.safeParse(base).success).toBe(true);
    expect(brandSaveSchema.safeParse({ ...base, logo: [], favicon: [] }).success).toBe(true);
    expect(brandSaveSchema.safeParse({ ...base, logo: [img(2), img(3)] }).success).toBe(false);
    expect(brandSaveSchema.safeParse({ ...base, logo: [{ ...img(2), kind: 'PDF' }] }).success).toBe(
      false
    );
  });

  it('«로고 옆 교회 이름» 은 받지 않는다(없앤 설정 — 로고를 올리면 로고가 이름을 대신한다)', () => {
    const r = brandSaveSchema.safeParse({ ...base, showName: false });
    expect(r.success && 'showName' in r.data).toBe(false);
  });

  it('«로고와 같게» 면 따로 올린 파비콘은 저장하지 않는다', () => {
    const r = brandSaveSchema.safeParse({ ...base, faviconFrom: 'LOGO' });
    expect(r.success && r.data.favicon).toEqual([]);
  });

  it('다른 메뉴 폴더의 파일은 받지 않는다', () => {
    expect(
      brandSaveSchema.safeParse({
        ...base,
        logo: [{ ...img(2), path: img(2).path.replace('brand/', 'home-hero/') }],
      }).success
    ).toBe(false);
  });
});
