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
  youthVideo: 'https://youtu.be/HYruCseVKZo',
  youthEyebrow: ' ● 청년 예배 · YOUTH WORSHIP ',
  youthTitle: '청년 예배',
  youthChannelOn: true,
  youthChannelLabel: '청년부 유튜브 채널',
  youthChannelHref: 'https://www.youtube.com/@allliveworship',
  youthWhen: '매주 토요일 오후 7시 · 비전홀',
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

describe('homePageSaveSchema — 청년 예배 LP(홈 히어로에서 옮겨 옴, 2026-12-07)', () => {
  it('영상 — 주소나 id 를 영상 id 로, 비우거나 틀리면 칸 오류(LP 는 늘 영상이 있다)', () => {
    expect(homePageSaveSchema.parse(valid).youthVideoId).toBe('HYruCseVKZo');
    expect(homePageSaveSchema.parse({ ...valid, youthVideo: 'abcDEF12345' }).youthVideoId).toBe(
      'abcDEF12345'
    );
    const r = homePageSaveSchema.safeParse({ ...valid, youthVideo: '' });
    expect(r.error?.issues[0]).toMatchObject({
      path: ['youthVideo'],
      message: '청년 예배 영상의 유튜브 주소를 넣어 주세요.',
    });
  });

  it('글자 — 윗줄은 비어도 되고 제목은 꼭', () => {
    expect(homePageSaveSchema.parse(valid).youthEyebrow).toBe('● 청년 예배 · YOUTH WORSHIP');
    expect(homePageSaveSchema.safeParse({ ...valid, youthEyebrow: '' }).success).toBe(true);
    expect(
      homePageSaveSchema.safeParse({ ...valid, youthTitle: ' ' }).error?.issues[0]
    ).toMatchObject({
      path: ['youthTitle'],
      message: '청년 예배 영상의 제목을 넣어 주세요.',
    });
  });

  it('채널 링크 — 켜면 이름 · https 주소 꼭, 끄면 둘 다 비운다(null)', () => {
    expect(homePageSaveSchema.parse(valid).youthChannel).toEqual({
      label: '청년부 유튜브 채널',
      href: 'https://www.youtube.com/@allliveworship',
    });
    expect(
      homePageSaveSchema.parse({ ...valid, youthChannelOn: false, youthChannelLabel: '' })
        .youthChannel
    ).toBeNull();
    const bad = homePageSaveSchema.safeParse({
      ...valid,
      youthChannelHref: 'youtube.com/x',
      youthChannelLabel: '',
    });
    expect(bad.error?.issues.map(i => [i.path[0], i.message])).toEqual([
      ['youthChannelLabel', '채널 이름을 넣어 주세요.'],
      ['youthChannelHref', 'https:// 로 시작하는 주소를 넣어 주세요.'],
    ]);
  });

  it('모이는 때 · 곳은 비어도 된다(null — 그 줄을 그리지 않는다)', () => {
    expect(homePageSaveSchema.parse({ ...valid, youthWhen: '' }).youthWhen).toBeNull();
  });
});
