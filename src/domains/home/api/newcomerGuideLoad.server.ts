// 새가족 안내 읽기(2026-12-07 — DB newcomer_guide 한 줄: 홈 «처음 오신 분께» · 등록·문의 창 «새가족 과정 안내»). 공개 키로
// 서버에서만 읽고 서버 캐시에 태그(NEWCOMER_GUIDE_TAG)를 달아 관리자가 저장하면 바로 바뀐다. DB 를 못 읽으면 운영에서는 직전
// 홈을 유지하고, 그것도 없을 때(첫 빌드 실패 등)만 기본값(지금 코드의 값과 같다).
import 'server-only'; // 화면(클라이언트) 코드가 가져다 쓰면 빌드가 실패한다

import { loadForPage } from '@/shared/api/loadForPage.server';
import { failureCacheLife, settle, unwrap } from '@/shared/api/settled.server';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { createSupabaseReadClient } from '@/shared/api/supabase/readClient.server';
import { cacheLife, cacheTag } from 'next/cache';

import { NEWCOMER_GUIDE_TAG } from './homeTags';
import {
  NEWCOMER_GUIDE_DEFAULTS,
  type NewcomerGuideData,
  type NewcomerGuideRow,
  rowToNewcomerGuide,
} from './newcomerGuide';

/** 읽은 결과 → 화면 값. 줄이 없으면(옮기기 전) 기본값, 오류는 던진다 */
export const newcomerGuideFrom = (
  res: { data: NewcomerGuideRow | null; error: { message: string } | null },
  baseUrl: string
): NewcomerGuideData => {
  if (res.error) throw new Error(`새가족 안내를 읽지 못했습니다: ${res.error.message}`);
  return res.data ? rowToNewcomerGuide(baseUrl, res.data) : NEWCOMER_GUIDE_DEFAULTS;
};

const readNewcomerGuide = async (): Promise<NewcomerGuideData> => {
  const env = readSupabaseEnv();
  const client = env ? createSupabaseReadClient() : null;
  if (!env || !client) return NEWCOMER_GUIDE_DEFAULTS;
  const res = await client
    .from('newcomer_guide')
    .select(
      'eyebrow, heading, lead, steps, weeks, bg:file_lists(files(path, kind, width, height, alt, sort, variants))'
    )
    .maybeSingle();
  return newcomerGuideFrom(res, env.url);
};

// stale 300 — 30 이면 빠른 이동용 틀(App Shell)에서 빠진다(홈 화면과 같다)
const cachedNewcomerGuide = async () => {
  'use cache';
  cacheTag(NEWCOMER_GUIDE_TAG);
  const settled = await settle(readNewcomerGuide);
  cacheLife(settled.ok ? { stale: 300, revalidate: 60 } : failureCacheLife(settled));
  return settled;
};

export const loadNewcomerGuide = async (): Promise<NewcomerGuideData> =>
  (await loadForPage(async () => unwrap(await cachedNewcomerGuide()))) ?? NEWCOMER_GUIDE_DEFAULTS;
