// 섬기는 이들 · 양육·훈련 · 연혁 저장의 입력(화면 · Server Action 이 같은 스키마, 2026-12-07 — DB staff_page · training_page 한 줄씩,
// 연혁 history_page 는 2026-12-17).
// 줄 모양 · 글자 수는 여기서 지킨다(DB 는 크기만). 화면의 줄 key 는 저장하지 않는다(z.object 가 버린다).
import { z } from 'zod';

import { type HistoryEntryInput, parseHistoryText } from '../historyText';
import { type FileItem, fileItemSchema } from './fileInput';

/** 섬기는 이들 · 양육·훈련 줄 수 한도 — DB check 의 크기 안 */
export const MAX_STAFF = 60;
export const MAX_COURSES = 8;

/** 여러 줄 글 → 줄 목록(앞뒤 빈칸 · 빈 줄 없이) */
const toLines = (text: string) =>
  text
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean);

/** 한 사람 — 화면 폼도 직분별 칸에서 같은 모양을 쓴다 */
export const memberSchema = z.object({
  /** 직분 — 공통코드 STAFF_ROLE 의 id(있는 코드인지는 Server Action 이 DB 에서 본다) */
  roleId: z.uuid('직분을 골라 주세요.'),
  name: z.string().trim().min(1, '이름을 넣어 주세요.').max(20, '이름은 20자까지입니다.'),
  /** 담당 — 줄마다 하나(«4교구» · «청년부») */
  duties: z
    .string()
    .refine(t => toLines(t).length <= 6, '담당은 여섯 줄까지입니다.')
    .refine(t => toLines(t).every(l => l.length <= 30), '담당은 한 줄에 30자까지입니다.')
    .transform(toLines),
  photo: z
    .array(fileItemSchema('staff'))
    .max(1, '사진은 한 장입니다.')
    .refine(fs => fs.every(f => f.kind === 'IMAGE'), '사진은 그림 파일만 넣습니다.'),
  /** 처음 홈페이지에서 옮긴 레포 사진 이름 — 화면에서 고치지 않는다(올린 사진이 있으면 저장 때 버린다) */
  legacy: z
    .string()
    .regex(/^[a-z-]{1,40}$/)
    .nullable(),
});

export const staffSaveSchema = z.object({
  members: z.array(memberSchema).max(MAX_STAFF, `명단은 ${MAX_STAFF}명까지입니다.`),
  /** 화면이 열었을 때의 수정 시각(동시 수정 막기) */
  updatedAt: z.string(),
});

type StaffMember = z.output<typeof memberSchema>;

/**
 * 저장 모양 — 직분은 role_id(공통코드 id), 사진은 한 묶음(files, 명단 순서)에 모으고 사람마다 그 경로를. 올린 사진이 있으면 레포
 * 사진 이름은 버린다
 */
export const staffToDb = (members: readonly StaffMember[]) => ({
  files: members.flatMap(m => m.photo) as FileItem[],
  members: members.map(m => ({
    role_id: m.roleId,
    name: m.name,
    duties: m.duties,
    photo: m.photo[0]?.path ?? null,
    legacy: m.photo.length > 0 ? null : m.legacy,
  })),
});

const courseSchema = z.object({
  name: z.string().trim().min(1, '과정 이름을 넣어 주세요.').max(30, '과정 이름은 30자까지입니다.'),
  /** 기간(주) — 폼은 글자, 저장은 숫자 */
  weeks: z
    .string()
    .trim()
    .regex(/^\d{1,2}$/, '주는 1 ~ 52 사이 숫자로 넣어 주세요.')
    .transform(Number)
    .refine(n => n >= 1 && n <= 52, '주는 1 ~ 52 사이 숫자로 넣어 주세요.'),
  description: z.string().trim().max(500, '설명은 500자까지입니다.'),
});

export const stageSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, '코스 이름을 넣어 주세요.')
    .max(20, '코스 이름은 20자까지입니다.'),
  courses: z
    .array(courseSchema)
    .min(1, '과정을 하나 이상 넣어 주세요.')
    .max(MAX_COURSES, `과정은 ${MAX_COURSES}개까지입니다.`),
});

export const trainingSaveSchema = z.object({
  /** 코스 수는 화면이 정한다(기초 · 성장 · 섬김) — 여기서는 DB 와 같은 한도만 */
  stages: z.array(stageSchema).min(1).max(6),
  updatedAt: z.string(),
});

