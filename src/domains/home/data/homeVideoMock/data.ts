// 로컬에서 홈 영상 화면을 볼 때 쓰는 가짜 피드 — 순수 데이터. 운영에 라이브가 없을 때 라이브 화면(알림 띠 · 16:9 무대)을 확인하려고.
// 쓰는 법: `HOME_VIDEO_MOCK=live pnpm dev`(라이브 중) · `HOME_VIDEO_MOCK=sermon pnpm dev`(라이브 없음). 개발 서버에서만 쓰인다
// (`devHomeVideoMock` — 홈 첫 화면과 `/api/home-video` 가 쓴다. 운영 빌드에서는 값이 있어도 무시). 영상 id 는 성복교회 채널의 실제 영상이라 재생된다.

import type { HomeVideo, HomeVideoFeedData } from '@/domains/home/api/homeVideoFeed';

const SERMON: HomeVideo = {
  id: 'ItPqFCyRppI',
  title:
    '치유는 나의 것! 회복은 나의 것 2 | 치유와 회복을 방해하는 영적 장애물들 | 열왕기하 5:1, 14 | 이요셉 목사',
  description: '',
  publishedAt: '2026-11-28T02:08:52Z',
  thumbnail: 'https://i.ytimg.com/vi/ItPqFCyRppI/maxresdefault.jpg',
  durationSec: 3727,
  broadcast: 'none',
  liveStart: null,
};

// 최신 설교를 볼 곳 — 로컬에서는 예배 페이지 목록이 없을 수 있어 유튜브로 둔다(운영은 sermonLinkFor 가 정한다)
const SERMON_LINK = { href: 'https://www.youtube.com/watch?v=ItPqFCyRppI', external: true };

const notice = (
  id: string,
  title: string,
  publishedAt: string,
  durationSec: number
): HomeVideo => ({
  id,
  title,
  description: '',
  publishedAt,
  thumbnail: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
  durationSec,
  broadcast: 'none',
  liveStart: null,
});

const NOTICES: HomeVideo[] = [
  notice(
    'RtFvQaSXKR0',
    '2026년 11월 22일 성복교회 주일 3부 찬양 [리디머스 워십]',
    '2026-11-22T05:00:00Z',
    1150
  ),
  notice(
    'S_RioAm3f-g',
    '2026년 11월 15일 성복교회 주일 3부 찬양 [리디머스 워십]',
    '2026-11-15T05:00:00Z',
    1180
  ),
  notice(
    'GQUhXG9T8Ow',
    '2026년 11월 8일 성복교회 주일 3부 찬양 [리디머스 워십]',
    '2026-11-08T05:00:00Z',
    1225
  ),
  notice(
    'tx2RTb-8n8w',
    '2026년 11월 1일 성복교회 주일 3부 찬양 [리디머스 워십]',
    '2026-11-01T05:00:00Z',
    1121
  ),
];

const LIVE: HomeVideo = {
  id: 'uNPR3QMtDVo',
  title: '2026년 11월 29일 성복교회 주일예배',
  description: '',
  publishedAt: '2026-11-29T01:50:00Z',
  thumbnail: 'https://i.ytimg.com/vi/uNPR3QMtDVo/maxresdefault.jpg',
  durationSec: null,
  broadcast: 'live',
  liveStart: '2026-11-29T02:00:00Z',
};

export const HOME_VIDEO_MOCKS = {
  live: { live: LIVE, sermon: SERMON, sermonLink: SERMON_LINK, notices: NOTICES },
  sermon: { live: null, sermon: SERMON, sermonLink: SERMON_LINK, notices: NOTICES },
} satisfies Record<'live' | 'sermon', HomeVideoFeedData>;
