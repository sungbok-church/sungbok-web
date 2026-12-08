'use server';

import { ALBUMS_TAG } from '@/domains/news/api/newsTags';
import { fail } from '@/shared/api/result';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { revalidatePath, updateTag } from 'next/cache';
import { z } from 'zod';

import { type ActionResult, toActionError } from '../../lib/actionResult';
import { newId } from '../../lib/fileUpload';
import { albumCreateSchema, albumUpdateSchema } from '../../lib/input/albumInput';
import { permittedInput } from '../server/permittedInput.server';
import { contentStateActions } from '../server/contentStateActions.server';
import { copyFileList, keepFileList, writeFileList } from '../server/fileList.server';
import { updateVersioned } from '../server/versionedUpdate.server';

// 교회앨범의 Server Action(패키지 B3) — 주보와 같은 방식: 그림은 새 글 · 바뀐 저장일 때 새 묶음에 적고(writeFileList ·
// keepFileList) 앨범이 그 묶음을 가리키게 바꾼다. 공개 주소 번호(slug)는 DB 가 매긴다(새 글은 1000 부터). 저장하면 관리자 화면과 공개 앨범(태그)을 갱신한다.

const PATH = '/admin/album';
const idSchema = z.object({ id: z.uuid() });

const changed = () => {
  revalidatePath(PATH, 'layout');
  updateTag(ALBUMS_TAG);
};

export const createAlbum = async (raw: unknown): Promise<ActionResult<{ id: string }>> => {
  const input = await permittedInput('album', 'CREATE', albumCreateSchema, raw);
  if (!input.ok) return input;
  const { title, categoryId, images, status } = input.data;
  const supabase = await createSupabaseServerClient();
  const list = await writeFileList(supabase, 'album', images);
  if (!list.ok || !list.data) return list.ok ? fail('INTERNAL') : list;
  const id = newId();
  const { error } = await supabase.from('albums').insert({
    id,
    title,
    category_id: categoryId,
    images_list_id: list.data.listId,
    status,
  });
  if (error) return { ok: false, error: toActionError(error) };
  changed();
  return {
    ok: true,
    data: { id },
    message: status === 'PUBLISHED' ? '공개했습니다.' : '임시저장했습니다.',
  };
};

export const updateAlbum = async (raw: unknown): Promise<ActionResult<{ updatedAt: string }>> => {
  const input = await permittedInput('album', 'UPDATE', albumUpdateSchema, raw);
  if (!input.ok) return input;
  const { id, updatedAt, title, categoryId, images, status } = input.data;
  const supabase = await createSupabaseServerClient();
  // 그림이 그대로면 지금 묶음을 그대로 — 제목만 고친 저장마다 묶음 · 파일 줄 · 변경 이력이 쌓이지 않게
  const { data: current } = await supabase
    .from('albums')
    .select('images_list_id')
    .eq('id', id)
    .maybeSingle();
  const list = await keepFileList(supabase, 'album', images, current?.images_list_id ?? null);
  if (!list.ok || !list.data) return list.ok ? fail('INTERNAL') : list;
  const res = await updateVersioned(supabase, 'albums', id, updatedAt, {
    title,
    category_id: categoryId,
    images_list_id: list.data.listId,
    status,
  });
  if (!res.ok) return res;
  changed();
  return status === 'DRAFT' ? { ...res, message: '임시저장했습니다.' } : res;
};

/** 휴지통 · 복구 — «삭제» 권한, 완전 삭제 — «완전 삭제» 권한 · 휴지통에 든 것만(guard_content · RLS 도 막는다) */
const state = contentStateActions({
  table: 'albums',
  menuKey: 'album',
  adminPath: PATH,
  changed,
  duplicate: '같은 주소 번호의 앨범이 있어 복구할 수 없습니다.',
});

export const trashAlbum = async (raw: unknown) => state.trash(raw);
export const restoreAlbum = async (raw: unknown) => state.restore(raw);
export const purgeAlbum = async (raw: unknown) => state.purge(raw);

/** 복제해서 새로 쓰기 — 제목 · 분류 · 그림(같은 Storage 파일을 가리키는 새 묶음)을 복사한 임시저장 */
export const duplicateAlbum = async (raw: unknown): Promise<ActionResult<{ id: string }>> => {
  const input = await permittedInput('album', 'CREATE', idSchema, raw);
  if (!input.ok) return input;
  const supabase = await createSupabaseServerClient();
  const { data: source } = await supabase
    .from('albums')
    .select('title, category_id, images_list_id')
    .eq('id', input.data.id)
    // 휴지통에 든 글은 복제하지 않는다(화면도 휴지통에서는 [복제] 를 그리지 않는다)
    .is('deleted_at', null)
    .maybeSingle();
  if (!source) return fail('NOT_FOUND');
  const list = await copyFileList(supabase, source.images_list_id);
  if (!list.ok || !list.data) return list.ok ? fail('INTERNAL') : list;
  const id = newId();
  const { error } = await supabase.from('albums').insert({
    id,
    title: source.title,
    category_id: source.category_id,
    images_list_id: list.data.listId,
    status: 'DRAFT',
  });
  if (error) return { ok: false, error: toActionError(error) };
  revalidatePath(PATH, 'layout');
  return { ok: true, data: { id }, message: '복제했습니다.' };
};