/** 연혁 한도 — DB check 의 크기 안(쪽 12 — DB 와 같다). 한 쪽의 단은 PC 한 화면에 들어가는 다섯 */
export const MAX_HISTORY_PAGES = 12;
export const MAX_HISTORY_YEARS = 10;
const MAX_HISTORY_COLUMNS = 5;

const historyYearSchema = z
  .object({
    /** 연도 — 폼은 글자, 저장은 숫자 */
    year: z
      .string()
      .trim()
      .regex(/^\d{4}$/, '연도는 네 자리 숫자로 넣어 주세요(예: 1979).')
      .transform(Number)
      .refine(n => n >= 1900 && n <= 2100, '연도는 네 자리 숫자로 넣어 주세요(예: 1979).'),
    /** 앞 해와 한 단(벽처럼 짧은 해 둘을 한 단에) */
    joined: z.boolean(),
    /** 내용 — 한 줄에 «날짜 내용», 둘째 줄은 «-»(historyText) */
    content: z
      .string()
      .max(2000, '한 해의 내용은 2,000자까지입니다.')
      .transform((t, ctx): HistoryEntryInput[] => {
        const r = parseHistoryText(t);
        if (r.ok) return r.entries;
        ctx.addIssue({ code: 'custom', message: r.error });
        return z.NEVER;
      }),
  })
  // 저장 모양의 이름으로(내용 칸 → 줄 목록)
  .transform(({ content, ...y }) => ({ ...y, entries: content }));

const historyPageSchema = z.object({
  photo: z
    .array(fileItemSchema('history'))
    .max(1, '사진은 한 장입니다.')
    .refine(fs => fs.every(f => f.kind === 'IMAGE'), '사진은 그림 파일만 넣습니다.'),
  /** 벽을 찍은 레포 사진 이름 — 화면에서 고치지 않는다(올린 사진이 있으면 저장 때 버린다) */
  legacy: z
    .string()
    .regex(/^[a-z0-9-]{1,40}$/)
    .nullable(),
  /** 시대 — 머리에 작게(«1979 — 2000»). 같은 시대인 쪽은 같은 글로. 비면 안 보인다 */
  era: z.string().trim().max(30, '시대는 30자까지입니다.').default(''),
  /** 사진 설명(화면 읽기 프로그램) */
  alt: z.string().trim().max(100, '사진 설명은 100자까지입니다.'),
  years: z
    .array(historyYearSchema)
    .min(1, '연도를 하나 이상 넣어 주세요.')
    .max(MAX_HISTORY_YEARS, `한 쪽의 연도는 ${MAX_HISTORY_YEARS}개까지입니다.`)
    .refine(
      ys => ys.filter((y, i) => i === 0 || !y.joined).length <= MAX_HISTORY_COLUMNS,
      `한 쪽의 단은 ${MAX_HISTORY_COLUMNS}개까지입니다. «앞 해와 한 단» 을 켜거나 쪽을 나눠 주세요.`
    ),
});

export const historySaveSchema = z.object({
  pages: z
    .array(historyPageSchema)
    .min(1, '쪽을 하나 이상 넣어 주세요.')
    .max(MAX_HISTORY_PAGES, `쪽은 ${MAX_HISTORY_PAGES}개까지입니다.`),
  updatedAt: z.string(),
});

type HistoryPageOut = z.output<typeof historyPageSchema>;

/** 저장 모양 — 사진은 한 묶음(files, 쪽 순서)에 모으고 쪽마다 그 경로를. 올린 사진이 있으면 레포 사진 이름은 버린다 */
export const historyToDb = (pages: readonly HistoryPageOut[]) => ({
  files: pages.flatMap(p => p.photo) as FileItem[],
  pages: pages.map(p => ({
    photo: p.photo[0]?.path ?? null,
    legacy: p.photo.length > 0 ? null : p.legacy,
    era: p.era,
    alt: p.alt,
    // 첫 해는 «앞 해와 한 단» 일 수 없다(맨 위로 옮긴 켜진 해 — 아래로 다시 옮길 때 저절로 붙지 않게)
    years: p.years.map((y, i) => ({ year: y.year, joined: i > 0 && y.joined, entries: y.entries })),
  })),
});
