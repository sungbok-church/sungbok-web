import { describe, expect, it } from 'vitest';

import { homePageSaveSchema } from './homePageInput';

const LIST = '0190a0b0-0000-7000-8000-000000000001';
const photo = (n: number) => ({
  path: `home/${LIST}/0190a0b0-0000-7000-8000-00000000000${n}.webp`,
  kind: 'IMAGE',
  width: 1600,
  height: 1000,
  bytes: 1,
  originalName: `${n}.webp`,
  alt: null,
});
const valid = {
  mottoEyebrow: ' 2026년 표어 ',
  mottoText: '새 사람을 입고\n묵은 땅을 기경하라',
  mottoAccent: '묵은 땅',
  mottoVerse: '에베소서 4:22–24',
  strip: [photo(2), photo(3)],
  updatedAt: 't1',
};

describe('homePageSaveSchema — 표어', () => {
  it('윗줄 · 표어는 꼭, 앞뒤 빈칸은 지운다', () => {
    expect(homePageSaveSchema.parse(valid)).toMatchObject({
      mottoEyebrow: '2026년 표어',
      mottoText: '새 사람을 입고\n묵은 땅을 기경하라',
    });
    const r = homePageSaveSchema.safeParse({ ...valid, mottoText: ' ' });
    expect(r.error?.issues[0]).toMatchObject({
      path: ['mottoText'],
      message: '표어를 넣어 주세요.',
    });
  });

  it('색을 넣을 낱말은 표어 안에 있어야 한다(비우면 색 없음 — null)', () => {
    expect(homePageSaveSchema.parse({ ...valid, mottoAccent: '' }).mottoAccent).toBeNull();
    const r = homePageSaveSchema.safeParse({ ...valid, mottoAccent: '없는 말' });
    expect(r.error?.issues[0]).toMatchObject({
      path: ['mottoAccent'],
      message: '표어 안에 있는 낱말을 넣어 주세요.',
    });
  });

  it('표어는 세 줄까지 — 휴대폰 첫 화면을 넘지 않게', () => {
    const r = homePageSaveSchema.safeParse({
      ...valid,
      mottoText: '가\n나\n다\n라',
      mottoAccent: '',
    });
    expect(r.error?.issues[0]).toMatchObject({
      path: ['mottoText'],
      message: '표어는 세 줄까지입니다.',
    });
  });

  it('성경 구절은 비어도 된다(null)', () => {
    expect(homePageSaveSchema.parse({ ...valid, mottoVerse: ' ' }).mottoVerse).toBeNull();
  });
});

describe('homePageSaveSchema — 사진 띠', () => {
  it('그림만, 비워도 된다(레포의 사진)', () => {
    expect(homePageSaveSchema.parse({ ...valid, strip: [] }).strip).toEqual([]);
    const r = homePageSaveSchema.safeParse({ ...valid, strip: [{ ...photo(2), kind: 'PDF' }] });
    expect(r.success).toBe(false);
  });
});

describe('homePageSaveSchema — 청년 예배 LP 는 지웠다(2026-12-15)', () => {
  it('LP 칸을 돌려주지 않는다(DB 에 그 칸이 없다)', () => {
    const out = homePageSaveSchema.parse({ ...valid, youthVideo: 'https://youtu.be/HYruCseVKZo' });
    expect(Object.keys(out).filter(k => k.startsWith('youth'))).toEqual([]);
  });
});
