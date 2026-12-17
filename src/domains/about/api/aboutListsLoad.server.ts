// 섬기는 이들 · 양육·훈련 · 연혁 읽기(2026-12-07 — DB staff_page · training_page 한 줄씩, 연혁 history_page 는 2026-12-17). 공개 키로 서버에서만 읽고 서버 캐시에 태그를
// 달아 관리자가 저장하면 바로 바뀐다. 운영 중 다시 그리다 못 읽으면 직전 페이지를 유지하고, 처음부터 못 읽으면 기본값(코드의 값).
// 섬기는 이들의 직분 이름 · 순서는 공통코드 STAFF_ROLE 에서 함께 읽는다(꺼진 코드도 — 명단이 가리키면 보인다). «코드 관리» 에서
// 직분을 고치면 같은 태그를 지운다(itemActions).
import 'server-only';

import { loadForPage } from '@/shared/api/loadForPage.server';
import { failureCacheLife, settle, unwrap } from '@/shared/api/settled.server';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { createSupabaseReadClient } from '@/shared/api/supabase/readClient.server';
import { cacheLife, cacheTag } from 'next/cache';

import { HISTORY_TAG, STAFF_TAG, TRAINING_TAG } from './aboutTags';
import { type HistoryFileRow, type HistoryPage, historyPages } from './history';
import { HISTORY_DEFAULTS } from './historyDefaults';
import {
  STAFF_DEFAULTS,
  type StaffFileRow,
  type StaffMemberData,
  type StaffRoleDef,
  staffMembers,
} from './staff';
import { type Stage, TRAINING_DEFAULTS, trainingStages } from './training';

type Res<T> = { data: T | null; error: { message: string } | null };

/** 읽은 결과(명단 · 직분) → 명단. 줄이 없으면(옮기기 전) 기본값, 오류는 던진다. 빈 명단은 빈 명단 그대로 */
export const staffFrom = (
  res: Res<{ members: unknown; photos: { files: StaffFileRow[] } | null }>,
  roles: Res<StaffRoleDef[]>,
  baseUrl: string
): StaffMemberData[] => {
  if (res.error) throw new Error(`섬기는 이들을 읽지 못했습니다: ${res.error.message}`);
  if (roles.error) throw new Error(`섬기는 이들의 직분을 읽지 못했습니다: ${roles.error.message}`);
  return res.data
    ? staffMembers(res.data.members, roles.data ?? [], res.data.photos?.files ?? [], baseUrl)
    : STAFF_DEFAULTS;
};

/** 읽은 결과 → 코스. 줄이 없으면 기본값, 오류는 던진다 */
export const trainingFrom = (res: Res<{ stages: unknown }>): Stage[] => {
  if (res.error) throw new Error(`양육·훈련을 읽지 못했습니다: ${res.error.message}`);
  return res.data ? trainingStages(res.data.stages) : TRAINING_DEFAULTS;
};

/** 읽은 결과(쪽 목록 · 사진 묶음) → 쪽. 줄이 없으면(옮기기 전) 기본값, 오류는 던진다 */
export const historyFrom = (
  res: Res<{ pages: unknown; photos: { files: HistoryFileRow[] } | null }>,
  baseUrl: string
): HistoryPage[] => {
  if (res.error) throw new Error(`연혁을 읽지 못했습니다: ${res.error.message}`);
  return res.data
    ? historyPages(res.data.pages, res.data.photos?.files ?? [], baseUrl)
    : HISTORY_DEFAULTS;
};

const readStaff = async (): Promise<StaffMemberData[]> => {
  const env = readSupabaseEnv();
  const client = env ? createSupabaseReadClient() : null;
  if (!env || !client) return STAFF_DEFAULTS;
  const [res, roles] = await Promise.all([
    client
      .from('staff_page')
      .select('members, photos:file_lists(files(path, kind, width, height, variants))')
      .maybeSingle(),
    client
      .from('codes')
      .select('id, label')
      .eq('group_key', 'STAFF_ROLE')
      .order('sort')
      .order('created_at'),
  ]);
  return staffFrom(res, roles, env.url);
};

const readTraining = async (): Promise<Stage[]> => {
  const env = readSupabaseEnv();
  const client = env ? createSupabaseReadClient() : null;
  if (!env || !client) return TRAINING_DEFAULTS;
  return trainingFrom(await client.from('training_page').select('stages').maybeSingle());
};

const readHistory = async (): Promise<HistoryPage[]> => {
  const env = readSupabaseEnv();
  const client = env ? createSupabaseReadClient() : null;
  if (!env || !client) return HISTORY_DEFAULTS;
  return historyFrom(
    await client
      .from('history_page')
      .select('pages, photos:file_lists(files(path, kind, width, height, variants))')
      .maybeSingle(),
    env.url
  );
};

const cachedStaff = async () => {
  'use cache';
  cacheTag(STAFF_TAG);
  const settled = await settle(readStaff);
  cacheLife(settled.ok ? { stale: 300, revalidate: 3600 } : failureCacheLife(settled));
  return settled;
};

const cachedTraining = async () => {
  'use cache';
  cacheTag(TRAINING_TAG);
  const settled = await settle(readTraining);
  cacheLife(settled.ok ? { stale: 300, revalidate: 3600 } : failureCacheLife(settled));
  return settled;
};

export const loadStaff = async (): Promise<StaffMemberData[]> =>
  (await loadForPage(async () => unwrap(await cachedStaff()))) ?? STAFF_DEFAULTS;

export const loadTraining = async (): Promise<Stage[]> =>
  (await loadForPage(async () => unwrap(await cachedTraining()))) ?? TRAINING_DEFAULTS;

const cachedHistory = async () => {
  'use cache';
  cacheTag(HISTORY_TAG);
  const settled = await settle(readHistory);
  cacheLife(settled.ok ? { stale: 300, revalidate: 3600 } : failureCacheLife(settled));
  return settled;
};

export const loadChurchHistory = async (): Promise<HistoryPage[]> =>
  (await loadForPage(async () => unwrap(await cachedHistory()))) ?? HISTORY_DEFAULTS;
