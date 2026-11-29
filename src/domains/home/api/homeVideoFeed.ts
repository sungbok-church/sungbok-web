// 홈 영상 섹션(라이브 스테이지·광고 릴) — 유튜브 피드 타입·선별 로직(순수 함수).
// 규칙 근거: .md/specs/2026-10-11-home-video-sections-analysis.md §4·§5

/**
 * react-query 키 — 브라우저 훅(useHomeVideoFeed)이 쓴다. 순수 모듈에 두어 테스트 · 다른 모듈이 같은 키를 쓴다.
 */
export const HOME_VIDEO_QUERY_KEY = ['home-video'] as const;

export type Broadcast = 'none' | 'live' | 'upcoming';

export type HomeVideo = {
  id: string;
  title: string;
  description: string;
  /** ISO 8601 (UTC) */
  publishedAt: string;
  /** 가장 큰 썸네일 URL (i.ytimg.com) */
  thumbnail: string;
  /** 초. 라이브/예정은 null */
  durationSec: number | null;
  broadcast: Broadcast;
  /** 라이브 아카이브의 실제 시작 시각(ISO) — 주일 판별 등에 사용 */
  liveStart: string | null;
};

export type ParsedSermon = {
  series: string | null;
  title: string;
  scripture: string;
  preacher: string;
};

export type FeedStatus = 'loading' | 'ready' | 'error';

export type SermonLinkData = { href: string; external: boolean };

export type HomeVideoFeed = {
  status: FeedStatus;
  /** 지금 진행 중인 라이브(설교자 무관). 없으면 null */
  live: HomeVideo | null;
  /** 이요셉 담임목사 최신 설교(VOD). 없으면 null */
  sermon: HomeVideo | null;
  /**
   * 최신 설교를 볼 곳 — 예배 페이지 목록에 있으면 사이트의 그 설교 페이지(같은 창), 아직 없으면 유튜브(새 창).
   * 홈의 최신 설교 썸네일이 이리로 간다. 모르면(설교가 없음 · 예전 응답) null — 썸네일은 링크가 아니다.
   */
  sermonLink: SermonLinkData | null;
  /** 광고 재생목록 — 목록 순서 그대로 */
  notices: HomeVideo[];
  error: string | null;
};

/**
 * 서버(`/api/home-video`)가 돌려주는 본문 — 상태·에러는 클라이언트 훅이 붙인다. 시각 값은 싣지 않는다: 영상이 같으면
 * 언제 다시 만들어도 같은 값이라, 60초마다 다시 만드는 미리 그린 홈이 «바뀐 홈» 이 되지 않는다(Vercel ISR 쓰기 없음, ADR 0024).
 * 라이브는 유튜브가 마지막으로 알려 준 대로 보인다 — 유튜브가 답하는 동안 정보는 2분 안이다(서버 캐시가 그보다 묵은 값을
 * 주지 않는다). 유튜브가 실패하면 서버는 마지막 성공분을 10분까지 대신 주고(내용은 약 12분까지 묵는다), 화면은 막힌 동안
 * 마지막으로 받은 그대로 둔다(방송 중인 라이브를 숨기지 않게, 2026-11-29 사용자 결정).
 */
export type HomeVideoFeedData = Pick<HomeVideoFeed, 'live' | 'sermon' | 'sermonLink' | 'notices'>;

const SEP = ' | ';

/** `시리즈 | 제목 | 본문 | 설교자` 또는 `제목 | 본문 | 설교자`. 규칙 밖이면 null. */
export const parseSermonTitle = (title: string): ParsedSermon | null => {
  const parts = title
    .split(SEP)
    .map(s => s.trim())
    .filter(Boolean);
  if (parts.length === 4)
    return { series: parts[0], title: parts[1], scripture: parts[2], preacher: parts[3] };
  if (parts.length === 3)
    return { series: null, title: parts[0], scripture: parts[1], preacher: parts[2] };
  return null;
};

const isSermonBy = (video: HomeVideo, preacher: string) =>
  video.broadcast === 'none' &&
  (parseSermonTitle(video.title)?.preacher === preacher ||
    video.description.includes(`*설교: ${preacher}`));

const byNewest = (a: HomeVideo, b: HomeVideo) =>
  a.publishedAt < b.publishedAt ? 1 : a.publishedAt > b.publishedAt ? -1 : 0;

export const pickLive = (videos: HomeVideo[]): HomeVideo | null =>
  videos.find(v => v.broadcast === 'live') ?? null;

export const pickLatestSermon = (videos: HomeVideo[], preacher: string): HomeVideo | null =>
  [...videos].sort(byNewest).find(v => isSermonBy(v, preacher)) ?? null;

/** `PT1H17M59S` → 4679. 입력 null → null. */
export const isoDurationToSeconds = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const m = iso.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m) return null;
  const [, d, h, mi, s] = m.map(x => (x ? Number(x) : 0));
  return d * 86400 + h * 3600 + mi * 60 + s;
};

/** ISO → KST `YYYY.MM.DD` */
export const formatKoDate = (iso: string): string => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
  return parts.replaceAll('-', '.');
};

/** `2026년 10월 11일 성복교회 주일예배` → `주일예배`. 규칙 밖이면 '라이브'. */
export const liveServiceName = (title: string): string => {
  const m = title.match(/성복교회\s*(.+?)\s*(?:\[.*\])?\s*$/);
  return m?.[1]?.trim() || '라이브';
};

/** 유튜브 시청 페이지(새 탭에서 바로 재생) */
export const watchHref = (videoId: string) => `https://www.youtube.com/watch?v=${videoId}`;
