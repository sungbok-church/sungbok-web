import { describe, expect, it } from 'vitest';

import { pickHomeHero, rowToHomeHero } from './homeHero';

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

describe('rowToHomeHero — DB 의 홈 히어로 → 화면 값', () => {
  it('사진 — 대표 사진(폭별 파일 포함) · 대체 텍스트, LP 는 싣지 않는다(홈 화면 home_page 가 맡는다, 2026-12-07)', () => {
    const hero = rowToHomeHero(B, {
      kind: 'PHOTO',
      youtube_video_id: null,
      photo: { files: [file] },
    });
    expect(hero).not.toHaveProperty('youthVideoId');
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
      photo: { files: [{ ...file, alt: null }] },
    });
    expect(hero).toMatchObject({ kind: 'youtube', videoId: 'K-_StsRioZE', alt: '성복교회 전경' });
  });
  it('대표 사진이 없으면(읽을 수 없는 행) null — 화면은 레포의 장애 대비 사진', () => {
    expect(
      rowToHomeHero(B, {
        kind: 'PHOTO',
        youtube_video_id: null,
        photo: { files: [] },
      })
    ).toBeNull();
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
