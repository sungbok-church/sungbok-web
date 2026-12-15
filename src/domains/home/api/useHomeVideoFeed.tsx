// 홈 영상 피드 — 서버가 미리 그린 피드(initial)로 첫 화면을 그리고, 브라우저에 붙은 뒤에는 `/api/home-video` 를
// 60초 간격으로 다시 확인한다(유튜브는 직접 부르지 않는다). react-query 는 그리는 중에 지금 시각을 읽어 미리 그리기(빌드)에
// 쓸 수 없으므로 브라우저에 붙은 뒤에만 돈다(ADR 0024). 라이브 · 최신 설교 · 주일 광고 구역은 useHomeVideoFeed 로 같은 값을 읽는다.
'use client';

import { fetchJson, retryTransient } from '@/shared/api/fetchJson';
import { useIsClient } from '@/shared/lib/hooks/useIsClient';
import { useQuery } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { HOME_VIDEO_QUERY_KEY, type HomeVideoFeed, type HomeVideoFeedData } from './homeVideoFeed';

const fetchFeed = () => fetchJson<HomeVideoFeedData>('/api/home-video');

type FeedState = {
  data?: HomeVideoFeedData;
  isError: boolean;
  error: unknown;
};

// 받은 값이 있으면 그대로 보인다 — 다시 확인이 실패해도 마지막으로 받은 라이브 · 설교 · 광고를 둔다(방송 중인 라이브를
// 숨기지 않게. 끝난 라이브는 다음 성공 확인에서 내려간다). 서버 HTML 과 첫 화면은 같은 값(initial)으로 그린다.
// 알고 둔 한계: 오래 묵은 미리 그린 홈은 첫 화면에 끝난 라이브가 보일 수 있다 — 미리 그린 피드는 마운트 즉시
// 다시 받으므로 곧 바로잡힌다(서버 · CDN 캐시 때문에 길어도 약 2분 30초).
const toFeed = (q: FeedState): HomeVideoFeed =>
  q.data
    ? {
        status: 'ready',
        live: q.data.live,
        sermon: q.data.sermon,
        // 예전 응답(배포가 바뀌는 사이 CDN 에 남은 것)에는 없을 수 있다
        sermonLink: q.data.sermonLink ?? null,
        notices: q.data.notices,
        error: null,
      }
    : {
        status: q.isError ? 'error' : 'loading',
        live: null,
        sermon: null,
        sermonLink: null,
        notices: [],
        error: q.error ? String(q.error) : null,
      };

/**
 * react-query 로 60초마다 다시 확인하는 피드 — 브라우저에 붙은 뒤에만 쓴다(HomeVideoFeedProvider).
 * initial 은 서버가 미리 그린 피드 — 있으면 첫 값으로 쓰고, 붙자마자 한 번 다시 받는다.
 */
export const useHomeVideoQuery = (initial?: HomeVideoFeedData): HomeVideoFeed => {
  const q = useQuery({
    // 서버가 그린 피드로 시작한다. 그 피드에는 만든 시각이 없다(같은 영상이면 같은 홈이어야 ISR 쓰기가 안 생긴다).
    // 몇 시간 묵었을 수도 있으니 받은 시각을 0 으로 두어 붙자마자 다시 받는다(라이브 시작 · 종료가 60초 늦게 바로잡히지 않게).
    initialData: initial,
    initialDataUpdatedAt: initial ? 0 : undefined,
    queryKey: HOME_VIDEO_QUERY_KEY,
    queryFn: fetchFeed,
    staleTime: 60_000,
    refetchInterval: 60_000,
    gcTime: 30 * 60_000,
    // 짧은 앱 전환은 재조회하지 않는다. 오래 비웠으면 받은 화면을 유지하며 확인한다.
    // 오류 직후 복귀도 반복 요청하지 않게 마지막 성공/실패 확인 시각을 함께 본다.
    refetchOnWindowFocus: query =>
      Date.now() - Math.max(query.state.dataUpdatedAt, query.state.errorUpdatedAt) >= 60_000,
    refetchIntervalInBackground: false,
    // 다시 해서 풀릴 실패(망 끊김·503)만 재시도 — 쿼터 소진(429)에 기본 3회 재시도로 쿼터를 더 태우지 않게
    retry: retryTransient,
  });
  const { data, isError, error } = q;
  return useMemo(() => toFeed({ data, isError, error }), [data, isError, error]);
};

const LOADING = toFeed({ isError: false, error: null });
const FeedContext = createContext<HomeVideoFeed>(LOADING);

/**
 * 홈 영상 영역 — 서버가 미리 그린 피드(initial)를 첫 값으로 내려 주고, 브라우저에 붙으면 60초마다 다시 확인한 값으로 바꾼다.
 * 첫 화면(서버 HTML · 하이드레이션)은 initial 만으로 판단한다 — 둘이 같은 값을 그린다. initial 이 없으면(서버가 못 받음)
 * 불러오는 중으로 시작해 브라우저가 받는다.
 */
export const HomeVideoFeedProvider = ({
  initial,
  children,
}: {
  initial: HomeVideoFeedData | undefined;
  children: ReactNode;
}) => {
  const isClient = useIsClient();
  const [polled, setPolled] = useState<HomeVideoFeed | null>(null);
  const first = useMemo(() => toFeed({ data: initial, isError: false, error: null }), [initial]);
  return (
    <FeedContext.Provider value={polled ?? first}>
      {isClient && <Poller initial={initial} onChange={setPolled} />}
      {children}
    </FeedContext.Provider>
  );
};

const Poller = ({
  initial,
  onChange,
}: {
  initial: HomeVideoFeedData | undefined;
  onChange: (feed: HomeVideoFeed) => void;
}) => {
  const feed = useHomeVideoQuery(initial);
  useEffect(() => onChange(feed), [feed, onChange]);
  return null;
};

/** 라이브 · 최신 설교 · 주일 광고 구역이 읽는 홈 영상 피드(HomeVideoFeedProvider 안에서) */
export const useHomeVideoFeed = (): HomeVideoFeed => useContext(FeedContext);
