'use server';

import { slugFromLabel, uniqueSlug } from '@/domains/admin/lib/input/slugFromLabel';
import { fail } from '@/shared/api/result';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { STAFF_TAG } from '@/domains/about/api/aboutTags';
import { ALBUMS_TAG } from '@/domains/news/api/newsTags';
import { DEPARTMENTS_TAG } from '@/domains/next-generation/api/departmentTags';
import { RESOURCES_TAG } from '@/domains/resources/api/resourceTags';
import { revalidatePath, updateTag } from 'next/cache';

import { type ActionResult, parseInput, toActionError } from '../../lib/actionResult';
import { NEWS_FEEDS } from '../../lib/newsFeed';
import { actionPermission, NO_PERMISSION } from '../server/adminContext.server';
import { permittedInput } from '../server/permittedInput.server';
import {
  categoryCreateSchema,
  codeCreateSchema,
  itemDeletableSchema,
  itemUpdateSchema,
} from '../../lib/input/itemInput';
import { addRowLast, deleteRow, saveRow, saveRowOrder } from '../server/rowActions.server';

// 분류 관리 · 코드(공통코드) 관리의 Server Action — 두 화면은 «묶음 안의 이름 목록» 으로 같다.
// 더하기만 조금 다르다: 분류는 영문 이름(slug), 코드는 코드 값(code)을 넣고, 코드는 잠긴 묶음에 더하지 않는다.
// 묶음(category_groups · code_groups)은 변경 파일로만 생긴다. 줄은 끈다(글 · 프로그램이 가리킨다) — 한 번도 쓰이지 않은 줄만
// 지운다(2026-11-30 사용자 결정 — DB 의 private.in_use · guard_* 가 판정, 시스템이 만든 줄 · 잠긴 묶음도 지우지 않는다).
// 고친 뒤에는 그 화면을 다시 그린다. 관리자 드롭다운 · 조건은 그릴 때마다 DB 를 읽으므로 지울 캐시가 없다(ADR 0023).
// 분류 이름은 공개 화면(앨범 분류 · 시트지 묶음 · 영상 분류)의 서버 캐시에도 들어가므로 그 태그도 지운다 — 드물게 고치니 한꺼번에.

const PUBLIC_TAGS = [
  ALBUMS_TAG,
  RESOURCES_TAG,
  NEWS_FEEDS.announcements.cacheTag,
  NEWS_FEEDS.garden.cacheTag,
];

const categories = {
  table: 'categories',
  menuKey: 'categories',
  // 분류는 각 화면의 [분류 편집] 창에서도 고친다(2026-11-30) — 그 화면이 새로 그려지게 관리자 전체를 다시 읽는다
  revalidate: () => {
    revalidatePath('/admin', 'layout');
    for (const tag of PUBLIC_TAGS) updateTag(tag);
  },
} as const;

const codes = {
  table: 'codes',
  menuKey: 'codes',
  // 직분(STAFF_ROLE) 이름 · 순서가 공개 부서 페이지(담당자)와 교회소개 › 섬기는 이들(직분 묶음)에 보인다
  // 직분은 다음세대 부서 화면의 [직분 편집] 창에서도 고친다 — 그 화면이 새로 그려지게 관리자 전체를 다시 읽는다
  revalidate: () => {
    revalidatePath('/admin', 'layout');
    updateTag(DEPARTMENTS_TAG);
    updateTag(STAFF_TAG);
  },
} as const;

/** 분류 더하기 — 묶음의 맨 뒤 순서로. */
export const createCategory = async (raw: unknown): Promise<ActionResult> => {
  const input = await permittedInput(categories.menuKey, 'CREATE', categoryCreateSchema, raw);
  if (!input.ok) return input;
  const { groupKey, label } = input.data;
  const supabase = await createSupabaseServerClient();
  // 영문 값을 비우면(각 화면의 [분류 편집] — 사람이 영문을 짓지 않는다) 이름을 로마자로 바꿔 정하고, 같은 묶음에 있으면 -2 …
  let slug = input.data.slug;
  if (!slug) {
    const { data: taken } = await supabase
      .from(categories.table)
      .select('slug')
      .eq('group_key', groupKey);
    slug = uniqueSlug(
      slugFromLabel(label),
      (taken ?? []).map(t => t.slug)
    );
  }
  return addRowLast(
    supabase,
    categories.table,
    { group_key: groupKey, slug, label },
    { message: '분류를 더했습니다.', revalidate: categories.revalidate }
  );
};

