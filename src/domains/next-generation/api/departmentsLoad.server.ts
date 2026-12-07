// 공개 다음세대 부서 읽기(설계 6.9 · 6.13) — 부서 8곳의 소개 · 담당자 · 사진을 공개 키로, 서버에서만 한 번에 읽는다.
// 예배 안내는 예배 시간표(loadWorshipServices — 따로 캐시)의 그 부서 줄을 붙인다.
// 서버 캐시('use cache')에 두고 태그(DEPARTMENTS_TAG)를 단다 — 관리자가 저장하면 updateTag 로 바로 바뀐다.
// 코드에 되돌아갈 기본값을 두지 않는다(설계 6.13) — DB 를 못 읽으면 운영에서는 직전 페이지를 유지한다.
import 'server-only'; // 화면(클라이언트) 코드가 가져다 쓰면 빌드가 실패한다

import type { Photo } from '@/domains/next-generation/components/widgets/DepartmentPage/types';

import { departmentWorship } from '@/domains/home/api/worshipSchedule';
import { loadWorshipServices } from '@/domains/home/api/worshipLoad.server';
import { loadForPage } from '@/shared/api/loadForPage.server';
import { failureCacheLife, settle, unwrap } from '@/shared/api/settled.server';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { createSupabaseReadClient } from '@/shared/api/supabase/readClient.server';
import { cacheLife, cacheTag } from 'next/cache';
import { notFound } from 'next/navigation';

import type { DepartmentPageProps } from '../components/widgets/DepartmentPage/types';
import { type DepartmentSlug, fromDbSlug } from '../config/departmentSlug';
import { rowToDepartmentData, toDepartmentPage } from './departmentPage';
import { DEPARTMENTS_TAG } from './departmentTags';

const FILES = 'files(path, kind, width, height, alt, sort, variants)';

const readDepartments = async (): Promise<Partial<Record<DepartmentSlug, DepartmentPageProps>>> => {
  const env = readSupabaseEnv();
  const client = env ? createSupabaseReadClient() : null;
  if (!env || !client) return {};
  const { data, error } = await client
    .from('departments')
    .select(
      `slug, ages, tagline, intro, extra, photos:file_lists!departments_photos_list_id_fkey(${FILES}), department_staff(sort, name, greeting, role:codes(label), photo:file_lists(${FILES}))`
    );
  if (error) throw new Error(`다음세대 부서를 읽지 못했습니다: ${error.message}`);
  const out: Partial<Record<DepartmentSlug, DepartmentPageProps>> = {};
  for (const row of data ?? []) {
    const slug = fromDbSlug(row.slug);
    if (!slug) continue;
    // 예배 안내는 페이지를 낼 때 붙인다(예배 시간표는 따로 캐시 — 저장하면 그 태그만 지운다)
    const page = toDepartmentPage(slug, env.url, [], rowToDepartmentData(row));
    // 사진이 하나도 없으면 도입부를 그릴 수 없다(관리자는 사진을 한 장 이상 받는다)
    if (page.photos.length > 0) out[slug] = page;
  }
  return out;
};

// stale 300 — 30 이면 빠른 이동용 틀(App Shell)에서 빠진다(주보와 같다)
const cachedDepartments = async () => {
  'use cache';
  cacheTag(DEPARTMENTS_TAG);
  const settled = await settle(readDepartments);
  cacheLife(settled.ok ? { stale: 300, revalidate: 60 } : failureCacheLife(settled));
  return settled;
};

/**
 * 공개 부서 페이지 하나 — DB 를 못 읽으면 운영에서는 직전 페이지를 유지한다. 빌드 · 개발에서 못 읽었거나 부서가 없으면 404
 * (실패는 짧게만 캐시해 1분 안에 다시 읽는다).
 */
export const loadDepartmentPage = async (slug: DepartmentSlug): Promise<DepartmentPageProps> => {
  const [all, worship] = await Promise.all([
    loadForPage(async () => unwrap(await cachedDepartments())),
    loadWorshipServices(),
  ]);
  const page = all?.[slug];
  if (!page) notFound();
  return { ...page, dept: { ...page.dept, worship: departmentWorship(worship, slug) } };
};

/**
 * 홈 다음세대 별자리(2026-12-07) — 부서마다 첫 사진(도입부 사진), «다음세대 부서» 에서 바꾸면 홈에도 바뀐다(같은 캐시 · 태그).
 * DB 를 못 읽었거나 사진이 없는 부서는 빠진다 — 화면이 그 부서의 레포 컷을 쓴다.
 */
export const loadDepartmentCovers = async (): Promise<
  Partial<Record<DepartmentSlug, Photo['src']>>
> => {
  const all = await loadForPage(async () => unwrap(await cachedDepartments()));
  return Object.fromEntries(
    Object.entries(all ?? {}).flatMap(([slug, page]) =>
      page?.photos[0] ? [[slug, page.photos[0].src]] : []
    )
  );
};
