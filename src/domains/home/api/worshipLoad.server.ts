// 예배 시간표 읽기(2026-11-30) — 홈 «이번 주 예배» · 찾아오시는 길 · 다음세대 부서 페이지가 같은 목록을 쓴다. 공개 키로 서버에서만
// 읽고, 서버 캐시에 태그(WORSHIP_TAG)를 달아 관리자가 저장하면 바로 바뀐다. DB 를 못 읽으면 운영에서는 직전 화면을 유지하고,
// 빌드 · 개발에서 못 읽으면 빈 목록(표 대신 «예배 시간을 준비하고 있습니다.») — 코드에 되돌아갈 기본값을 두지 않는다(부서와 같다).
import 'server-only'; // 화면(클라이언트) 코드가 가져다 쓰면 빌드가 실패한다

import type { WorshipServiceSummary } from '@/domains/home/data/worshipTimes';
import { loadForPage } from '@/shared/api/loadForPage.server';
import { failureCacheLife, settle, unwrap } from '@/shared/api/settled.server';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { createSupabaseReadClient } from '@/shared/api/supabase/readClient.server';
import { cacheLife, cacheTag } from 'next/cache';

import { WORSHIP_TAG } from './homeTags';
import { rowsToWorshipServices } from './worshipSchedule';

const readWorship = async (): Promise<WorshipServiceSummary[]> => {
  const client = readSupabaseEnv() ? createSupabaseReadClient() : null;
  if (!client) return [];
  const { data, error } = await client
    .from('worship_services')
    .select('id, department, sort, day, name, starts_at, place, note');
  if (error) throw new Error(`예배 시간표를 읽지 못했습니다: ${error.message}`);
  return rowsToWorshipServices(data ?? []);
};

// stale 300 — 30 이면 빠른 이동용 틀(App Shell)에서 빠진다(주보와 같다)
const cachedWorship = async () => {
  'use cache';
  cacheTag(WORSHIP_TAG);
  const settled = await settle(readWorship);
  cacheLife(settled.ok ? { stale: 300, revalidate: 60 } : failureCacheLife(settled));
  return settled;
};

/** 공개 화면의 예배 목록 — 못 읽으면 운영에서는 직전 화면, 그 밖에는 빈 목록 */
export const loadWorshipServices = async (): Promise<WorshipServiceSummary[]> =>
  (await loadForPage(async () => unwrap(await cachedWorship()))) ?? [];
