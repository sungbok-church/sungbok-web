// 로고 · 파비콘 읽기(2026-12-01) — 공개 키로 서버에서만, 서버 캐시에 태그(BRAND_TAG)를 달아 관리자가 저장하면 바로 바뀐다.
// 못 읽으면 지금 모습(BRAND_DEFAULT — 파란 점 · 교회 아이콘 · 레포 파비콘). 공개 사이트 · 관리자 틀 · 파비콘 주소가 같이 쓴다.
import 'server-only';

import { loadForPage } from '@/shared/api/loadForPage.server';
import { failureCacheLife, settle, unwrap } from '@/shared/api/settled.server';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { createSupabaseReadClient } from '@/shared/api/supabase/readClient.server';
import { cacheLife, cacheTag } from 'next/cache';

import { type Brand, BRAND_DEFAULT, BRAND_TAG, type BrandRow, rowToBrand } from './brand';

const readBrand = async (): Promise<Brand | null> => {
  const env = readSupabaseEnv();
  const client = env ? createSupabaseReadClient() : null;
  if (!env || !client) return null;
  const { data, error } = await client
    .from('site_brand')
    .select(
      'show_name, favicon_from, updated_at, logo:file_lists!site_brand_logo_list_id_fkey(files(path, sort, width, height)), favicon:file_lists!site_brand_favicon_list_id_fkey(files(path, sort))'
    )
    .maybeSingle();
  if (error) throw new Error(`로고 · 파비콘을 읽지 못했습니다: ${error.message}`);
  return data ? rowToBrand(env.url, data as unknown as BrandRow) : null;
};

const cachedBrand = async () => {
  'use cache';
  cacheTag(BRAND_TAG);
  const settled = await settle(readBrand);
  // 거의 바뀌지 않는다 — 저장은 updateTag 가 바로 반영한다(1분으로 두면 모든 공개 페이지가 1분마다 다시 그려진다)
  cacheLife(settled.ok ? { stale: 300, revalidate: 3600 } : failureCacheLife(settled));
  return settled;
};

// 못 읽어도 던지지 않는다(keepPrevious: false) — 로고 하나 때문에 관리자 전체(로그인 포함) · 공개 페이지가 오류 화면이 되지
// 않게, 그때는 지금 모습(BRAND_DEFAULT)으로 그린다
export const loadBrand = async (): Promise<Brand> =>
  (await loadForPage(async () => unwrap(await cachedBrand()), { keepPrevious: false })) ??
  BRAND_DEFAULT;
