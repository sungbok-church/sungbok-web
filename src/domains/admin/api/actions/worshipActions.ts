'use server';

import { WORSHIP_TAG } from '@/domains/home/api/homeTags';
import { toDbSlug } from '@/domains/next-generation/config/departmentSlug';
import { fail } from '@/shared/api/result';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { revalidatePath, updateTag } from 'next/cache';

import { type ActionResult, parseInput, toActionError } from '../../lib/actionResult';
import { toWorshipRpc, worshipSaveSchema } from '../../lib/input/worshipInput';
import { actionPermission, NO_PERMISSION } from '../server/adminContext.server';

// 예배 시간표 저장(2026-11-30) — 설정이라 저장하면 바로 공개된다. 무리(장년 · 부서 하나)를 통째로 DB 함수 하나로 바꾼다
// (save_worship — 하나라도 막히면 전부 되돌리고, 화면을 연 뒤 바뀌었으면 false). 권한은 «예배 시간표» 수정, 또는 부서 무리면
// «다음세대 부서» 수정(부서 담당자가 자기 부서 예배를 고친다). 부서 범위가 정해진 사람은 자기 부서 무리만 — DB(RLS)도 막지만
// 0줄이면 «저장했습니다» 로 보이므로 먼저 본다.

export const saveWorship = async (raw: unknown): Promise<ActionResult> => {
  const input = parseInput(worshipSaveSchema, raw);
  if (!input.ok) return input;
  const d = input.data;
  const allowed =
    (await actionPermission('worship', 'UPDATE')) ??
    (d.department ? await actionPermission('departments', 'UPDATE') : null);
  if (!allowed) return NO_PERMISSION;
  const supabase = await createSupabaseServerClient();
  const { data: limit } = await supabase.rpc('my_department_limit');
  const department = d.department ? toDbSlug(d.department) : null;
  if (limit && limit !== department) return NO_PERMISSION;

  const { rows, seen } = toWorshipRpc(d.rows, d.seen);
  const { data: saved, error } = await supabase.rpc('save_worship', {
    p_seen: seen,
    p_rows: rows,
    ...(department ? { p_department: department } : {}),
  });
  if (error) return { ok: false, error: toActionError(error) };
  if (!saved) return fail('CONFLICT');
  revalidatePath('/admin/worship', 'layout');
  // 부서 수정 화면도 그 부서의 예배 줄을 보여 준다
  revalidatePath('/admin/departments', 'layout');
  updateTag(WORSHIP_TAG);
  return { ok: true, message: '저장했습니다.' };
};
