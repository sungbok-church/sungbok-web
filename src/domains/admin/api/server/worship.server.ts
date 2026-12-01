import 'server-only';

import {
  DEPARTMENT_SLUGS,
  type DepartmentDbSlug,
  type DepartmentSlug,
  fromDbSlug,
} from '@/domains/next-generation/config/departmentSlug';
import type { Database } from '@/shared/api/supabase/database.types';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { WorshipRowInput } from '../../lib/input/worshipInput';

// 예배 시간표 읽기(관리자, 2026-11-30) — 로그인한 사람의 세션으로 읽는다(누구나 읽는 표, 고치기만 RLS).
// 화면은 무리(장년 · 부서 하나)마다 줄을 고치고 통째로 저장한다 — 연 때의 수정 시각을 함께 넘겨 동시 수정을 막는다.

type Client = SupabaseClient<Database>;

/** 화면의 한 줄 — 입력 모양 + 연 때의 수정 시각 */
export type WorshipEditRow = WorshipRowInput & { id: string; updatedAt: string };

export type WorshipGroups = {
  adult: WorshipEditRow[];
  departments: Record<DepartmentSlug, WorshipEditRow[]>;
};

type Row = {
  id: string;
  department: DepartmentDbSlug | null;
  sort: number;
  day: WorshipRowInput['day'];
  name: string;
  starts_at: string;
  place: string;
  note: string | null;
  updated_at: string;
};

/** DB 줄 → 무리마다 순서대로(시각은 시각 입력칸의 «HH:MM»). 순수 함수 */
export const groupWorshipRows = (rows: readonly Row[]): WorshipGroups => {
  const groups: WorshipGroups = {
    adult: [],
    departments: Object.fromEntries(DEPARTMENT_SLUGS.map(s => [s, []])) as unknown as Record<
      DepartmentSlug,
      WorshipEditRow[]
    >,
  };
  for (const r of [...rows].sort((a, b) => a.sort - b.sort)) {
    const row: WorshipEditRow = {
      id: r.id,
      day: r.day,
      name: r.name,
      startsAt: r.starts_at.slice(0, 5),
      place: r.place,
      note: r.note ?? '',
      updatedAt: r.updated_at,
    };
    const slug = r.department ? fromDbSlug(r.department) : null;
    if (!r.department) groups.adult.push(row);
    else if (slug) groups.departments[slug].push(row);
  }
  return groups;
};

/** 예배 시간표 전부 — 무리마다 */
export const loadWorshipGroups = async (client: Client): Promise<WorshipGroups> => {
  const { data } = await client
    .from('worship_services')
    .select('id, department, sort, day, name, starts_at, place, note, updated_at');
  return groupWorshipRows(data ?? []);
};
