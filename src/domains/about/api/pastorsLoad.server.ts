// 원로 · 담임목사 읽기(2026-12-07 — DB pastors 두 줄). 공개 키로 서버에서만 읽고 서버 캐시에 태그(PASTORS_TAG)를 달아 관리자가
// 저장하면 바로 바뀐다. 꼬리말(모든 공개 페이지)이 담임목사 이름을 쓰므로 못 읽어도 던지지 않는다 — 그때는 기본값.
import 'server-only';

import { loadForPage } from '@/shared/api/loadForPage.server';
import { failureCacheLife, settle, unwrap } from '@/shared/api/settled.server';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { createSupabaseReadClient } from '@/shared/api/supabase/readClient.server';
import { cacheLife, cacheTag } from 'next/cache';

import {
  PASTOR_DEFAULTS,
  type PastorData,
  type PastorRole,
  type PastorRow,
  rowToPastor,
} from './pastors';
import { PASTORS_TAG } from './pastorsTag';

export type Pastors = Record<PastorRole, PastorData>;

/** 읽은 결과 → 직분마다 한 사람. 없는 직분(옮기기 전)은 기본값, 오류는 던진다 */
export const pastorsFrom = (
  res: { data: PastorRow[] | null; error: { message: string } | null },
  baseUrl: string
): Pastors => {
  if (res.error) throw new Error(`목사 소개를 읽지 못했습니다: ${res.error.message}`);
  const out: Pastors = { ...PASTOR_DEFAULTS };
  for (const row of res.data ?? []) out[row.role] = rowToPastor(baseUrl, row);
  return out;
};

const readPastors = async (): Promise<Pastors> => {
  const env = readSupabaseEnv();
  const client = env ? createSupabaseReadClient() : null;
  if (!env || !client) return PASTOR_DEFAULTS;
  const res = await client
    .from('pastors')
    .select(
      'role, name, salutation, headline, greeting, photo:file_lists!pastors_photo_list_id_fkey(files(path, kind, width, height, sort, variants)), sign:file_lists!pastors_sign_list_id_fkey(files(path, kind, width, height, sort, variants))'
    );
  return pastorsFrom(
    res as { data: PastorRow[] | null; error: { message: string } | null },
    env.url
  );
};

const cachedPastors = async () => {
  'use cache';
  cacheTag(PASTORS_TAG);
  const settled = await settle(readPastors);
  cacheLife(settled.ok ? { stale: 300, revalidate: 3600 } : failureCacheLife(settled));
  return settled;
};

/**
 * 본문 페이지(찾아오시는 길 · 교회소개 · 홈)는 기본 규칙 — 운영 중 다시 그리다 못 읽으면 직전 페이지를 유지한다(코드의 옛 값을
 * 내보내지 않게). 꼬리말(사이트 틀)만 keepPrevious: false — 꼬리말 하나 때문에 모든 공개 페이지가 오류 화면이 되지 않게 기본값.
 */
export const loadPastors = async ({
  keepPrevious = true,
}: { keepPrevious?: boolean } = {}): Promise<Pastors> =>
  (await loadForPage(async () => unwrap(await cachedPastors()), { keepPrevious })) ??
  PASTOR_DEFAULTS;
