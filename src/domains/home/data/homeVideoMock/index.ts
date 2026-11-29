// 로컬에서 홈 영상 화면을 볼 때 쓰는 가짜 피드를 고른다 — `HOME_VIDEO_MOCK=live pnpm dev`(라이브 중) · `=sermon`(라이브 없음).
// 홈 첫 화면(`src/app/(site)/page.tsx`)과 브라우저가 묻는 `/api/home-video` 가 같이 써서, 서버 HTML 부터 라이브 상태로 그려진다.
// 개발 서버에서만 — NODE_ENV 는 빌드 때 'production' 으로 박혀 운영 · 미리보기 배포 · `next start` 에서는 늘 null 이다.

import type { HomeVideoFeedData } from '@/domains/home/api/homeVideoFeed';

import { HOME_VIDEO_MOCKS } from './data';

export const devHomeVideoMock = (): HomeVideoFeedData | null => {
  if (process.env.NODE_ENV !== 'development') return null;
  const key = process.env.HOME_VIDEO_MOCK;
  return key === 'live' || key === 'sermon' ? HOME_VIDEO_MOCKS[key] : null;
};
