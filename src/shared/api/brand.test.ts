import { describe, expect, it } from 'vitest';

import { BRAND_DEFAULT, brandAssetPath, brandVersionTag, rowToBrand } from './brand';

const BASE = 'https://x.supabase.co';
const file = (path: string, width = 512, height = 512) => ({
  files: [{ path, sort: 1, width, height }],
});
const row = {
  show_name: true,
  favicon_from: 'OWN',
  updated_at: '2026-12-01T08:00:00.000Z',
  logo: null,
  favicon: null,
};

describe('rowToBrand — 로고 · 파비콘 설정 한 줄을 화면이 쓰는 모양으로', () => {
  it('비어 있으면 로고 없음 · 파비콘은 레포 기본(null)', () => {
    expect(rowToBrand(BASE, row)).toEqual({
      logoUrl: null,
      logoSize: null,
      showName: true,
      faviconUrl: null,
      version: '2026-12-01T08:00:00.000Z',
    });
  });

  it('로고 · 따로 올린 파비콘은 Storage 공개 주소', () => {
    const b = rowToBrand(BASE, {
      ...row,
      logo: file('brand/L/a.webp'),
      favicon: file('brand/F/b.png'),
    });
    expect(b.logoUrl).toBe(`${BASE}/storage/v1/object/public/media/brand/L/a.webp`);
    expect(b.faviconUrl).toBe(`${BASE}/storage/v1/object/public/media/brand/F/b.png`);
  });

  it('로고의 가로 · 세로(머리에 크기를 미리 적어 그림이 뜰 때 글자가 밀리지 않게)', () => {
    expect(rowToBrand(BASE, { ...row, logo: file('brand/L/a.webp', 800, 200) }).logoSize).toEqual({
      width: 800,
      height: 200,
    });
  });

  it('«로고와 같게» 면 파비콘 = 로고(로고가 없으면 레포 기본)', () => {
    expect(
      rowToBrand(BASE, {
        ...row,
        favicon_from: 'LOGO',
        logo: file('brand/L/a.webp'),
        favicon: file('brand/F/b.png'),
      }).faviconUrl
    ).toBe(`${BASE}/storage/v1/object/public/media/brand/L/a.webp`);
    expect(rowToBrand(BASE, { ...row, favicon_from: 'LOGO' }).faviconUrl).toBeNull();
  });

  it('기본값(DB 를 못 읽을 때)은 지금 모습', () => {
    expect(BRAND_DEFAULT).toEqual({
      logoUrl: null,
      logoSize: null,
      showName: true,
      faviconUrl: null,
      version: '0',
    });
  });
});

describe('brandAssetPath · brandVersionTag — 파비콘 · 휴대폰 아이콘 · 로고 주소(설정이 바뀌면 주소가 바뀌어 브라우저가 새로 받는다)', () => {
  it('크기와 판(수정 시각의 숫자 전부 — 같은 초에 두 번 저장해도 다르다)을 싣는다', () => {
    expect(brandAssetPath('icon', 32, '2026-12-01T08:00:00.123456+00:00')).toBe(
      '/brand/icon/32?v=20261201080000123456'
    );
    expect(brandAssetPath('logo', 96, '0')).toBe('/brand/logo/96?v=0');
    expect(brandVersionTag('2026-12-01T08:00:00.123456+00:00')).toBe('20261201080000123456');
  });
});
