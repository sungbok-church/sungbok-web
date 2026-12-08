import { describe, expect, it } from 'vitest';

import { inCategory, videosOf } from './categoryVideos';

const row = (video_id: string, playlist_ids: string[], published_at: string | null) => ({
  video_id,
  playlist_ids,
  published_at,
});

const rows = [
  row('a', ['P1'], '2026-01-01'),
  row('b', ['P1', 'P2'], '2026-03-01'),
  row('c', ['P2'], '2026-02-01'),
  row('d', ['P9'], '2026-04-01'),
];
const friday = { playlists: ['P1'] };
const monthly = { playlists: ['P2'] };

describe('inCategory — 영상이 카테고리의 재생목록 중 하나에 들었나', () => {
  it('재생목록이 하나라도 겹치면 든다', () => {
    expect(inCategory(rows[1], friday)).toBe(true);
    expect(inCategory(rows[1], monthly)).toBe(true);
    expect(inCategory(rows[2], friday)).toBe(false);
  });

  it('재생목록이 없는 카테고리에는 아무 영상도 없다', () => {
    expect(inCategory(rows[0], { playlists: [] })).toBe(false);
  });
});

describe('videosOf — 카테고리들의 영상(같은 영상은 한 번, 최근순)', () => {
  it('두 카테고리에 든 영상은 «전체» 에 한 번만', () => {
    expect(videosOf(rows, [friday, monthly]).map(r => r.video_id)).toEqual(['b', 'c', 'a']);
  });

  it('카테고리 하나 — 그 재생목록의 영상만', () => {
    expect(videosOf(rows, [monthly]).map(r => r.video_id)).toEqual(['b', 'c']);
  });

  it('날짜가 없는 영상은 맨 뒤', () => {
    expect(videosOf([row('x', ['P1'], null), ...rows], [friday]).map(r => r.video_id)).toEqual([
      'b',
      'a',
      'x',
    ]);
  });
});
