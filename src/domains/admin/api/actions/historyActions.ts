'use server';

import { fail } from '@/shared/api/result';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { z } from 'zod';

import { type ActionResult, parseInput, toActionError } from '../../lib/actionResult';
import { actionPermissionAny, NO_PERMISSION } from '../server/adminContext.server';
import { menuRowNames, withHistoryNames, worshipRowNames } from '../server/auditRows.server';

// 한 번에 다 읽어 창이 거르고 쪽을 나눈다(글 하나의 이력은 많지 않다) — 넘으면 최근 것까지만
const LIMIT = 500;

/**
 * 이력을 여는 표 → 그 화면의 메뉴(«이력조회» 권한을 이 메뉴로 본다). 화면이 생길 때 더한다.
 * 상세가 있는 화면(사용자 · 그룹)은 한 건의 이력, 목록만 있는 화면(메뉴 · 분류 · 코드)은 그 표 전체의 이력.
 */
const ROW_HISTORY: Record<string, readonly string[]> = {
  profiles: ['users'],
  groups: ['groups'],
  bulletins: ['bulletin'],
  albums: ['album'],
  resources: ['resources'],
  // 한 표를 두 메뉴가 나눠 쓴다 — 어느 한쪽의 «이력조회» 로 열고, 그 글의 메뉴인지는 DB(can_read_history — feed 로)가 거른다
  news_videos: ['announcements', 'garden'],
  // 담당자 줄(department_staff)은 부서에 묶여(parent) 함께 나온다
  departments: ['departments'],
  // 개인정보 칸은 값 없이 «바뀜» 만 남는다(DB 감사 트리거)
  newcomers: ['newcomers'],
  home_hero: ['home-hero'],
  site_brand: ['brand'],
  home_page: ['home'],
  newcomer_guide: ['newcomer-guide'],
  church_location: ['location'],
  pastors: ['pastors'],
  staff_page: ['staff'],
  training_page: ['training'],
  history_page: ['history'],
  // 예배 영상의 분류 하나 — 분류 줄(이름 · 메뉴 관리)과 딸린 카테고리 · 재생목록 연결(예배 영상). 어느 쪽 권한으로 열어도
  // 줄마다 DB(can_read_history)가 그 메뉴의 권한으로 거른다
  menus: ['worship-videos', 'menus'],
};
const TABLE_HISTORY: Record<string, readonly string[]> = {
  menus: ['menus'],
  categories: ['categories'],
  codes: ['codes'],
  // 예배 시간표 — 장년 · 부서 무리 줄 전체(«예배 시간표» 화면과 부서 수정 화면의 «예배» 구역에서 고친 것 모두)
  worship_services: ['worship'],
  // 새가족 목록 — 엑셀 받기 기록만(개인정보를 내려받은 기록, 한 건에 묶이지 않는다). 접수 한 건의 이력은 상세에서
  newcomers: ['newcomers'],
};
/** 표 전체로 열 때 그 표에서 보일 동작만(없으면 전부) */
const TABLE_ACTIONS: Record<string, 'EXPORT'> = { newcomers: 'EXPORT' };

const inputSchema = z.union([
  z.object({
    table: z.enum([
      'profiles',
      'groups',
      'bulletins',
      'news_videos',
      'albums',
      'resources',
      'departments',
      'newcomers',
      'home_hero',
      'site_brand',
      'home_page',
      'newcomer_guide',
      'church_location',
      'pastors',
      'staff_page',
      'training_page',
      'history_page',
      'menus',
    ]),
    rowId: z.uuid(),
  }),
  z.object({
    table: z.enum(['menus', 'categories', 'codes', 'newcomers', 'worship_services']),
    rowId: z.undefined().optional(),
  }),
]);
export type HistoryTarget = z.infer<typeof inputSchema>;

export type HistoryItem = {
  id: number;
  rowId: string | null;
  table_name: string;
  action: string;
  at: string;
  changes: unknown;
  actorName: string;
};

/**
 * 변경 이력(설계 6.7) — 상세 · 목록 화면의 «변경 이력» 버튼이 열 때 읽는다. 한 건이면 그 행과 묶인 딸린 행
 * (그룹 소속 · 그룹 권한)의 변경, 표 전체면 그 표의 변경(새가족은 엑셀 받기 기록만)을 최신 500개까지. 그 메뉴의 «이력조회» 권한이
 * 있어야 하고, DB(RLS)가 다시 거른다.
 * 창은 한 번에 받아 그 안에서 거르고 쪽을 나눈다(2026-12-01). before(그 id 보다 오래된 것만)는 500개를 넘는 이력을 이어
 * 받을 자리로 남겨 둔다 — 지금 창은 쓰지 않는다. 전체 «변경 이력» 화면은 두지 않는다(2026-11-26 · 12-01 사용자).
 */
export const loadHistory = async (
  raw: unknown,
  rawBefore?: unknown
): Promise<
  ActionResult<{
    items: HistoryItem[];
    names: Record<string, string>;
    /** 표 전체의 이력에서 줄 id → 그 줄의 이름(예배 시간표) */
    rowNames: Record<string, string>;
    hasMore: boolean;
  }>
> => {
  const input = parseInput(inputSchema, raw);
  if (!input.ok) return fail('NOT_FOUND');
  const before = z.number().int().positive().optional().safeParse(rawBefore);
  if (!before.success) return fail('NOT_FOUND');
  const target = input.data;
  const menus = (target.rowId ? ROW_HISTORY : TABLE_HISTORY)[target.table] ?? [];
  // 한 표를 두 메뉴가 나눠 쓰면 어느 한쪽 — 권한은 한 번만 읽는다(Server Action 안에서는 cache 가 겹친 읽기를 덜지 못한다)
  if (!(await actionPermissionAny(menus, 'HISTORY'))) return NO_PERMISSION;

  const supabase = await createSupabaseServerClient();
  const base = supabase
    .from('audit_log')
    .select('id, row_id, table_name, action, at, changes, actor_id');
  const filtered = target.rowId
    ? // 표 이름은 정해 둔 값, rowId 는 uuid 로 확인했다 — 사용자 입력이 필터 문자열에 그대로 들어가지 않는다
      base.or(
        `and(table_name.eq.${target.table},row_id.eq.${target.rowId}),and(parent_table.eq.${target.table},parent_id.eq.${target.rowId})`
      )
    : TABLE_ACTIONS[target.table]
      ? base.eq('table_name', target.table).eq('action', TABLE_ACTIONS[target.table])
      : base.eq('table_name', target.table);
  const { data, error } = await (before.data ? filtered.lt('id', before.data) : filtered)
    .order('id', { ascending: false })
    .limit(LIMIT + 1);
  if (error) return { ok: false, error: toActionError(error) };
  const rows = (data ?? []).slice(0, LIMIT);
  const [{ items, names }, rowNames] = await Promise.all([
    // «누가» 와 바뀐 칸의 이름표 — 사람 이름은 한 번에 묻는다
    withHistoryNames(supabase, rows),
    target.table === 'worship_services' && !target.rowId
      ? worshipRowNames(supabase, rows)
      : // 메뉴 관리 전체 이력 — 어느 메뉴의 수정인지(«금요 생수의 강 · 종류»)
        target.table === 'menus' && !target.rowId
        ? menuRowNames(supabase, rows)
        : Promise.resolve({}),
  ]);
  return {
    ok: true,
    data: { items, names, rowNames, hasMore: (data ?? []).length > LIMIT },
    message: '',
  };
};
