import { describe, expect, it } from 'vitest';

import { heroForToday, pickHomeHero, rowToHomeHero, seoulToday } from './homeHero';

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

describe('pickHomeHero — 오늘 홈에 보일 모습(기간이 오늘을 품는 것 · 없으면 «기본»)', () => {
  const hero = (
    id: string,
    isDefault: boolean,
    from: string | null = null,
    until: string | null = null
  ) => ({
    id,
    is_default: isDefault,
    show_from: from,
    show_until: until,
  });
  const rows = [
    hero('base', true),
    hero('xmas', false, '2026-12-20', '2026-12-26'),
    hero('eve', false, '2026-12-24', '2026-12-25'),
    hero('spare', false),
  ];
  it('기간 밖이면 «기본»', () => {
    expect(pickHomeHero(rows, '2026-12-01')?.id).toBe('base');
    expect(pickHomeHero(rows, '2026-12-27')?.id).toBe('base');
  });
  it('기간 안이면 그 모습(첫날 · 끝날 포함)', () => {
    expect(pickHomeHero(rows, '2026-12-20')?.id).toBe('xmas');
    expect(pickHomeHero(rows, '2026-12-26')?.id).toBe('xmas');
  });
  it('기간이 겹치면 늦게 시작하는 쪽', () => {
    expect(pickHomeHero(rows, '2026-12-24')?.id).toBe('eve');
  });
  it('시작일이 같으면 늦게 만든 쪽(id — uuid v7) — 넣는 순서와 상관없이 관리자 목록 · 공개 홈이 같게', () => {
    const a = hero('01a1', false, '2026-12-20', '2026-12-26');
    const b = hero('01a2', false, '2026-12-20', '2026-12-25');
    expect(pickHomeHero([a, b], '2026-12-22')?.id).toBe('01a2');
    expect(pickHomeHero([b, a], '2026-12-22')?.id).toBe('01a2');
  });
  it('«기본» 이 없으면(옮기기 전) 먼저 만든 줄(id 가 작은 쪽) · 줄이 없으면 null', () => {
    expect(pickHomeHero([hero('b', false), hero('a', false)], '2026-12-01')?.id).toBe('a');
    expect(pickHomeHero([], '2026-12-01')).toBeNull();
  });
});

describe('seoulToday — 서울 날짜(«YYYY-MM-DD»)', () => {
  it('UTC 전날 15시 이후는 서울로 다음 날', () => {
    expect(seoulToday(new Date('2026-12-19T15:30:00Z'))).toBe('2026-12-20');
    expect(seoulToday(new Date('2026-12-19T14:30:00Z'))).toBe('2026-12-19');
  });
});

describe('heroForToday — 오늘의 모습 + LP 는 늘 «기본» 의 것(LP 는 모습마다가 아니라 사이트에 하나)', () => {
  const row = (
    id: string,
    isDefault: boolean,
    lp: string,
    from: string | null = null,
    until: string | null = null
  ) => ({
    id,
    is_default: isDefault,
    show_from: from,
    show_until: until,
    youth_video_id: lp,
    youth_eyebrow: `${lp} 윗줄`,
    youth_title: `${lp} 제목`,
    youth_channel_label: null,
    youth_channel_href: null,
  });
  it('기간 모습이면 첫 화면은 그 모습, LP 는 «기본»', () => {
    const r = heroForToday(
      [row('base', true, 'BASE'), row('xmas', false, 'OLD', '2026-12-20', '2026-12-26')],
      '2026-12-22'
    );
    expect(r).toMatchObject({ id: 'xmas', youth_video_id: 'BASE', youth_title: 'BASE 제목' });
  });
  it('«기본» 이 없으면 고른 모습의 LP 그대로 · 줄이 없으면 null', () => {
    expect(heroForToday([row('a', false, 'A')], '2026-12-22')).toMatchObject({
      id: 'a',
      youth_video_id: 'A',
    });
    expect(heroForToday([], '2026-12-22')).toBeNull();
  });
});
