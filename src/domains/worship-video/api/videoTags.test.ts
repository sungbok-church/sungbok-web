import { describe, expect, it } from 'vitest';

import { videoPageTag } from './videoTags';

describe('videoPageTag', () => {
  it('영상 페이지마다 서버 캐시 태그 하나(관리자 저장이 같은 이름으로 비운다 — newsFeed.test)', () => {
    expect(videoPageTag('announcements')).toBe('video-page-announcements');
    expect(videoPageTag('sunday')).toBe('video-page-sunday');
  });
});
