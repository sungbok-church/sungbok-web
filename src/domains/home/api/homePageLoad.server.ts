// 홈 화면 읽기(2026-12-07 — DB home_page 한 줄: 표어 · 사진 띠 · 청년 예배 LP). 공개 키로 서버에서만 읽고 서버 캐시에 태그
// (HOME_PAGE_TAG)를 달아 관리자가 저장하면 바로 바뀐다. DB 를 못 읽으면 운영에서는 직전 홈을 유지하고, 그것도 없을 때(첫 빌드
// 실패 등)만 기본값(지금 코드의 값과 같다).
import 'server-only'; // 화면(클라이언트) 코드가 가져다 쓰면 빌드가 실패한다

import { loadForPage } from '@/shared/api/loadForPage.server';
import { failureCacheLife, settle, unwrap } from '@/shared/api/settled.server';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { createSupabaseReadClient } from '@/shared/api/supabase/readClient.server';
import { cacheLife, cacheTag } from 'next/cache';

import { HOME_PAGE_DEFAULTS, type HomePageData, type HomePageRow, rowToHomePage } from './homePage';
import { HOME_PAGE_TAG } from './homeTags';

/** 읽은 결과 → 화면 값. 줄이 없으면(옮기기 전) 기본값, 오류는 던진다 */
export const homePageFrom = (
  res: { data: HomePageRow | null; error: { message: string } | null },
  baseUrl: string
): HomePageData => {
  if (res.error) throw new Error(`홈 화면을 읽지 못했습니다: ${res.error.message}`);
  return res.data ? rowToHomePage(baseUrl, res.data) : HOME_PAGE_DEFAULTS;
};

const readHomePage = async (): Promise<HomePageData> => {
  const env = readSupabaseEnv();
  const client = env ? createSupabaseReadClient() : null;
  if (!env || !client) return HOME_PAGE_DEFAULTS;
  const res = await client
    .from('home_page')
    .select(
      'motto_eyebrow, motto_text, motto_accent, motto_verse, youth_video_id, youth_eyebrow, youth_title, youth_channel_label, youth_channel_href, youth_when, strip:file_lists(files(path, kind, width, height, alt, sort, variants))'
    )
    .maybeSingle();
  return homePageFrom(res, env.url);
};

// stale 300 — 30 이면 빠른 이동용 틀(App Shell)에서 빠진다(홈 히어로와 같다)
const cachedHomePage = async () => {
  'use cache';
  cacheTag(HOME_PAGE_TAG);
  const settled = await settle(readHomePage);
  cacheLife(settled.ok ? { stale: 300, revalidate: 60 } : failureCacheLife(settled));
  return settled;
};

export const loadHomePage = async (): Promise<HomePageData> =>
  (await loadForPage(async () => unwrap(await cachedHomePage()))) ?? HOME_PAGE_DEFAULTS;
