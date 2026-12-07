'use server';

import { NEWCOMER_GUIDE_TAG } from '@/domains/home/api/homeTags';
import { fail } from '@/shared/api/result';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { revalidatePath, updateTag } from 'next/cache';

import { type ActionResult } from '../../lib/actionResult';
import { newcomerGuideSaveSchema } from '../../lib/input/newcomerGuideInput';
import { keepFileList } from '../server/fileList.server';
import { permittedInput } from '../server/permittedInput.server';
import { updateVersioned } from '../server/versionedUpdate.server';

// 새가족 안내 저장(2026-12-07 — DB newcomer_guide 한 줄: 홈 «처음 오신 분께» · 등록·문의 창 «새가족 과정 안내»). 설정이라
// 저장하면 바로 공개된다. 배경 사진은 바뀌었을 때만 새 묶음에 적고(keepFileList), 비우면 묶음 없이(레포의 사진).
// 화면을 연 뒤 바뀌었으면 «충돌».

export const saveNewcomerGuide = async (
  raw: unknown
): Promise<ActionResult<{ updatedAt: string }>> => {
  const input = await permittedInput('newcomer-guide', 'UPDATE', newcomerGuideSaveSchema, raw);
  if (!input.ok) return input;
  const v = input.data;
  const supabase = await createSupabaseServerClient();
  const { data: row } = await supabase
    .from('newcomer_guide')
    .select('id, bg_list_id')
    .maybeSingle();
  if (!row) return fail('NOT_FOUND');

  let bgListId: string | null = null;
  if (v.bg.length > 0) {
    const list = await keepFileList(supabase, 'newcomer-guide', v.bg, row.bg_list_id);
    if (!list.ok || !list.data) return list.ok ? fail('INTERNAL') : list;
    bgListId = list.data.listId;
  }

  const res = await updateVersioned(supabase, 'newcomer_guide', row.id, v.updatedAt, {
    bg_list_id: bgListId,
    eyebrow: v.eyebrow,
    heading: v.heading,
    lead: v.lead,
    steps: v.steps,
    weeks: v.weeks,
  });
  if (res.ok) {
    revalidatePath('/admin/newcomer-guide');
    updateTag(NEWCOMER_GUIDE_TAG);
  }
  return res;
};
