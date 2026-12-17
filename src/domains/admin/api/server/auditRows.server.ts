import 'server-only';

import { worshipRowLabel } from '../../lib/auditFormat';
import type { Database } from '@/shared/api/supabase/database.types';
import type { SupabaseClient } from '@supabase/supabase-js';

type AuditRow = {
  id: number;
  row_id?: string | null;
  table_name: string;
  action: string;
  at: string;
  changes: unknown;
  actor_id: string | null;
};

const actorIdsOf = (rows: AuditRow[]) => [
  ...new Set(rows.map(r => r.actor_id).filter((id): id is string => id !== null)),
];

/**
 * 이력 줄에 «누가» 이름을 붙인다. 이름은 `actor_names`(이력을 볼 수 있는 사람에게만 이름만 주는 DB 함수)로 읽는다.
 * 사람이 없는 변경(예약 작업 · 가져오기 · 변경 파일)은 «시스템», 이름을 못 찾으면 «알 수 없는 사용자».
 */
const withActors = (rows: AuditRow[], actors: ReadonlyMap<string, string>) =>
  rows.map(r => ({
    id: r.id,
    rowId: r.row_id ?? null,
    table_name: r.table_name,
    action: r.action,
    at: r.at,
    changes: r.changes,
    actorName: r.actor_id === null ? '시스템' : (actors.get(r.actor_id) ?? '알 수 없는 사용자'),
  }));

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MENU_FIELDS = new Set(['menu_id', 'parent_id']);
const GROUP_FIELDS = new Set(['group_id']);
const USER_FIELDS = new Set(['user_id', 'handled_by', 'deleted_by']);
const CATEGORY_FIELDS = new Set(['category_id', 'series_id']);
/** 직분(공통코드 STAFF_ROLE) — 다음세대 담당자의 칸, 섬기는 이들 명단(members) 줄마다의 칸(ADR 0037) */
const CODE_FIELDS = new Set(['role_id']);
const LIST_ITEM_CODE_FIELDS = new Set(['members']);
/** 유튜브 재생목록 id 칸(예배 영상의 카테고리 재생목록) — 채널 재생목록 이름으로 */
const PLAYLIST_FIELDS = new Set(['playlist_id']);
const PLAYLIST_ID = /^[A-Za-z0-9_-]{10,64}$/;
/** 글이 가리키는 파일 묶음 칸 — 묶음 id 대신 «파일 n개(이름…)» 로 보인다 */
export const LIST_FIELDS = new Set([
  'pages_list_id',
  'images_list_id',
  'file_list_id',
  'photos_list_id',
  'photo_list_id',
  'logo_list_id',
  'favicon_list_id',
  'strip_list_id',
  'bg_list_id',
  'sign_list_id',
]);

/** 한 번에 물을 묶음 수 — 앨범 한 묶음은 30장까지라 20묶음이면 600줄(서버가 한 번에 주는 1000줄 안), 주소도 짧게 */
const CHUNK = 20;

/** id 를 나눠 물어 결과를 합친다 — 이력을 500건까지 읽으면 묶음이 수백 개가 된다 */
const inChunks = async <T>(
  ids: readonly string[],
  ask: (ids: string[]) => PromiseLike<{ data: T[] | null }>
): Promise<{ data: T[] }> => {
  const parts = await Promise.all(
    Array.from({ length: Math.ceil(ids.length / CHUNK) }, (_, i) =>
      ask(ids.slice(i * CHUNK, (i + 1) * CHUNK))
    )
  );
  return { data: parts.flatMap(p => p.data ?? []) };
};

/**
 * 바뀐 칸에 나온 다른 행의 id(메뉴 · 그룹 · 사람)를 이름표로 만든다 — 이력에 uuid 대신 이름이 보이게(설계 6.7).
 * 읽을 권한이 없는 것은 빠진다(그 칸은 id 그대로 보인다).
 */
export const referenceNames = async (
  client: SupabaseClient<Database>,
  rows: { changes: unknown }[]
): Promise<Record<string, string>> => (await resolveReferences(client, rows)).names;

/**
 * 변경 이력 창 — 줄마다 «누가»(withActors) + 바뀐 칸의 이름표(referenceNames)를 함께. 사람 이름(actor_names)은 한 사람 ·
 * 바뀐 칸의 사람을 합쳐 한 번만 묻는다.
 */
export const withHistoryNames = async (client: SupabaseClient<Database>, rows: AuditRow[]) => {
  const { names, people } = await resolveReferences(client, rows, actorIdsOf(rows));
  return { items: withActors(rows, people), names };
};

