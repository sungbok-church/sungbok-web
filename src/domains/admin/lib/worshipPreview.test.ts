import { describe, expect, it } from 'vitest';

import type { VideoRow } from '@/domains/worship-video/api/videoRows';

import { mergePreviewRows } from './worshipPreview';

const row = (video_id: string, playlist_ids: string[], position = 0): VideoRow => ({
  video_id,
  playlist_ids,
  position,
  title: `t-${video_id}`,
  description: '',
  published_at: '2026-01-01T00:00:00Z',
  added_at: null,
  thumbnail: 'x',
  poster: 'p',
});

describe('mergePreviewRows — 받아 둔 영상 + 저장 전에 넣은 재생목록의 영상', () => {
  it('새 영상은 뒤에 붙인다', () => {
    expect(
      mergePreviewRows([row('aaaaaaaaaaa', ['P1'])], [row('bbbbbbbbbbb', ['P2'])]).map(
        r => r.video_id
      )
    ).toEqual(['aaaaaaaaaaa', 'bbbbbbbbbbb']);
  });

  it('이미 있는 영상은 한 줄 — 넣은 재생목록만 더한다(값은 받아 둔 줄)', () => {
    const merged = mergePreviewRows(
      [row('aaaaaaaaaaa', ['P1'], 3)],
      [row('aaaaaaaaaaa', ['P2'], 0), row('aaaaaaaaaaa', ['P1'], 0)]
    );
    expect(merged).toEqual([{ ...row('aaaaaaaaaaa', ['P1'], 3), playlist_ids: ['P1', 'P2'] }]);
  });
});
