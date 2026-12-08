'use server';

import { HOME_HERO_TAG } from '@/domains/home/api/homeTags';
import { fail } from '@/shared/api/result';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { revalidatePath, updateTag } from 'next/cache';
import { z } from 'zod';

import { type ActionResult, parseInput, toActionError } from '../../lib/actionResult';
import { newId } from '../../lib/fileUpload';
import { homeHeroSaveSchema } from '../../lib/input/homeHeroInput';
import { actionPermission, NO_PERMISSION } from '../server/adminContext.server';
import { permittedInput } from '../server/permittedInput.server';
import { copyFileList, keepFileList, writeFileList } from '../server/fileList.server';
import { updateVersioned } from '../server/versionedUpdate.server';

// 홈 히어로(설계 6.12) — 여러 모습을 만들어 두고 하나만 홈에 보인다(2026-12-01 사용자 — 시안 B). «기본» 은 늘 하나이고 기간이
// 없다. 기간을 정한 모습은 그 기간에만 저절로 보인다(공개 홈이 고른다 — pickHomeHero). 설정이라 저장하면 바로 공개된다.
// 한 모습 = 종류 · 대표 사진 · 유튜브. LP 는 홈 화면(homePageActions)으로 옮겼다. 대표 사진은 바뀌었을 때만 새 묶음.

const PATH = '/admin/home-hero';
const idSchema = z.uuid();
type Input = z.output<typeof homeHeroSaveSchema>;

const changed = () => {
  revalidatePath(PATH, 'layout');
  updateTag(HOME_HERO_TAG);
};

/** 입력 → DB 칸(대표 사진 묶음 · «기본» 은 부르는 쪽이 정한다) */
const toColumns = (v: Input) => ({
  name: v.name,
  show_from: v.showFrom,
  show_until: v.showUntil,
  kind: v.kind,
  youtube_video_id: v.videoId,
});

/** 한 모습 고치기 — 화면을 연 뒤 바뀌었으면 «충돌». «기본» 에는 기간을 저장하지 않는다 */
export const saveHomeHero = async (
  rawId: unknown,
  raw: unknown
): Promise<ActionResult<{ updatedAt: string }>> => {
  if (!(await actionPermission('home-hero', 'UPDATE'))) return NO_PERMISSION;
  const id = idSchema.safeParse(rawId);
  if (!id.success) return fail('NOT_FOUND');
  const input = parseInput(homeHeroSaveSchema, raw);
  if (!input.ok) return input;
  // 고치기는 화면을 연 때의 수정 시각이 꼭 있어야 한다(빈 값은 새로 만들기에만)
  if (!input.data.updatedAt) return fail('CONFLICT');
  const supabase = await createSupabaseServerClient();
  const { data: row } = await supabase
    .from('home_hero')
    .select('id, is_default, photo_list_id')
    .eq('id', id.data)
    .maybeSingle();
  if (!row) return fail('NOT_FOUND');
  // 사진을 그대로 두면 지금 묶음을 그대로(이력에 «사진» 이 바뀐 것으로 남지 않게)
  const list = await keepFileList(supabase, 'home-hero', input.data.photo, row.photo_list_id);
  if (!list.ok || !list.data) return list.ok ? fail('INTERNAL') : list;
  const res = await updateVersioned(supabase, 'home_hero', row.id, input.data.updatedAt, {
    ...toColumns(input.data),
    ...(row.is_default ? { show_from: null, show_until: null } : {}),
    photo_list_id: list.data.listId,
  });
  if (res.ok) changed();
  return res;
};

/** 새 모습 — «기본» 이 아닌 채로(홈에 보이려면 기간을 정하거나 «기본으로 정하기») */
export const createHomeHero = async (raw: unknown): Promise<ActionResult<{ id: string }>> => {
  const input = await permittedInput('home-hero', 'CREATE', homeHeroSaveSchema, raw);
  if (!input.ok) return input;
  const supabase = await createSupabaseServerClient();
  const list = await writeFileList(supabase, 'home-hero', input.data.photo);
  if (!list.ok || !list.data) return list.ok ? fail('INTERNAL') : list;
  // id 를 여기서 만든다 — 넣는 문장 안에서 돌려받으면 읽기 규칙이 새 줄을 못 본다(주보와 같다)
  const id = newId();
  const { error } = await supabase
    .from('home_hero')
    .insert({ id, ...toColumns(input.data), photo_list_id: list.data.listId });
  if (error) return { ok: false, error: toActionError(error) };
  changed();
  return { ok: true, data: { id }, message: '만들었습니다.' };
};

