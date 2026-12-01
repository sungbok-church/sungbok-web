'use server';

import { BRAND_TAG } from '@/shared/api/brand';
import { fail } from '@/shared/api/result';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { revalidatePath, updateTag } from 'next/cache';

import { type ActionResult, parseInput } from '../../lib/actionResult';
import type { FileItem } from '../../lib/input/fileInput';
import { brandSaveSchema } from '../../lib/input/brandInput';
import { actionPermission, NO_PERMISSION } from '../server/adminContext.server';
import { keepFileList } from '../server/fileList.server';
import { updateVersioned } from '../server/versionedUpdate.server';

// 로고 · 파비콘 저장(2026-12-01) — 설정이라 저장하면 바로 공개된다(홈페이지 머리 · 관리자 왼쪽 위 · 로그인 · 파비콘). 그림은
// 바뀌었을 때만 새 묶음에 적고(keepFileList), 비운 칸은 묶음 없이 비운다(지금 모습). 화면을 연 뒤 바뀌었으면 «충돌».

export const saveBrand = async (raw: unknown): Promise<ActionResult<{ updatedAt: string }>> => {
  if (!(await actionPermission('brand', 'UPDATE'))) return NO_PERMISSION;
  const input = parseInput(brandSaveSchema, raw);
  if (!input.ok) return input;
  const { logo, showName, faviconFrom, favicon, updatedAt } = input.data;
  const supabase = await createSupabaseServerClient();
  const { data: row } = await supabase
    .from('site_brand')
    .select('id, logo_list_id, favicon_list_id')
    .maybeSingle();
  if (!row) return fail('NOT_FOUND');

  const listOf = async (items: FileItem[], current: string | null) => {
    if (items.length === 0) return { ok: true as const, listId: null };
    const list = await keepFileList(supabase, 'brand', items, current);
    return list.ok && list.data
      ? { ok: true as const, listId: list.data.listId }
      : { ok: false as const, list };
  };
  const logoList = await listOf(logo, row.logo_list_id);
  if (!logoList.ok) return logoList.list.ok ? fail('INTERNAL') : logoList.list;
  const faviconList = await listOf(favicon, row.favicon_list_id);
  if (!faviconList.ok) return faviconList.list.ok ? fail('INTERNAL') : faviconList.list;

  const res = await updateVersioned(supabase, 'site_brand', row.id, updatedAt, {
    logo_list_id: logoList.listId,
    show_name: showName,
    favicon_from: faviconFrom,
    favicon_list_id: faviconList.listId,
  });
  if (res.ok) {
    // 왼쪽 메뉴 머리의 로고가 모든 관리자 화면에 있다 — 관리자 틀 전체를 새로
    revalidatePath('/admin', 'layout');
    updateTag(BRAND_TAG);
  }
  return res;
};