/** referenceNames 의 몸 — actorIds 를 주면 그 사람들의 이름도 같은 actor_names 한 번에 읽어 people 로 돌려준다 */
const resolveReferences = async (
  client: SupabaseClient<Database>,
  rows: { changes: unknown }[],
  actorIds: readonly string[] = []
): Promise<{ names: Record<string, string>; people: Map<string, string> }> => {
  const menus = new Set<string>();
  const groups = new Set<string>();
  const users = new Set<string>();
  const lists = new Set<string>();
  const categories = new Set<string>();
  const playlists = new Set<string>();
  const codes = new Set<string>();
  for (const row of rows) {
    if (!row.changes || typeof row.changes !== 'object') continue;
    for (const [field, value] of Object.entries(row.changes as Record<string, unknown>)) {
      // 명단 — 등록 · 삭제는 줄 목록, 수정은 [이전 목록, 이후 목록]. 줄마다의 role_id
      if (LIST_ITEM_CODE_FIELDS.has(field)) {
        const lists = Array.isArray(value) && value.every(Array.isArray) ? value : [value];
        for (const list of lists)
          for (const item of Array.isArray(list) ? list : [])
            if (item && typeof item === 'object') {
              const id = (item as { role_id?: unknown }).role_id;
              if (typeof id === 'string' && UUID.test(id)) codes.add(id);
            }
        continue;
      }
      if (PLAYLIST_FIELDS.has(field)) {
        for (const v of Array.isArray(value) ? value : [value])
          if (typeof v === 'string' && PLAYLIST_ID.test(v)) playlists.add(v);
        continue;
      }
      const target = MENU_FIELDS.has(field)
        ? menus
        : GROUP_FIELDS.has(field)
          ? groups
          : USER_FIELDS.has(field)
            ? users
            : LIST_FIELDS.has(field)
              ? lists
              : CATEGORY_FIELDS.has(field)
                ? categories
                : CODE_FIELDS.has(field)
                  ? codes
                  : null;
      if (!target) continue;
      for (const v of Array.isArray(value) ? value : [value])
        if (typeof v === 'string' && UUID.test(v)) target.add(v);
    }
  }
  const names: Record<string, string> = {};
  const listIds = [...lists];
  // 바뀐 칸의 사람 + 이력을 남긴 사람 — 이름은 한 번에 묻는다
  const people = [...new Set([...users, ...actorIds])];
  const [menuRes, groupRes, userRes, listRes, categoryRes, videoCategoryRes, playlistRes, codeRes] =
    await Promise.all([
      menus.size > 0
        ? client
            .from('menus')
            .select('id, label, default_label')
            .in('id', [...menus])
        : null,
      groups.size > 0
        ? client
            .from('groups')
            .select('id, name')
            .in('id', [...groups])
        : null,
      people.length > 0 ? client.rpc('actor_names', { p_ids: people }) : null,
      // 묶음과 그 파일을 한 번에(묶음이 남아 있는지 · 장수 · 파일 이름)
      lists.size > 0
        ? inChunks(listIds, ids =>
            client.from('file_lists').select('id, files(original_name, sort)').in('id', ids)
          )
        : null,
      categories.size > 0
        ? client
            .from('categories')
            .select('id, label')
            .in('id', [...categories])
        : null,
      // 예배 영상의 카테고리(video_playlists.category_id) — 같은 칸 이름이라 두 표에서 찾는다
      categories.size > 0
        ? client
            .from('video_categories')
            .select('id, name')
            .in('id', [...categories])
        : null,
      playlists.size > 0
        ? client
            .from('youtube_channel_playlists')
            .select('playlist_id, title')
            .in('playlist_id', [...playlists])
        : null,
      codes.size > 0
        ? client
            .from('codes')
            .select('id, label')
            .in('id', [...codes])
        : null,
    ]);
  for (const m of menuRes?.data ?? []) names[m.id] = m.label ?? m.default_label;
  for (const g of groupRes?.data ?? []) names[g.id] = g.name;
  const personNames = new Map((userRes?.data ?? []).map(u => [u.id, u.name]));
  for (const id of users) {
    const name = personNames.get(id);
    if (name !== undefined) names[id] = name;
  }
  for (const c of categoryRes?.data ?? []) names[c.id] = c.label;
  for (const c of videoCategoryRes?.data ?? []) names[c.id] ??= c.name;
  for (const p of playlistRes?.data ?? []) names[p.playlist_id] = p.title;
  for (const c of codeRes?.data ?? []) names[c.id] = c.label;
  // 예약 작업이 지운(주인 없는 지 하루 넘은) 앞 묶음은 남아 있지 않다(목록에 없다).
  // 장수와 앞 두 파일 이름 — 같은 장수로 바꿔 끼운 것도 이력에서 다르게 보인다
  const files = new Map(
    (listRes?.data ?? []).map(l => [
      l.id,
      (l.files ?? []).map(f => ({ name: f.original_name, sort: f.sort })),
    ])
  );
  for (const id of listIds) {
    const found = files.get(id);
    if (!found) {
      names[id] = '파일 정리됨';
      continue;
    }
    const list = [...found].sort((a, b) => a.sort - b.sort).map(f => f.name);
    const head = list.slice(0, 2).join(', ');
    names[id] = list.length
      ? `파일 ${list.length}개(${head}${list.length > 2 ? ` 외 ${list.length - 2}` : ''})`
      : '파일 0개';
  }
  return { names, people: personNames };
};

