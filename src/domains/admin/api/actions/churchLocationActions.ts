'use server';

import { CHURCH_LOCATION_TAG } from '@/shared/api/churchLocation';
import { fail } from '@/shared/api/result';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { revalidatePath, updateTag } from 'next/cache';

import { type ActionResult } from '../../lib/actionResult';
import { churchLocationSaveSchema } from '../../lib/input/churchLocationInput';
import { permittedInput } from '../server/permittedInput.server';
import { updateVersioned } from '../server/versionedUpdate.server';

// 찾아오시는 길 저장(2026-12-07 — DB church_location 한 줄). 설정이라 저장하면 바로 공개된다(찾아오시는 길 페이지 · 꼬리말 ·
// 홈 «처음 오신 분께» · 새가족 등록 창). 화면을 연 뒤 바뀌었으면 «충돌».

export const saveChurchLocation = async (
  raw: unknown
): Promise<ActionResult<{ updatedAt: string }>> => {
  const input = await permittedInput('location', 'UPDATE', churchLocationSaveSchema, raw);
  if (!input.ok) return input;
  const v = input.data;
  const supabase = await createSupabaseServerClient();
  const { data: row } = await supabase.from('church_location').select('id').maybeSingle();
  if (!row) return fail('NOT_FOUND');

  const res = await updateVersioned(supabase, 'church_location', row.id, v.updatedAt, {
    address: v.address,
    address_detail: v.addressDetail,
    phone: v.phone,
    phone_hours: v.phoneHours,
    fax: v.fax,
    email: v.email,
    parking: v.parking,
    transit: v.transit,
  });
  if (res.ok) {
    revalidatePath('/admin/location');
    updateTag(CHURCH_LOCATION_TAG);
  }
  return res;
};
