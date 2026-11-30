// 예배 시간표 DB 줄(worship_services, 2026-11-30) → 공개 화면의 예배 — 홈 «이번 주 예배» · 찾아오시는 길 · 부서 페이지가 쓴다.
// 부서가 빈 줄이 장년, 부서 줄이 다음세대(청년부의 수요 청년예배도 다음세대). 순서는 장년 → 부서 나이 순 → 무리 안 순서.
// 순수 함수.
import type { WorshipDay, WorshipServiceSummary } from '@/domains/home/data/worshipTimes';
import {
  DEPARTMENT_SLUGS,
  type DepartmentDbSlug,
  type DepartmentSlug,
  fromDbSlug,
} from '@/domains/next-generation/config/departmentSlug';
import type { Database } from '@/shared/api/supabase/database.types';

export type WorshipDayCode = Database['public']['Enums']['worship_day'];

/** 요일 값 → 화면 말(표에서 요일별로 묶는 기준) */
export const WORSHIP_DAY_LABEL: Record<WorshipDayCode, WorshipDay> = {
  SUNDAY: '주일',
  DAWN: '새벽',
  WEDNESDAY: '수요일',
  FRIDAY: '금요일',
};

/** DB 한 줄(읽는 칸만) */
export type WorshipRow = {
  id: string;
  department: DepartmentDbSlug | null;
  sort: number;
  day: WorshipDayCode;
  name: string;
  /** «HH:MM:SS» (Postgres time) */
  starts_at: string;
  place: string;
  note: string | null;
};

/** «13:30:00» → «오후 1:30» (정오는 오후 12시, 자정은 오전 12시) */
export const formatKoTime = (t: string): string => {
  const [h, m] = t.split(':');
  const hour = Number(h);
  const period = hour < 12 ? '오전' : '오후';
  return `${period} ${hour % 12 || 12}:${m.padStart(2, '0')}`;
};

const rank = (slug: DepartmentSlug | null) => (slug ? DEPARTMENT_SLUGS.indexOf(slug) + 1 : 0);

export const rowsToWorshipServices = (rows: readonly WorshipRow[]): WorshipServiceSummary[] =>
  rows
    .flatMap(r => {
      const department = r.department ? fromDbSlug(r.department) : null;
      if (r.department && !department) return [];
      const service: WorshipServiceSummary = {
        id: r.id,
        day: WORSHIP_DAY_LABEL[r.day],
        name: r.name,
        time: formatKoTime(r.starts_at),
        place: r.place,
        gen: department !== null,
        department,
        ...(r.note ? { note: r.note } : {}),
      };
      return [{ service, key: [rank(department), r.sort] as const }];
    })
    .sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1])
    .map(x => x.service);

/** 부서 페이지의 예배 안내 — 그 부서의 줄만 순서대로 */
export const departmentWorship = (
  services: readonly WorshipServiceSummary[],
  slug: DepartmentSlug
): { day: string; time: string; place: string }[] =>
  services
    .filter(s => s.department === slug)
    .map(s => ({ day: s.day, time: s.time, place: s.place }));
