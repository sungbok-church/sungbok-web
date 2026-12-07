'use server';

import { HOME_PAGE_TAG } from '@/domains/home/api/homeTags';
import { fail } from '@/shared/api/result';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { revalidatePath, updateTag } from 'next/cache';

import { type ActionResult } from '../../lib/actionResult';
import { homePageSaveSchema } from '../../lib/input/homePageInput';
import { keepFileList } from '../server/fileList.server';
import { permittedInput } from '../server/permittedInput.server';
import { updateVersioned } from '../server/versionedUpdate.server';

// 홈 화면 저장(2026-12-07 — DB home_page 한 줄: 표어 · 사진 띠 · 청년 예배 LP). 설정이라 저장하면 바로 공개된다. 사진 띠는
// 바뀌었을 때만 새 묶음에 적고(keepFileList), 비우면 묶음 없이(레포의 사진). 화면을 연 뒤 바뀌었으면 «충돌».

export const saveHomePage = async (raw: unknown): Promise<ActionResult<{ updatedAt: string }>> => {
  const input = await permittedInput('home', 'UPDATE', homePageSaveSchema, raw);
  if (!input.ok) return input;
  const v = input.data;
  const supabase = await createSupabaseServerClient();
  const { data: row } = await supabase.from('home_page').select('id, strip_list_id').maybeSingle();
  if (!row) return fail('NOT_FOUND');

  let stripListId: string | null = null;
  if (v.strip.length > 0) {
    const list = await keepFileList(supabase, 'home', v.strip, row.strip_list_id);
    if (!list.ok || !list.data) return list.ok ? fail('INTERNAL') : list;
    stripListId = list.data.listId;
  }

  const res = await updateVersioned(supabase, 'home_page', row.id, v.updatedAt, {
    motto_eyebrow: v.mottoEyebrow,
    motto_text: v.mottoText,
    motto_accent: v.mottoAccent,
    motto_verse: v.mottoVerse,
    strip_list_id: stripListId,
    youth_video_id: v.youthVideoId,
    youth_eyebrow: v.youthEyebrow,
    youth_title: v.youthTitle,
    youth_channel_label: v.youthChannel?.label ?? null,
    youth_channel_href: v.youthChannel?.href ?? null,
    youth_when: v.youthWhen,
  });
  if (res.ok) {
    revalidatePath('/admin/home');
    updateTag(HOME_PAGE_TAG);
  }
  return res;
};