/**
 * 공통코드 더하기 — 묶음의 맨 뒤 순서로, 코드 값은 대문자. 잠긴 묶음(enum 과 같은 값)에는 더하지 않는다
 * (DB 의 guard_codes 도 막는다).
 */
export const createCode = async (raw: unknown): Promise<ActionResult> => {
  const input = await permittedInput(codes.menuKey, 'CREATE', codeCreateSchema, raw);
  if (!input.ok) return input;
  const { groupKey, label } = input.data;
  // 비우면 저절로(직분처럼 프로그램이 이름으로 가리키지 않는 값 — 사람이 영문을 짓지 않게). 같은 묶음에서 겹치면 DB 가 막는다
  const code = input.data.code ?? `C${Date.now().toString(36).toUpperCase()}`;
  const supabase = await createSupabaseServerClient();
  const { data: group } = await supabase
    .from('code_groups')
    .select('is_locked')
    .eq('key', groupKey)
    .maybeSingle();
  if (!group) return fail('NOT_FOUND');
  if (group.is_locked) return fail('LOCKED_CODE');
  return addRowLast(
    supabase,
    codes.table,
    { group_key: groupKey, code, label },
    { message: '코드를 더했습니다.', revalidate: codes.revalidate }
  );
};

/** 이름 · 사용 여부. */
export const updateCategory = async (raw: unknown) =>
  saveRow({ ...categories, schema: itemUpdateSchema }, raw);

/** 이름 · 사용 여부(잠긴 코드는 이름만 — 끄기는 DB 가 막는다). */
export const updateCode = async (raw: unknown) =>
  saveRow({ ...codes, schema: itemUpdateSchema }, raw);

/** 같은 묶음 안에서 끌어서 옮긴 순서를 한 번에. */
export const reorderCategories = async (raw: unknown) => saveRowOrder(categories, raw);

/** 같은 묶음 안에서 끌어서 옮긴 순서를 한 번에(잠긴 묶음도 순서는 바꾼다). */
export const reorderCodes = async (raw: unknown) => saveRowOrder(codes, raw);

/** 한 번도 쓰이지 않은 분류 지우기(글이 쓴 적 있으면 DB 가 막는다 — 끄기만). */
export const deleteCategory = async (raw: unknown) =>
  deleteRow(categories, raw, '분류를 지웠습니다.');

/** 한 번도 쓰이지 않은 코드 지우기(직분이 쓴 적 있거나 잠긴 묶음이면 DB 가 막는다 — 끄기만). */
export const deleteCode = async (raw: unknown) => deleteRow(codes, raw, '코드를 지웠습니다.');

/**
 * [○○ 편집] 창(ItemEditDialog)이 열릴 때 — 받은 줄 중 지울 수 있는 것(권한 + 한 번도 쓰이지 않음 — DB 의 deletable 이 판정).
 * 목록 화면을 그릴 때마다 묻지 않게 창이 열릴 때 · 창 안에서 고친 뒤에만 부른다. 그 종류(분류 · 코드)의 삭제 권한으로.
 */
export const readDeletableItems = async (raw: unknown): Promise<ActionResult<string[]>> => {
  const input = parseInput(itemDeletableSchema, raw);
  if (!input.ok) return input;
  const { kind, ids } = input.data;
  if (!(await actionPermission(kind, 'DELETE'))) return NO_PERMISSION;
  if (ids.length === 0) return { ok: true, data: [] };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('deletable', { p_table: kind, p_ids: ids });
  if (error) return { ok: false, error: toActionError(error) };
  return { ok: true, data: data ?? [] };
};
