'use server';

import { PASTORS_TAG } from '@/domains/about/api/pastorsTag';
import { fail } from '@/shared/api/result';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { revalidatePath, updateTag } from 'next/cache';

import { type ActionResult } from '../../lib/actionResult';
import type { FileItem } from '../../lib/input/fileInput';
import { pastorRoleSchema, pastorSaveSchema } from '../../lib/input/pastorInput';
import { keepFileList } from '../server/fileList.server';
import { permittedInput } from '../server/permittedInput.server';
import { updateVersioned } from '../server/versionedUpdate.server';

// 원로 · 담임목사 저장(2026-12-07 — DB pastors 의 그 직분 줄). 설정이라 저장하면 바로 공개된다(교회소개 · 담임목사는 홈 «담임목사
// 인사» · 섬기는 이들 · 꼬리말도). 사진 · 서명은 바뀌었을 때만 새 묶음에 적고(keepFileList), 비우면 묶음 없이(레포의 그림).

export const savePastor = async (
  rawRole: unknown,
  raw: unknown
): Promise<ActionResult<{ updatedAt: string }>> => {
  const role = pastorRoleSchema.safeParse(rawRole);
  if (!role.success) return fail('NOT_FOUND');
  const input = await permittedInput('pastors', 'UPDATE', pastorSaveSchema, raw);
  if (!input.ok) return input;
  const v = input.data;
  const supabase = await createSupabaseServerClient();
  const { data: row } = await supabase
    .from('pastors')
    .select('id, photo_list_id, sign_list_id')
    .eq('role', role.data)
    .maybeSingle();
  if (!row) return fail('NOT_FOUND');

  /** 비우면 묶음 없이, 아니면 지금 묶음과 같을 때 그대로 */
  const listOf = async (files: FileItem[], current: string | null) => {
    if (files.length === 0) return { ok: true as const, id: null };
    const list = await keepFileList(supabase, 'pastors', files, current);
    if (!list.ok || !list.data)
      return { ok: false as const, res: list.ok ? fail('INTERNAL') : list };
    return { ok: true as const, id: list.data.listId };
  };
  const photo = await listOf(v.photo, row.photo_list_id);
  if (!photo.ok) return photo.res;
  const sign = await listOf(v.sign, row.sign_list_id);
  if (!sign.ok) return sign.res;

  const res = await updateVersioned(supabase, 'pastors', row.id, v.updatedAt, {
    name: v.name,
    salutation: v.salutation,
    headline: v.headline,
    greeting: v.greeting,
    photo_list_id: photo.id,
    sign_list_id: sign.id,
  });
  if (res.ok) {
    revalidatePath('/admin/pastors', 'layout');
    updateTag(PASTORS_TAG);
  }
  return res;
};
