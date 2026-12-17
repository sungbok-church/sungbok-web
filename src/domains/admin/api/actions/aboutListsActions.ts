'use server';

import { HISTORY_TAG, STAFF_TAG, TRAINING_TAG } from '@/domains/about/api/aboutTags';
import { fail } from '@/shared/api/result';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { revalidatePath, updateTag } from 'next/cache';

import { type ActionResult } from '../../lib/actionResult';
import {
  historySaveSchema,
  historyToDb,
  staffSaveSchema,
  staffToDb,
  trainingSaveSchema,
} from '../../lib/input/aboutListsInput';
import { keepFileList } from '../server/fileList.server';
import { permittedInput } from '../server/permittedInput.server';
import { updateVersioned } from '../server/versionedUpdate.server';

// 섬기는 이들 · 양육·훈련 · 연혁 저장(2026-12-07 — DB staff_page · training_page 한 줄씩, 연혁 history_page 는 2026-12-17). 설정이라 저장하면 바로 공개된다.
// 섬기는 이들 · 연혁의 사진은 한 묶음 — 지금 묶음과 같으면 그대로(keepFileList), 사진이 하나도 없으면 묶음 없이. 화면을 연 뒤 바뀌었으면 «충돌».
// 직분은 공통코드 STAFF_ROLE 의 id — jsonb 라 DB 가 가리킴을 지키지 못해 여기서 있는 코드인지 본다(꺼진 코드는 된다 — 탭에 남아 있다).

export const saveStaff = async (raw: unknown): Promise<ActionResult<{ updatedAt: string }>> => {
  const input = await permittedInput('staff', 'UPDATE', staffSaveSchema, raw);
  if (!input.ok) return input;
  const supabase = await createSupabaseServerClient();
  const [{ data: row }, { data: codes, error: codesError }] = await Promise.all([
    supabase.from('staff_page').select('id, photos_list_id').maybeSingle(),
    supabase.from('codes').select('id').eq('group_key', 'STAFF_ROLE'),
  ]);
  if (!row) return fail('NOT_FOUND');
  if (codesError) return fail('INTERNAL');
  const roles = new Set((codes ?? []).map(c => c.id));
  if (input.data.members.some(m => !roles.has(m.roleId)))
    return fail('INVALID_INPUT', {
      detail: '없는 직분이 있습니다. 화면을 새로 고친 뒤 다시 저장해 주세요.',
    });

  const { files, members } = staffToDb(input.data.members);
  let photosListId: string | null = null;
  if (files.length > 0) {
    const list = await keepFileList(supabase, 'staff', files, row.photos_list_id);
    if (!list.ok || !list.data) return list.ok ? fail('INTERNAL') : list;
    photosListId = list.data.listId;
  }
  const res = await updateVersioned(supabase, 'staff_page', row.id, input.data.updatedAt, {
    photos_list_id: photosListId,
    members,
  });
  if (res.ok) {
    revalidatePath('/admin/staff');
    updateTag(STAFF_TAG);
  }
  return res;
};

export const saveTraining = async (raw: unknown): Promise<ActionResult<{ updatedAt: string }>> => {
  const input = await permittedInput('training', 'UPDATE', trainingSaveSchema, raw);
  if (!input.ok) return input;
  const supabase = await createSupabaseServerClient();
  const { data: row } = await supabase.from('training_page').select('id').maybeSingle();
  if (!row) return fail('NOT_FOUND');
  const res = await updateVersioned(supabase, 'training_page', row.id, input.data.updatedAt, {
    stages: input.data.stages,
  });
  if (res.ok) {
    revalidatePath('/admin/training');
    updateTag(TRAINING_TAG);
  }
  return res;
};

export const saveHistory = async (raw: unknown): Promise<ActionResult<{ updatedAt: string }>> => {
  const input = await permittedInput('history', 'UPDATE', historySaveSchema, raw);
  if (!input.ok) return input;
  const supabase = await createSupabaseServerClient();
  const { data: row } = await supabase
    .from('history_page')
    .select('id, photos_list_id')
    .maybeSingle();
  if (!row) return fail('NOT_FOUND');
  const { files, pages } = historyToDb(input.data.pages);
  let photosListId: string | null = null;
  if (files.length > 0) {
    const list = await keepFileList(supabase, 'history', files, row.photos_list_id);
    if (!list.ok || !list.data) return list.ok ? fail('INTERNAL') : list;
    photosListId = list.data.listId;
  }
  const res = await updateVersioned(supabase, 'history_page', row.id, input.data.updatedAt, {
    photos_list_id: photosListId,
    pages,
  });
  if (res.ok) {
    revalidatePath('/admin/history');
    updateTag(HISTORY_TAG);
  }
  return res;
};