/** «기본으로 정하기» — 이 모습을 «기본» 으로(앞 «기본» 은 내려간다, 기간은 지운다) */
export const setHomeHeroDefault = async (rawId: unknown): Promise<ActionResult> => {
  if (!(await actionPermission('home-hero', 'UPDATE'))) return NO_PERMISSION;
  const id = idSchema.safeParse(rawId);
  if (!id.success) return fail('NOT_FOUND');
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('set_home_hero_default', { p_id: id.data });
  if (error) return { ok: false, error: toActionError(error) };
  if (!data) return fail('NOT_FOUND');
  changed();
  // «기본» 이 바뀐 것 — 지금 기간이 걸린 모습이 있으면 홈은 그 기간이 끝난 뒤 이 모습이 된다
  return { ok: true, message: '기본 모습을 바꿨습니다.' };
};

/** 지우기의 «충돌» — 기본 문구(«다시 저장해 주세요»)는 저장 뒤에 맞는 말이라 따로 */
const DELETE_CONFLICT = '다른 사람이 먼저 고쳤거나 지웠습니다. 새로고침한 뒤 다시 확인해 주세요.';

/**
 * 지우기 — «기본» 은 지울 수 없다(DB 도 막는다 — 0줄이면 «없음» 으로 보이므로 먼저 본다).
 * 화면을 연 때의 수정 시각(updatedAt)으로만 지운다 — 그사이 누가 고친 모습을 모르고 지우지 않게(0줄이면 «충돌»).
 */
export const deleteHomeHero = async (
  rawId: unknown,
  rawUpdatedAt: unknown
): Promise<ActionResult> => {
  if (!(await actionPermission('home-hero', 'DELETE'))) return NO_PERMISSION;
  const id = idSchema.safeParse(rawId);
  if (!id.success) return fail('NOT_FOUND');
  const updatedAt = z.string().min(1).safeParse(rawUpdatedAt);
  if (!updatedAt.success) return fail('CONFLICT', { detail: DELETE_CONFLICT });
  const supabase = await createSupabaseServerClient();
  const { data: row } = await supabase
    .from('home_hero')
    .select('id, is_default')
    .eq('id', id.data)
    .maybeSingle();
  if (!row) return fail('NOT_FOUND');
  if (row.is_default)
    return fail('NOT_ALLOWED', {
      detail: '기본 모습은 지울 수 없습니다. 다른 모습을 «기본으로 정하기» 한 뒤 지워 주세요.',
    });
  const { data, error } = await supabase
    .from('home_hero')
    .delete()
    .eq('id', id.data)
    .eq('updated_at', updatedAt.data)
    .select('id');
  if (error) return { ok: false, error: toActionError(error) };
  // 방금 본 줄이 0줄 — 그사이 누가 고쳤다(또는 지웠다)
  if (!data || data.length === 0) return fail('CONFLICT', { detail: DELETE_CONFLICT });
  changed();
  return { ok: true, message: '지웠습니다.' };
};

/** 복제 — 같은 사진(묶음 복사) · 같은 값으로 «○○ (복사)», 기간 없이 · «기본» 아니게 */
export const duplicateHomeHero = async (rawId: unknown): Promise<ActionResult<{ id: string }>> => {
  if (!(await actionPermission('home-hero', 'CREATE'))) return NO_PERMISSION;
  const id = idSchema.safeParse(rawId);
  if (!id.success) return fail('NOT_FOUND');
  const supabase = await createSupabaseServerClient();
  const { data: source } = await supabase
    .from('home_hero')
    .select('name, kind, photo_list_id, youtube_video_id')
    .eq('id', id.data)
    .maybeSingle();
  if (!source) return fail('NOT_FOUND');
  const list = await copyFileList(supabase, source.photo_list_id);
  if (!list.ok || !list.data) return list.ok ? fail('INTERNAL') : list;
  const copyId = newId();
  const { error } = await supabase.from('home_hero').insert({
    ...source,
    id: copyId,
    name: `${source.name} (복사)`.slice(0, 40),
    photo_list_id: list.data.listId,
    show_from: null,
    show_until: null,
  });
  if (error) return { ok: false, error: toActionError(error) };
  changed();
  return { ok: true, data: { id: copyId }, message: '복제했습니다.' };
};
