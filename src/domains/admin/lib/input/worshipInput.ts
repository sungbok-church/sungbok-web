// 예배 시간표 저장의 입력(화면 · Server Action 이 같은 스키마, 2026-11-30). 칸 제한은 DB(worship_services)의 check 와 같다.
// 무리(장년 · 부서 하나)를 통째로 저장한다 — 목록 순서가 표의 순서, 목록에 없는 줄은 지운다(save_worship · save_department).
import { DEPARTMENT_SLUGS } from '@/domains/next-generation/config/departmentSlug';
import { z } from 'zod';

export const MAX_WORSHIP_ROWS = 30;

export const WORSHIP_DAY_CODES = ['SUNDAY', 'DAWN', 'WEDNESDAY', 'FRIDAY'] as const;

const text = (required: string, tooLong: string, max: number) =>
  z.string().trim().min(1, required).max(max, tooLong);

export const worshipRowSchema = z.object({
  /** 이미 있는 줄의 id — 새 줄은 null */
  id: z.uuid().nullable(),
  day: z.enum(WORSHIP_DAY_CODES, '요일을 골라 주세요.'),
  name: text('예배 이름을 넣어 주세요.', '예배 이름은 30자까지입니다.', 30),
  /** «HH:MM»(24시 — 시각 입력칸의 값) */
  startsAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, '시각을 넣어 주세요.'),
  place: text('장소를 넣어 주세요.', '장소는 50자까지입니다.', 50),
  /** 비고 — 반복 안내(«월~금» 등). 비어도 된다 */
  note: z.string().trim().max(30, '비고는 30자까지입니다.'),
});

/** 줄 하나의 칸별 오류(칸마다 첫 문장) — 화면이 칸 아래에 단다. 맞으면 빈 묶음 */
export const worshipRowErrors = (
  row: unknown
): Partial<Record<keyof z.input<typeof worshipRowSchema>, string>> => {
  const parsed = worshipRowSchema.safeParse(row);
  const out: Partial<Record<string, string>> = {};
  for (const issue of parsed.error?.issues ?? []) {
    const key = String(issue.path[0] ?? '');
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
};

export const worshipRowsSchema = z
  .array(worshipRowSchema)
  .max(MAX_WORSHIP_ROWS, `예배는 ${MAX_WORSHIP_ROWS}개까지입니다.`)
  .refine(
    rows => new Set(rows.flatMap(r => (r.id ? [r.id] : []))).size === rows.filter(r => r.id).length,
    '예배 목록을 다시 불러와 주세요.'
  );

/** 화면을 연 때의 무리(동시 수정 막기 — 줄이 더해졌거나 빠졌거나 고쳐졌으면 저장하지 않는다) */
export const worshipSeenSchema = z.array(z.object({ id: z.uuid(), updatedAt: z.string().min(1) }));

export const worshipSaveSchema = z.object({
  /** 부서 무리면 그 부서, 장년은 null */
  department: z.enum(DEPARTMENT_SLUGS).nullable(),
  seen: worshipSeenSchema,
  rows: worshipRowsSchema,
});

export type WorshipRowInput = z.input<typeof worshipRowSchema>;
export type WorshipSaveInput = z.input<typeof worshipSaveSchema>;

/** DB 함수(save_worship · save_department)에 넘길 모양 — DB 칸 이름으로 */
export const toWorshipRpc = (
  rows: z.output<typeof worshipRowsSchema>,
  seen: z.output<typeof worshipSeenSchema>
) => ({
  rows: rows.map(r => ({
    id: r.id,
    day: r.day,
    name: r.name,
    starts_at: r.startsAt,
    place: r.place,
    note: r.note,
  })),
  seen: seen.map(s => ({ id: s.id, updated_at: s.updatedAt })),
});
