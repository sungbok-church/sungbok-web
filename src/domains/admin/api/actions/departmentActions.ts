'use server';

import { WORSHIP_TAG } from '@/domains/home/api/homeTags';
import { DEPARTMENTS_TAG } from '@/domains/next-generation/api/departmentTags';
import { toDbSlug } from '@/domains/next-generation/config/departmentSlug';
import { fail } from '@/shared/api/result';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { revalidatePath, updateTag } from 'next/cache';

import { type ActionResult, toActionError } from '../../lib/actionResult';
import { departmentSaveSchema } from '../../lib/input/departmentInput';
import { toWorshipRpc } from '../../lib/input/worshipInput';
import { NO_PERMISSION } from '../server/adminContext.server';
import { permittedInput } from '../server/permittedInput.server';
import { keepFileList, menuIdOnce } from '../server/fileList.server';

// 다음세대 부서 저장(패키지 C1, 설계 6.13) — 글이 아니라 설정이라 저장하면 바로 공개된다(휴지통 · 임시저장 없음).
// 사진 · 담당자 사진은 바뀌었을 때만 새 묶음에 적고(keepFileList), 부서 칸 · 담당자는 DB 함수 하나로 한 번에 바꾼다
// (save_department — 하나라도 막히면 전부 되돌리고, 화면을 연 뒤 바뀌었으면 null). 담당 부서가 정해진 사람은 그 부서만.
// 그 부서의 예배 줄(예배 시간표)도 같은 저장에서 바꾼다(2026-11-30 — 부서 담당자가 자기 예배 시간을 고친다).

export const saveDepartment = async (
  raw: unknown
): Promise<ActionResult<{ updatedAt: string }>> => {
  const input = await permittedInput('departments', 'UPDATE', departmentSaveSchema, raw);
  if (!input.ok) return input;
  const d = input.data;
  const supabase = await createSupabaseServerClient();
  // DB 도 막지만(RLS) 0줄이면 «충돌» 로 보이므로, 묶음을 만들기 전에 범위를 먼저 본다
  const { data: limit } = await supabase.rpc('my_department_limit');
  if (limit && limit !== toDbSlug(d.slug)) return NO_PERMISSION;

  // 사진을 그대로 둔 묶음은 그대로 쓴다(이력에 «사진» 이 바뀐 것으로 남지 않게) — 지금 묶음을 읽지 못하면 새로 만든다
  const { data: current } = await supabase
    .from('departments')
    .select('photos_list_id, department_staff(id, photo_list_id)')
    .eq('slug', toDbSlug(d.slug))
    .maybeSingle();
  const staffLists = new Map(
    (current?.department_staff ?? []).map(s => [s.id, s.photo_list_id] as const)
  );
  // 묶음마다 메뉴를 다시 읽지 않게 한 번만 찾고(menuIdOnce), 서로 상관없는 묶음들은 함께 쓴다
  const menu = menuIdOnce(supabase, 'departments');
  const [photos, ...staffPhotos] = await Promise.all([
    keepFileList(supabase, menu, d.photos, current?.photos_list_id ?? null),
    ...d.staff.map(s =>
      s.photo.length > 0
        ? keepFileList(supabase, menu, s.photo, (s.id && staffLists.get(s.id)) || null)
        : null
    ),
  ]);
  if (!photos.ok || !photos.data) return photos.ok ? fail('INTERNAL') : photos;
  const staff = [];
  for (const [i, s] of d.staff.entries()) {
    const list = staffPhotos[i];
    if (list && (!list.ok || !list.data)) return list.ok ? fail('INTERNAL') : list;
    staff.push({
      id: s.id,
      name: s.name,
      role_id: s.roleId,
      greeting: s.greeting,
      photo_list_id: list?.data?.listId ?? null,
    });
  }

  const worship = d.worship && toWorshipRpc(d.worship.rows, d.worship.seen);
  const { data: saved, error } = await supabase.rpc('save_department', {
    p_slug: toDbSlug(d.slug),
    p_updated_at: d.updatedAt,
    p_ages: d.ages,
    p_tagline: d.tagline,
    p_intro: d.intro,
    p_extra: d.extra,
    p_photos_list_id: photos.data.listId,
    p_staff: staff,
    // 그 부서의 예배 줄(예배 시간표)도 함께 — 넘기지 않으면 그대로
    ...(worship ? { p_worship: worship.rows, p_worship_seen: worship.seen } : {}),
  });
  if (error) return { ok: false, error: toActionError(error) };
  if (!saved) return fail('CONFLICT');
  revalidatePath('/admin/departments', 'layout');
  updateTag(DEPARTMENTS_TAG);
  if (d.worship) {
    updateTag(WORSHIP_TAG);
    revalidatePath('/admin/worship', 'layout');
  }
  return { ok: true, data: { updatedAt: saved }, message: '저장했습니다.' };
};
