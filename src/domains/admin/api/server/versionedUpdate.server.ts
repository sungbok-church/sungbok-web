import 'server-only';

import type { Database } from '@/shared/api/supabase/database.types';
import type { SupabaseClient } from '@supabase/supabase-js';

import { fail } from '@/shared/api/result';

import { type ActionResult, toActionError } from '../../lib/actionResult';

type Tables = Database['public']['Tables'];
/** updated_at 이 있는 표 */
type VersionedTable = {
  [K in keyof Tables]: Tables[K]['Row'] extends { id: string; updated_at: string } ? K : never;
}[keyof Tables];

/**
 * 동시 수정 막기(설계 6.3): 화면이 열었을 때의 updated_at 이 그대로일 때만 고친다.
 * 0줄이면 같은 범위로 한 번 다시 읽어 까닭을 가린다 — 안 보이면(지워졌거나 · 행 권한 · 다른 메뉴의 글) «찾을 수 없음»,
 * 수정 시각이 달라졌으면 그 사이 다른 사람이 고친 것(덮어쓰지 않고 «다른 사람이 먼저 고쳤습니다»), 그대로면 행 권한이
 * 고치기만 막은 것(«권한이 없습니다»). 로그인한 사람의 세션 클라이언트로 부른다(RLS · 트리거가 다시 막는다).
 */
/** 0줄일 때만 — 같은 id · 범위로 다시 읽어 «없음 / 충돌 / 권한» 을 가린다 */
const whyNoRow = async (
  client: SupabaseClient<Database>,
  table: VersionedTable,
  id: string,
  expectedUpdatedAt: string,
  scope: Record<string, string>
): Promise<ActionResult<never>> => {
  let query = client
    .from(table)
    .select('updated_at')
    .eq('id' as never, id as never);
  for (const [k, v] of Object.entries(scope)) query = query.eq(k as never, v as never);
  const { data } = await query.maybeSingle();
  const now = (data as { updated_at: string } | null)?.updated_at;
  if (!now) return fail('NOT_FOUND');
  // 글자가 아니라 시각으로 — 같은 시각이 다른 표기(Z · +00:00, 소수 자릿수)로 올 수 있다
  const same = now === expectedUpdatedAt || Date.parse(now) === Date.parse(expectedUpdatedAt);
  return fail(same ? 'NO_PERMISSION' : 'CONFLICT');
};

export const updateVersioned = async <T extends VersionedTable>(
  client: SupabaseClient<Database>,
  table: T,
  id: string,
  expectedUpdatedAt: string,
  patch: Tables[T]['Update'],
  /** 같은 표를 나눠 쓰는 메뉴의 범위(주일광고 · 성복의 뜰의 feed) — 다른 메뉴의 글이면 0줄(충돌로 본다) */
  scope: Record<string, string> = {}
): Promise<ActionResult<{ updatedAt: string }>> => {
  let query = client
    .from(table)
    .update(patch as never)
    .eq('id' as never, id as never)
    .eq('updated_at' as never, expectedUpdatedAt as never);
  for (const [k, v] of Object.entries(scope)) query = query.eq(k as never, v as never);
  const { data, error } = await query.select('updated_at');
  if (error) return { ok: false, error: toActionError(error) };
  const row = (data as unknown as { updated_at: string }[] | null)?.[0];
  if (!row) return whyNoRow(client, table, id, expectedUpdatedAt, scope);
  return { ok: true, data: { updatedAt: row.updated_at }, message: '저장했습니다.' };
};
