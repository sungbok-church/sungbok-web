import { describe, expect, it } from 'vitest';

import { rowToHomeHero } from './homeHero';

const B = 'https://x.supabase.co';
const file = {
  path: 'home-hero/l/a.webp',
  kind: 'IMAGE',
  width: 2000,
  height: 1333,
  alt: '성복교회 전경',
  sort: 1,
  variants: [[640, 'home-hero/l/b.webp']],
};

const LABELS = {
  youth_eyebrow: '● 청년 예배 · YOUTH WORSHIP',
  youth_title: '청년 예배',
  youth_channel_label: '청년부 유튜브 채널',
  youth_channel_href: 'https://www.youtube.com/@allliveworship',
};

describe('rowToHomeHero — DB 의 홈 히어로 → 화면 값', () => {
  it('사진 — 대표 사진(폭별 파일 포함) · 대체 텍스트', () => {
    const hero = rowToHomeHero(B, {
      kind: 'PHOTO',
      youtube_video_id: null,
      youth_video_id: 'HYruCseVKZo',
      ...LABELS,
      photo: { files: [file] },
    });
    expect(hero).toMatchObject({
      kind: 'photo',
      videoId: null,
      alt: '성복교회 전경',
      photo: { src: `${B}/storage/v1/object/public/media/home-hero/l/a.webp`, width: 2000 },
    });
  });
  it('유튜브 — 영상 id 와 대표 사진(영상 전 · 좁은 화면 · 동작 줄이기에 쓴다)', () => {
    const hero = rowToHomeHero(B, {
      kind: 'YOUTUBE',
      youtube_video_id: 'K-_StsRioZE',
      youth_video_id: 'HYruCseVKZo',
      ...LABELS,
      photo: { files: [{ ...file, alt: null }] },
    });
    expect(hero).toMatchObject({ kind: 'youtube', videoId: 'K-_StsRioZE', alt: '성복교회 전경' });
  });
  it('대표 사진이 없으면(읽을 수 없는 행) null — 화면은 레포의 장애 대비 사진', () => {
    expect(
      rowToHomeHero(B, {
        kind: 'PHOTO',
        youtube_video_id: null,
        youth_video_id: 'HYruCseVKZo',
        ...LABELS,
        photo: { files: [] },
      })
    ).toBeNull();
  });
  it('청년 예배 영상(LP) id 를 함께 싣는다 — 홈 LP 턴테이블이 이 영상을 재생한다(관리자 홈 히어로 화면에서 고친다)', () => {
    const hero = rowToHomeHero(B, {
      kind: 'PHOTO',
      youtube_video_id: null,
      youth_video_id: 'abcDEF12345',
      ...LABELS,
      photo: { files: [file] },
    });
    expect(hero?.youthVideoId).toBe('abcDEF12345');
  });
  it('LP 영상 위 글자 · 채널 칩 — 칩은 글자 · 주소가 있을 때만, 윗줄은 비면 빈 글자', () => {
    const row = {
      kind: 'PHOTO' as const,
      youtube_video_id: null,
      youth_video_id: 'abcDEF12345',
      photo: { files: [file] },
    };
    expect(rowToHomeHero(B, { ...row, ...LABELS })?.youthLabels).toEqual({
      eyebrow: '● 청년 예배 · YOUTH WORSHIP',
      title: '청년 예배',
      channel: { label: '청년부 유튜브 채널', href: 'https://www.youtube.com/@allliveworship' },
    });
    expect(
      rowToHomeHero(B, {
        ...row,
        ...LABELS,
        youth_eyebrow: '',
        youth_channel_label: null,
        youth_channel_href: null,
      })?.youthLabels
    ).toEqual({ eyebrow: '', title: '청년 예배', channel: null });
  });
});
