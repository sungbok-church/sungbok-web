import { describe, expect, it } from 'vitest';

import { parseYoutubeVideoId, youtubeThumbUrl } from './youtube';

describe('parseYoutubeVideoId', () => {
  it('영상 id 그대로', () => {
    expect(parseYoutubeVideoId('YYW0D6JNrGQ')).toBe('YYW0D6JNrGQ');
    expect(parseYoutubeVideoId(' -Jek7_dGBDg ')).toBe('-Jek7_dGBDg');
  });

  it('유튜브 주소에서 영상 id 를 꺼낸다 — watch · youtu.be · embed · live · shorts', () => {
    expect(parseYoutubeVideoId('https://www.youtube.com/watch?v=YYW0D6JNrGQ&t=30s')).toBe(
      'YYW0D6JNrGQ'
    );
    expect(parseYoutubeVideoId('https://youtu.be/YYW0D6JNrGQ?si=abc')).toBe('YYW0D6JNrGQ');
    expect(parseYoutubeVideoId('https://www.youtube-nocookie.com/embed/YYW0D6JNrGQ')).toBe(
      'YYW0D6JNrGQ'
    );
    expect(parseYoutubeVideoId('https://youtube.com/live/YYW0D6JNrGQ')).toBe('YYW0D6JNrGQ');
    expect(parseYoutubeVideoId('https://m.youtube.com/shorts/YYW0D6JNrGQ')).toBe('YYW0D6JNrGQ');
  });

  it('재생목록 주소·다른 사이트·모양이 다른 값은 받지 않는다 — 영상 하나를 가리켜야 한다', () => {
    expect(
      parseYoutubeVideoId('https://www.youtube.com/playlist?list=PLE3XUsm60vXSn')
    ).toBeUndefined();
    expect(parseYoutubeVideoId('https://example.com/watch?v=YYW0D6JNrGQ')).toBeUndefined();
    expect(parseYoutubeVideoId('사도행전 강해 66')).toBeUndefined();
    expect(parseYoutubeVideoId('')).toBeUndefined();
  });
});

describe('youtubeThumbUrl', () => {
  it('영상 id → 유튜브가 만들어 두는 썸네일 주소(크기 이름별)', () => {
    expect(youtubeThumbUrl('YYW0D6JNrGQ', 'hqdefault')).toBe(
      'https://i.ytimg.com/vi/YYW0D6JNrGQ/hqdefault.jpg'
    );
    expect(youtubeThumbUrl('YYW0D6JNrGQ', 'maxresdefault')).toBe(
      'https://i.ytimg.com/vi/YYW0D6JNrGQ/maxresdefault.jpg'
    );
  });
});
