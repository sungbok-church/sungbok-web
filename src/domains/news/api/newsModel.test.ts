import { describe, expect, it } from 'vitest';

import { toAlbum, toAlbumRef, toIssue, toIssueRef } from './newsModel';

const BASE = 'https://x.supabase.co';
const url = (p: string) => `${BASE}/storage/v1/object/public/media/${p}`;
const img = (path: string, variants: unknown = []) => ({
  kind: 'IMAGE',
  path,
  width: 700,
  height: 998,
  variants,
});

describe('toIssue — 주보 한 호(공개 화면 · 관리자 미리보기가 같이 쓴다)', () => {
  it('그림만 순서대로 쪽이 된다 — 크기를 모르는 그림 · PDF 는 뺀다', () => {
    expect(
      toIssue(
        '2026-11-29',
        [
          img('b/1.webp'),
          { ...img('b/x.pdf'), kind: 'PDF' },
          { ...img('b/2.webp'), width: null },
          img('b/3.webp'),
        ],
        BASE
      )
    ).toEqual({
      id: '2026-11-29',
      status: 'published',
      date: '2026-11-29',
      pages: [
        { src: url('b/1.webp'), width: 700, height: 998, variants: [] },
        { src: url('b/3.webp'), width: 700, height: 998, variants: [] },
      ],
    });
  });
});

describe('toAlbum — 교회앨범 한 건', () => {
  it('폭별 파일은 표지(첫 장)에만 남긴다 — 크게 보기는 원본이라 나머지는 넘기는 값을 줄인다', () => {
    const album = toAlbum(
      { id: '1000', title: '여름성경학교', category: '다음세대' },
      [img('a/1.webp', [[640, 'a/1.w640.webp']]), img('a/2.webp', [[640, 'a/2.w640.webp']])],
      BASE
    );
    expect(album).toMatchObject({
      id: '1000',
      status: 'published',
      title: '여름성경학교',
      category: '다음세대',
    });
    expect(album.images.map(i => i.variants)).toEqual([[[640, url('a/1.w640.webp')]], []]);
  });
});

describe('목록 데이터 — 상세 화면은 목록에 이것만 받고 고른 글 하나만 다 받는다', () => {
  it('주보는 id · 날짜만(쪽 그림 주소를 싣지 않는다)', () => {
    const issue = toIssue('2026-11-29', [img('b/1.webp'), img('b/2.webp')], BASE);
    expect(toIssueRef(issue)).toEqual({ id: '2026-11-29', date: '2026-11-29' });
  });
  it('앨범은 제목 · 분류 · 표지 한 장 · 장수', () => {
    const album = toAlbum(
      { id: '1000', title: '여름성경학교', category: '다음세대' },
      [img('a/1.webp', [[640, 'a/1.w640.webp']]), img('a/2.webp')],
      BASE
    );
    expect(toAlbumRef(album)).toEqual({
      id: '1000',
      title: '여름성경학교',
      category: '다음세대',
      cover: album.images[0],
      count: 2,
    });
  });
});
