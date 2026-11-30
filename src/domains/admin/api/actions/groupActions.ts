'use server';

import { fail } from '@/shared/api/result';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { revalidatePath } from 'next/cache';

import { type ActionResult, parseInput, toActionError } from '../../lib/actionResult';
import { NO_PERMISSION } from '../server/adminContext.server';
import { actionFullAdmin } from '../server/myGroups.server';
import type { Permission } from '../../lib/adminNav';
import { groupCreateSchema, groupSaveSchema, groupUpdateSchema } from '../../lib/input/groupInput';
import { deleteRowById, idSchema } from '../server/rowActions.server';
import { updateVersioned } from '../server/versionedUpdate.server';

const LIST = '/admin/groups';

// 권한 표는 DB 함수에 «메뉴key:기능» 목록으로 보낸다
const toKeys = (permissions: Permission[]) => permissions.map(p => `${p.menuKey}:${p.action}`);

/** 그룹 이름이 이미 있을 때 — 이름 칸의 문장(화면이 그 칸에 달고, 새 그룹이면 첫 단계를 연다) */
const NAME_TAKEN = fail('DUPLICATE', { fields: { name: ['이미 있는 그룹 이름입니다.'] } });

/** DB 오류 → 결과. groups.name 의 유일 제약이면 이름 칸의 문장으로 */
const groupError = (error: { code?: string; message?: string } | null) =>
  error?.code === '23505' && error.message?.includes('groups_name_key')
    ? NAME_TAKEN
    : { ok: false as const, error: toActionError(error) };

/** 모르는 메뉴 key 가 있으면 NOT_FOUND — DB 함수는 모르는 key 를 조용히 건너뛰므로 먼저 거른다 */
const unknownMenu = async (
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  permissions: Permission[]
) => {
  if (permissions.length === 0) return null;
  const { data, error } = await supabase.from('menus').select('key').eq('area', 'ADMIN');
  if (error) return { ok: false as const, error: toActionError(error) };
  const keys = new Set((data ?? []).map(m => m.key));
  return permissions.every(p => keys.has(p.menuKey)) ? null : fail('NOT_FOUND');
};

// 그룹을 만들고 고치는 것(이름 · 설명 · 권한 표 · 끄기 · 켜기)은 «전체 관리» 만 한다(설계 6.4 — DB 의 guard_groups ·
// guard_group_permissions 가 같은 조건으로 막는다). 아니면 DB 를 부르지 않고 «권한이 없습니다».

/**
 * 같은 이름의 그룹이 있는지 — 새 그룹의 «다음» 에서 먼저 본다(권한 표까지 고른 뒤에야 알게 되지 않게).
 * 만들 때 DB 의 유일 제약이 다시 막는다(그사이 다른 사람이 먼저 만든 경우 — groupError).
 */
export const checkGroupName = async (raw: unknown): Promise<ActionResult> => {
  if (!(await actionFullAdmin('groups', 'CREATE'))) return NO_PERMISSION;
  const input = parseInput(groupCreateSchema.pick({ name: true }), raw);
  if (!input.ok) return input;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('groups')
    .select('id')
    .eq('name', input.data.name)
    .limit(1);
  if (error) return { ok: false, error: toActionError(error) };
  return data.length > 0 ? NAME_TAKEN : { ok: true };
};

/**
 * 그룹 만들기 — 처음 권한 표를 함께, 한 트랜잭션으로(create_group). 권한이 하나라도 막히면 그룹도 만들지 않는다.
 * key · 시스템 여부는 화면에서 정하지 않는다.
 */
export const createGroup = async (raw: unknown): Promise<ActionResult<{ id: string }>> => {
  if (!(await actionFullAdmin('groups', 'CREATE'))) return NO_PERMISSION;
  const input = parseInput(groupCreateSchema, raw);
  if (!input.ok) return input;
  const { name, description, permissions } = input.data;
  const supabase = await createSupabaseServerClient();
  const unknown = await unknownMenu(supabase, permissions);
  if (unknown) return unknown;
  const { data, error } = await supabase.rpc('create_group', {
    p_name: name,
    p_description: description as string, // 생성 타입은 null 을 모르지만 SQL 은 받는다
    p_permissions: toKeys(permissions),
  });
  if (error || !data) return groupError(error);
  revalidatePath(LIST);
  return { ok: true, data: { id: data }, message: '그룹을 만들었습니다.' };
};

/**
 * 그룹 고치기 — 이름 · 설명 · 사용 여부와 권한 표를 한 번에(save_group). 화면을 연 뒤 다른 사람이 그룹이나 권한 표를
 * 바꿨으면 저장하지 않는다(CONFLICT).
 */
export const saveGroup = async (raw: unknown): Promise<ActionResult<{ updatedAt: string }>> => {
  if (!(await actionFullAdmin('groups', 'UPDATE'))) return NO_PERMISSION;
  const input = parseInput(groupSaveSchema, raw);
  if (!input.ok) return input;
  const { id, updatedAt, name, description, isActive, permissions, seenPermissions } = input.data;
  const supabase = await createSupabaseServerClient();
  const unknown = await unknownMenu(supabase, permissions ?? []);
  if (unknown) return unknown;
  const { data, error } = await supabase.rpc('save_group', {
    p_id: id,
    p_updated_at: updatedAt,
    p_name: name,
    p_description: description as string, // 생성 타입은 null 을 모르지만 SQL 은 받는다
    p_is_active: isActive,
    // 권한 표가 없으면 null — 권한은 그대로(«전체 관리»)
    p_permissions: (permissions ? toKeys(permissions) : null) as string[],
    p_seen_permissions: (seenPermissions ? toKeys(seenPermissions) : null) as string[],
  });
  if (error) return groupError(error);
  if (!data) return fail('CONFLICT');
  revalidatePath(LIST);
  revalidatePath(`${LIST}/${id}`);
  return { ok: true, data: { updatedAt: data }, message: '저장했습니다.' };
};

/** 이름 · 설명 · 사용 여부(상세의 끄기 · 켜기) */
export const updateGroup = async (raw: unknown): Promise<ActionResult<{ updatedAt: string }>> => {
  if (!(await actionFullAdmin('groups', 'UPDATE'))) return NO_PERMISSION;
  const input = parseInput(groupUpdateSchema, raw);
  if (!input.ok) return input;
  const { id, updatedAt, name, description, isActive } = input.data;
  const supabase = await createSupabaseServerClient();
  const result = await updateVersioned(supabase, 'groups', id, updatedAt, {
    name,
    description,
    is_active: isActive,
  });
  if (result.ok) {
    revalidatePath(LIST);
    revalidatePath(`${LIST}/${id}`);
  }
  return result;
};

/**
 * 그룹 지우기 — «전체 관리» 만, 한 번도 쓰이지 않은 그룹만(구성원이 있거나 있었던 · 시스템이 만든 그룹은 DB 의 guard_groups 가 막는다
 * — 끄기만, 2026-11-30 사용자 결정). 권한 표는 함께 지워진다.
 */
export const deleteGroup = async (raw: unknown): Promise<ActionResult> => {
  if (!(await actionFullAdmin('groups', 'DELETE'))) return NO_PERMISSION;
  const input = idSchema.safeParse(raw);
  if (!input.success) return fail('NOT_FOUND');
  const supabase = await createSupabaseServerClient();
  const result = await deleteRowById(supabase, 'groups', input.data.id);
  if (!result.ok) return result;
  revalidatePath(LIST);
  return { ok: true, message: '그룹을 지웠습니다.' };
};
