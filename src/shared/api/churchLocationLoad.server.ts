// 찾아오시는 길 읽기(2026-12-07 — DB church_location 한 줄). 공개 키로 서버에서만 읽고 서버 캐시에 태그(CHURCH_LOCATION_TAG)를
// 달아 관리자가 저장하면 바로 바뀐다. 꼬리말(모든 공개 페이지)이 쓰므로 못 읽어도 던지지 않는다 — 그때는 기본값(코드에 있던 값).
import 'server-only';

import { loadForPage } from '@/shared/api/loadForPage.server';
import { failureCacheLife, settle, unwrap } from '@/shared/api/settled.server';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { createSupabaseReadClient } from '@/shared/api/supabase/readClient.server';
import { cacheLife, cacheTag } from 'next/cache';

import {
  CHURCH_LOCATION_DEFAULTS,
  CHURCH_LOCATION_TAG,
  type ChurchLocation,
  type ChurchLocationRow,
  rowToChurchLocation,
} from './churchLocation';

/** 읽은 결과 → 화면 값. 줄이 없으면(옮기기 전) 기본값, 오류는 던진다 */
export const churchLocationFrom = (res: {
  data: ChurchLocationRow | null;
  error: { message: string } | null;
}): ChurchLocation => {
  if (res.error) throw new Error(`찾아오시는 길을 읽지 못했습니다: ${res.error.message}`);
  return res.data ? rowToChurchLocation(res.data) : CHURCH_LOCATION_DEFAULTS;
};

const readChurchLocation = async (): Promise<ChurchLocation> => {
  const env = readSupabaseEnv();
  const client = env ? createSupabaseReadClient() : null;
  if (!env || !client) return CHURCH_LOCATION_DEFAULTS;
  const res = await client
    .from('church_location')
    .select('address, address_detail, phone, phone_hours, fax, email, parking, transit')
    .maybeSingle();
  return churchLocationFrom(res);
};

const cachedChurchLocation = async () => {
  'use cache';
  cacheTag(CHURCH_LOCATION_TAG);
  const settled = await settle(readChurchLocation);
  // 거의 바뀌지 않는다 — 저장은 updateTag 가 바로 반영한다(꼬리말이라 짧게 두면 모든 공개 페이지가 자주 다시 그려진다)
  cacheLife(settled.ok ? { stale: 300, revalidate: 3600 } : failureCacheLife(settled));
  return settled;
};

/**
 * 본문 페이지(찾아오시는 길 · 교회소개 · 홈)는 기본 규칙 — 운영 중 다시 그리다 못 읽으면 직전 페이지를 유지한다(코드의 옛 값을
 * 내보내지 않게). 꼬리말(사이트 틀)만 keepPrevious: false — 꼬리말 하나 때문에 모든 공개 페이지가 오류 화면이 되지 않게 기본값.
 */
export const loadChurchLocation = async ({
  keepPrevious = true,
}: { keepPrevious?: boolean } = {}): Promise<ChurchLocation> =>
  (await loadForPage(async () => unwrap(await cachedChurchLocation()), { keepPrevious })) ??
  CHURCH_LOCATION_DEFAULTS;
