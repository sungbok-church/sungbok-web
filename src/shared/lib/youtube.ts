// 유튜브 영상 id · 썸네일 주소(순수) — 공개 사이트 · 관리자가 함께 쓴다. 크기별 srcset 은 youtubeThumb(ladder).

const VIDEO_ID = /^[\w-]{11}$/;
const YOUTUBE_HOSTS = /^(www\.|m\.|music\.)?(youtube\.com|youtube-nocookie\.com)$/;

/**
 * 유튜브 영상 id — id 그대로이거나 영상 하나를 가리키는 유튜브 주소(watch·youtu.be·embed·live·shorts)에서 꺼낸다.
 * 재생목록 주소·다른 사이트·제목 같은 글은 undefined — 연결은 영상 id 로만 한다(제목·파일 이름으로 짐작하지 않는다).
 */
export const parseYoutubeVideoId = (input: string): string | undefined => {
  const value = input.trim();
  if (VIDEO_ID.test(value)) return value;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return undefined;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined;
  let id: string | null | undefined;
  if (url.hostname === 'youtu.be') id = url.pathname.slice(1);
  else if (YOUTUBE_HOSTS.test(url.hostname)) {
    id =
      url.pathname === '/watch'
        ? url.searchParams.get('v')
        : /^\/(embed|live|shorts)\/([^/]+)/.exec(url.pathname)?.[2];
  }
  return id && VIDEO_ID.test(id) ? id : undefined;
};

/** 유튜브가 영상마다 만들어 두는 썸네일 크기 이름 — mq · maxres 는 16:9, hq · sd 는 4:3(위아래 검은 띠). maxres · sd 는 없는 영상이 있다 */
export type YoutubeThumbSize = 'mqdefault' | 'hqdefault' | 'sddefault' | 'maxresdefault';

/** 영상 id → 썸네일 주소(JPG). WebP · 크기별 목록은 YoutubeThumb 부품이 이 주소에서 만든다 */
export const youtubeThumbUrl = (videoId: string, size: YoutubeThumbSize): string =>
  `https://i.ytimg.com/vi/${videoId}/${size}.jpg`;
