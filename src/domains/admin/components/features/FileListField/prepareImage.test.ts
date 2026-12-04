import { describe, expect, it, vi } from 'vitest';

import { ZOOM_IMAGE_LIMITS } from '@/domains/admin/lib/fileUpload';

import { makeVariants, prepareImage } from './prepareImage';

const file = (type: string, name = 'a') => new File(['x'], name, { type });
const blob = (type: string) => new Blob(['y'], { type });

const deps = (size: { width: number; height: number }, produced: string[] = ['image/webp']) => {
  const encode = vi.fn(async (_f: File, _w: number, _h: number, type: string) =>
    blob(produced.includes(type) ? type : 'image/png')
  );
  return { readSize: vi.fn(async () => size), encode };
};

describe('prepareImage', () => {
  it('한도 안의 WebP · JPEG 는 그대로 올린다(다시 만들지 않는다)', async () => {
    const d = deps({ width: 1200, height: 854 });
    const f = file('image/jpeg', '주보.jpg');
    const out = await prepareImage(f, d);
    expect(out).toEqual({ blob: f, type: 'image/jpeg', width: 1200, height: 854, resized: false });
    expect(d.encode).not.toHaveBeenCalled();
  });

  it('크면 긴 변 2000 으로 줄여 WebP 로 만든다', async () => {
    const d = deps({ width: 4032, height: 3024 });
    const out = await prepareImage(file('image/jpeg'), d);
    expect(d.encode).toHaveBeenCalledWith(expect.any(File), 2000, 1500, 'image/webp', 0.85);
    expect(out).toMatchObject({ type: 'image/webp', width: 2000, height: 1500, resized: true });
  });

  it('확대해서 보는 그림(주보 · 앨범 · 시트지 쪽)은 긴 변 3000 · 화질 90% 까지 — 그 안이면 그대로', async () => {
    const big = deps({ width: 4032, height: 3024 });
    await prepareImage(file('image/jpeg'), big, ZOOM_IMAGE_LIMITS);
    expect(big.encode).toHaveBeenCalledWith(expect.any(File), 3000, 2250, 'image/webp', 0.9);
    // 예전 홈페이지 주보 원본(1969×1457 jpg) — 줄이지도 다시 만들지도 않는다
    const scan = deps({ width: 1969, height: 1457 });
    const f = file('image/jpeg');
    const out = await prepareImage(f, scan, ZOOM_IMAGE_LIMITS);
    expect(out).toMatchObject({ blob: f, width: 1969, resized: false });
    expect(scan.encode).not.toHaveBeenCalled();
  });

  it('브라우저가 WebP 를 만들지 못하면(일부 Safari) JPEG 로', async () => {
    const d = deps({ width: 2400, height: 2400 }, ['image/jpeg']);
    const out = await prepareImage(file('image/jpeg'), d);
    expect(d.encode).toHaveBeenLastCalledWith(expect.any(File), 2000, 2000, 'image/jpeg', 0.85);
    expect(out).toMatchObject({ type: 'image/jpeg', resized: true });
  });

  it('PNG 는 WebP 를 못 만들면 PNG 로 — JPEG 로 바꾸면 투명한 곳이 검게 된다(로고, 2026-12-01 리뷰)', async () => {
    const d = deps({ width: 100, height: 100 }, ['image/jpeg', 'image/png']);
    const out = await prepareImage(file('image/png'), d);
    expect(d.encode).toHaveBeenLastCalledWith(expect.any(File), 100, 100, 'image/png', 0.85);
    expect(out).toMatchObject({ type: 'image/png', resized: false });
  });

  it('(옛 시험) PNG 가 아니고 WebP 를 못 만들면 JPEG', async () => {
    const d = deps({ width: 100, height: 100 }, ['image/jpeg']);
    const out = await prepareImage(file('image/gif'), d);
    expect(d.encode).toHaveBeenLastCalledWith(expect.any(File), 100, 100, 'image/jpeg', 0.85);
    expect(out).toMatchObject({ type: 'image/jpeg', resized: false });
  });

  it('그림을 읽지 못하면 던진다(부르는 쪽이 «올릴 수 없는 파일» 로 알린다)', async () => {
    const d = { readSize: vi.fn(async () => Promise.reject(new Error('x'))), encode: vi.fn() };
    await expect(prepareImage(file('image/webp'), d)).rejects.toThrow();
  });
});

describe('makeVariants — 폭별 파일', () => {
  it('원본보다 좁은 폭마다 같은 형식으로 만든다', async () => {
    const d = deps({ width: 0, height: 0 });
    const out = await makeVariants(
      file('image/jpeg'),
      { width: 1500, height: 1000, type: 'image/webp' },
      d
    );
    expect(out.map(v => [v.width, v.height])).toEqual([
      [640, 427],
      [960, 640],
      [1280, 853],
    ]);
    expect(d.encode).toHaveBeenCalledWith(
      expect.any(File),
      640,
      427,
      'image/webp',
      expect.any(Number)
    );
    expect(out.every(v => v.blob.type === 'image/webp')).toBe(true);
  });
  it('그 형식을 못 만들면(Safari 의 WebP) JPEG 로 다시 만든다', async () => {
    const d = deps({ width: 0, height: 0 }, ['image/jpeg']);
    const out = await makeVariants(
      file('image/webp'),
      { width: 700, height: 500, type: 'image/webp' },
      d
    );
    expect(out).toEqual([{ width: 640, height: 457, type: 'image/jpeg', blob: expect.any(Blob) }]);
  });
});
