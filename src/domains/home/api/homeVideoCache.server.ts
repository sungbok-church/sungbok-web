// 홈을 미리 그릴 때 쓰는 영상 피드 — 서버 캐시('use cache', ADR 0024). 서버 전용(`src/app/(site)/page.tsx` 만 import).
// 미리 그린 홈 HTML 에 영상이 들어 있어 첫 화면부터 차 있다(회색 자리표시 · 그게 빠지며 생기는 레이아웃 튐이 없다).
// 60초마다 다시 확인하고 만료는 사실상 없다(1년) — 유튜브가 막혀도 마지막 피드로 그린 홈을 계속 보여 준다.
// 만료를 직접 적는 까닭: 적지 않으면 안의 피드 캐시(fetchHomeVideoFeed — 2분 만료)를 물려받는데, 5분보다 짧은 만료는
// 미리 그리기에서 빠지거나 빌드 오류가 된다(Next «use cache» 동작). 미리 그린 홈이 묵어도 화면은 붙자마자 새로 받는다.
// 시각 값은 빼고 담는다(toShellFeed) — 영상이 같으면 다시 만든 홈도 같아 Vercel 의 ISR 쓰기가 생기지 않는다.
// 페이지를 연 뒤에는 useHomeVideoFeed 가 지금처럼 60초마다 `/api/home-video` 를 다시 확인한다.

import 'server-only'; // 화면(클라이언트) 코드가 가져다 쓰면 빌드가 실패한다 — 키·쿼터는 서버에만

import { cacheLife, cacheTag } from 'next/cache';

import { failureCacheLife, settle, type Settled, unwrap } from '@/shared/api/settled.server';

import { toShellFeed, type HomeVideoFeedData } from './homeVideoFeed';
import { fetchHomeVideoFeed } from './homeVideoFeed.server';

const SHELL_EXPIRE = 365 * 24 * 60 * 60;

// 실패는 던지지 않고 값으로 담는다(settled.server — 캐시 안에서 던지면 빌드가 멈춘다). 실패는 짧게(5초 · 1분) 붙든다.
const cachedFeed = async (): Promise<Settled<HomeVideoFeedData>> => {
  'use cache';
  cacheTag('home-video');
  const settled = await settle(async () => toShellFeed(await fetchHomeVideoFeed()));
  // stale 30초 미만이면 미리 그리기에서 빠진다(cacheLife 문서 «Prerendering behavior») — 그러면 요청마다 그리게 된다
  cacheLife({
    ...(settled.ok ? { stale: 30, revalidate: 60 } : failureCacheLife(settled)),
    expire: SHELL_EXPIRE,
  });
  return settled;
};

/** 홈 영상 피드 — 실패하면 원래 종류의 오류로 던진다(받는 쪽 loadForPage 가 규칙대로 처리) */
export const loadHomeVideoFeed = async (): Promise<HomeVideoFeedData> => unwrap(await cachedFeed());
