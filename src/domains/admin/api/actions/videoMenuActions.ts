'use server';

import { videoPageTag } from '@/domains/worship-video/api/videoTags';
import { fail } from '@/shared/api/result';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { SITE_MENU_TAG } from '@/shared/config/siteMenu';
import { revalidatePath, updateTag } from 'next/cache';
import { z } from 'zod';

import { type ActionResult, parseInput, toActionError } from '../../lib/actionResult';
import { videoMenuSaveSchema } from '../../lib/input/videoMenuInput';
import { actionPermission, NO_PERMISSION } from '../server/adminContext.server';

// 메뉴 관리 › 분류 — 영상 분류 더하기 · 고치기(이름 · 영문 주소) · 지우기(ADR 0034). 권한은 «메뉴 관리» 수정(켜기 · 끄기는
// 지금처럼 «전체 관리» 만 — 메뉴 줄 화면). 카테고리 · 재생목록은 «예배 영상» 화면(worshipVideoActions). 저장하면 공개 메뉴 ·
// 그 분류의 영상 목록 캐시를 지운다.

const refresh = (slug: string) => {
  revalidatePath('/admin', 'layout');
  updateTag(SITE_MENU_TAG);
  updateTag(videoPageTag(slug));
};

export const saveVideoMenu = async (raw: unknown): Promise<ActionResult<{ id: string }>> => {
  const input = parseInput(videoMenuSaveSchema, raw);
  if (!input.ok) return input;
  if (!(await actionPermission('menus', 'UPDATE'))) return NO_PERMISSION;
  const d = input.data;
  const supabase = await createSupabaseServerClient();
  const { data: id, error } = await supabase.rpc('save_video_menu', {
    // 새 분류는 null — DB 는 받지만 만든 타입이 null 을 모른다
    p_id: d.id as string,
    p_seen: d.seen as string,
    p_parent: d.parent,
    p_slug: d.slug,
    p_label: d.label,
  });
  if (error) return { ok: false, error: toActionError(error) };
  if (!id) return fail('CONFLICT');
  // 페이지 이름은 저장된 줄에서 — 고칠 때 DB 는 보낸 영문 주소를 쓰지 않는다(주소는 만든 뒤 고정). 보낸 값을 믿으면
  // 조작한 요청이 다른 분류의 캐시를 지우게 된다(2026-12-03 리뷰)
  const { data: saved } = await supabase.from('menus').select('path').eq('id', id).maybeSingle();
  const slug = saved?.path?.split('/').at(-1);
  if (!slug) return fail('CONFLICT');
  refresh(slug);
  return { ok: true, data: { id }, message: '저장했습니다.' };
};

const deleteSchema = z.object({ id: z.uuid(), updatedAt: z.string().min(1) });

/** 영상 분류 지우기 — 받아 둔 영상 줄도 함께(DB forget_video_menu). 잠긴 분류 · 코드로 만든 페이지는 DB 가 막는다 */
export const deleteVideoMenu = async (raw: unknown): Promise<ActionResult> => {
  const input = parseInput(deleteSchema, raw);
  if (!input.ok) return input;
  if (!(await actionPermission('menus', 'UPDATE'))) return NO_PERMISSION;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('menus')
    .delete()
    .eq('id', input.data.id)
    .eq('updated_at', input.data.updatedAt)
    .select('path');
  if (error) return { ok: false, error: toActionError(error) };
  // 0줄 — 그사이 누가 고쳤거나(수정 시각) 지울 수 없는 분류(행 권한이 거른다)
  const path = data?.[0]?.path;
  if (!path) return fail('CONFLICT');
  refresh(path.split('/').at(-1) ?? '');
  return { ok: true, message: '지웠습니다.' };
};
