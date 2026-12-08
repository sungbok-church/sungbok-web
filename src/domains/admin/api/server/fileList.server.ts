import 'server-only';

import { fail } from '@/shared/api/result';
import type { Database } from '@/shared/api/supabase/database.types';
import type { SupabaseClient } from '@supabase/supabase-js';

import { type ActionResult, toActionError } from '../../lib/actionResult';
import { MEDIA_BUCKET, newId } from '../../lib/fileUpload';
import type { ContentMenu, FileItem } from '../../lib/input/fileInput';

// 글의 파일 묶음 쓰기(설계 6.8) — 저장할 때마다 **새 묶음**을 만들어 파일 줄을 주어진 순서로 한 번에 적는다.
// 글은 저장이 끝날 때 새 묶음을 가리키게 바뀐다 — 저장 전에는 공개 화면이 바뀌지 않고, 다시 시도해도 안전하다.
// 앞 묶음은 주인 없는 묶음이 되어 예약 작업이 지운다(Storage 파일은 가리키는 줄이 하나도 없을 때만).
// 로그인한 사람의 세션으로 쓴다 — 새 묶음은 주인이 없으므로 그 메뉴의 등록 · 수정 권한이면 된다(can_write_list).

type Client = SupabaseClient<Database>;

/** 묶음 주인 메뉴의 id 찾기 — 한 저장에서 묶음을 여럿 쓸 때 메뉴를 한 번만 읽게(menuIdOnce) */
export type MenuIdLookup = () => Promise<string | null>;

/**
 * 관리자 메뉴 id 를 처음 부를 때 한 번만 읽고 그 답을 같이 쓴다(동시에 불러도 한 번). 한 저장 안에서만 쓴다 —
 * 다음세대 부서처럼 묶음을 여럿(부서 사진 · 담당자마다) 쓰는 저장이 메뉴를 묶음마다 다시 읽지 않게.
 */
export const menuIdOnce = (client: Client, menuKey: ContentMenu): MenuIdLookup => {
  let found: Promise<string | null> | undefined;
  return () =>
    (found ??= (async () => {
      // 메뉴 key 는 영역(관리자 · 홈페이지) 안에서만 유일하다 — 관리자 메뉴로 찾는다
      const { data } = await client
        .from('menus')
        .select('id')
        .eq('area', 'ADMIN')
        .eq('key', menuKey)
        .maybeSingle();
      return data?.id ?? null;
    })());
};

/** 새 묶음 — menu 는 메뉴 key(그때 찾는다) 또는 한 저장에서 같이 쓰는 찾기(menuIdOnce) */
export const writeFileList = async (
  client: Client,
  menu: ContentMenu | MenuIdLookup,
  items: readonly FileItem[]
): Promise<ActionResult<{ listId: string }>> => {
  const menuId = await (typeof menu === 'function' ? menu : menuIdOnce(client, menu))();
  if (!menuId) return fail('NOT_FOUND');
  // id 를 여기서 만들고 돌려받지 않는다 — 넣는 문장 안에서는 읽기 규칙(can_read_list)이 새 묶음을 아직 못 봐서
  // «넣고 돌려받기» 가 권한 오류가 된다(로컬 Storage 로 확인, 2026-11-24)
  const list = { id: newId() };
  const { error } = await client.from('file_lists').insert({ id: list.id, menu_id: menuId });
  if (error) return { ok: false, error: toActionError(error) };
  if (items.length > 0) {
    const { error: filesError } = await client.from('files').insert(
      items.map((f, i) => ({
        list_id: list.id,
        sort: i + 1,
        bucket: MEDIA_BUCKET,
        path: f.path,
        kind: f.kind,
        width: f.width,
        height: f.height,
        bytes: f.bytes,
        original_name: f.originalName,
        alt: f.alt,
        // 폭별 파일(폼이 variants 를 켠 그림만) — 없으면 칸을 비운다(기본값 null)
        ...(f.variants ? { variants: f.variants } : {}),
      }))
    );
    if (filesError) return { ok: false, error: toActionError(filesError) };
  }
  return { ok: true, data: { listId: list.id } };
};

/**
 * 설정 화면(홈 히어로 · 다음세대 부서)의 저장 — 지금 묶음과 파일 · 설명 · 순서가 같으면 새로 만들지 않고 그 묶음을 그대로 쓴다.
 * 사진을 건드리지 않은 저장마다 새 묶음이 생기면 변경 이력에 «사진: 파일 3개 → 파일 3개» 가 쌓인다(2026-12-01 리뷰).
 * 지금 묶음을 읽지 못하면(없음 · 오류) 새로 만든다 — 늘 안전한 쪽.
 */
export const keepFileList = async (
  client: Client,
  menu: ContentMenu | MenuIdLookup,
  items: readonly FileItem[],
  currentListId: string | null
): Promise<ActionResult<{ listId: string }>> => {
  if (currentListId) {
    const { data, error } = await client
      .from('files')
      .select('path, alt')
      .eq('list_id', currentListId)
      .order('sort');
    const same =
      !error &&
      data !== null &&
      data.length === items.length &&
      data.every((f, i) => f.path === items[i].path && (f.alt ?? null) === (items[i].alt ?? null));
    if (same) return { ok: true, data: { listId: currentListId } };
  }
  return writeFileList(client, menu, items);
};

/**
 * 묶음 복사(복제해서 새로 쓰기) — 같은 Storage 파일을 가리키는 줄로 새 묶음을 만든다. 원본을 지워도 복사본은 깨지지 않는다.
 * 원래 묶음의 메뉴 · 파일 줄을 한 번에 읽는다(파일을 끼워 읽기).
 */
export const copyFileList = async (
  client: Client,
  sourceListId: string
): Promise<ActionResult<{ listId: string }>> => {
  const { data: source, error } = await client
    .from('file_lists')
    .select('menu_id, files(path, kind, width, height, bytes, original_name, alt, variants, sort)')
    .eq('id', sourceListId)
    .order('sort', { referencedTable: 'files' })
    .maybeSingle();
  if (error) return { ok: false, error: toActionError(error) };
  if (!source) return fail('NOT_FOUND');
  return writeFileList(
    client,
    async () => source.menu_id,
    source.files.map(r => ({
      path: r.path,
      kind: r.kind,
      width: r.width,
      height: r.height,
      bytes: r.bytes,
      originalName: r.original_name,
      alt: r.alt,
      ...(Array.isArray(r.variants) ? { variants: r.variants as [number, string][] } : {}),
    }))
  );
};