/** row_actor_names 가 아는 표(DB 함수의 목록과 같다) */
export type ActorTable =
  | 'bulletins'
  | 'albums'
  | 'resources'
  | 'news_videos'
  | 'home_hero'
  | 'groups'
  | 'profiles'
  | 'newcomers'
  | 'departments'
  | 'pastors'
  | 'site_brand'
  | 'home_page'
  | 'newcomer_guide'
  | 'church_location'
  | 'staff_page'
  | 'training_page'
  | 'history_page';

/**
 * 글 한 건(또는 한 줄뿐인 설정)의 등록 · 수정한 사람 이름 — DB 함수 row_actor_names 가 그 줄의 사람 칸을 읽어 이름을 준다. 본문과
 * 같은 Promise.all 에서 부른다(본문을 읽은 뒤 actorNameMap 을 부르면 왕복이 한 번 더 — 2026-12-08). 키 = 글 id · 부서 slug · 목사 role.
 */
export const rowActorNameMap = async (
  client: SupabaseClient<Database>,
  table: ActorTable,
  key?: string
): Promise<Record<string, string>> => {
  const { data } = await client.rpc(
    'row_actor_names',
    key === undefined ? { p_table: table } : { p_table: table, p_key: key }
  );
  return Object.fromEntries((data ?? []).map(n => [n.id, n.name]));
};

/** 사람 id 들의 이름(등록 · 수정한 사람 표시). 이력을 볼 수 없는 사람에게는 빈 표 — 화면은 시각만 보인다. */
export const actorNameMap = async (
  client: SupabaseClient<Database>,
  ids: (string | null)[]
): Promise<Record<string, string>> => {
  const unique = [...new Set(ids.filter((id): id is string => id !== null))];
  if (unique.length === 0) return {};
  const { data } = await client.rpc('actor_names', { p_ids: unique });
  return Object.fromEntries((data ?? []).map(n => [n.id, n.name]));
};

/**
 * 예배 시간표 이력의 줄 이름(«장년 수요예배») — 수정 기록에는 바뀐 칸만 있어 어느 예배인지 알 수 없다. 등록 · 삭제 기록(줄 전체가
 * 남는다)에서 먼저 찾고, 모르는 줄은 지금 줄에서 읽는다(지워진 줄은 삭제 기록에 있다).
 */
export const worshipRowNames = async (
  client: SupabaseClient<Database>,
  rows: { row_id?: string | null; action: string; changes: unknown }[]
): Promise<Record<string, string>> => {
  const names: Record<string, string> = {};
  for (const r of rows) {
    const c = r.changes as { name?: unknown; department?: unknown } | null;
    if (!r.row_id || r.action === 'UPDATE' || typeof c?.name !== 'string') continue;
    names[r.row_id] = worshipRowLabel({
      department: typeof c.department === 'string' ? c.department : null,
      name: c.name,
    });
  }
  const missing = [...new Set(rows.flatMap(r => (r.row_id && !names[r.row_id] ? [r.row_id] : [])))];
  if (missing.length > 0) {
    const { data } = await client
      .from('worship_services')
      .select('id, department, name')
      .in('id', missing);
    for (const w of data ?? []) names[w.id] = worshipRowLabel(w);
  }
  return names;
};

/**
 * 메뉴 관리 전체 이력의 줄 이름(«금요 생수의 강 · 종류») — 수정 기록에는 바뀐 칸만 있어 어느 메뉴인지 알 수 없다. 지금 메뉴는
 * 바꾼 이름(없으면 기본 이름), 지워진 메뉴는 그 등록 · 삭제 기록의 이름(기본 이름까지).
 */
export const menuRowNames = async (
  client: SupabaseClient<Database>,
  rows: { row_id?: string | null; action: string; changes: unknown }[]
): Promise<Record<string, string>> => {
  const names: Record<string, string> = {};
  for (const r of rows) {
    const c = r.changes as { label?: unknown; default_label?: unknown } | null;
    if (!r.row_id || r.action === 'UPDATE') continue;
    const name = typeof c?.label === 'string' ? c.label : c?.default_label;
    if (typeof name === 'string' && name) names[r.row_id] = name;
  }
  const ids = [...new Set(rows.flatMap(r => (r.row_id ? [r.row_id] : [])))];
  if (ids.length > 0) {
    const { data } = await inChunks(ids, chunk =>
      client.from('menus').select('id, label, default_label').in('id', chunk)
    );
    for (const m of data ?? []) names[m.id] = m.label ?? m.default_label;
  }
  return names;
};
