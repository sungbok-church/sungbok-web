// 영상 분류 저장의 입력(메뉴 관리 › 분류, ADR 0034 — 화면 · Server Action 이 같은 스키마). 이름 · 영문 주소만 —
// 카테고리 · 재생목록은 «예배 영상» 화면(videoCategoriesInput). 칸 제한은 DB(menus · guard_menus)와 같다.
import { z } from 'zod';

// 영문 주소 — DB guard_menus 와 같다
const SLUG = /^[a-z][a-z0-9-]{0,29}$/;
// 교회소식 영상 메뉴 이름(영상 페이지 이름이 겹치지 않게 — guard_menus 와 같다)
const RESERVED = new Set(['announcements', 'garden']);

export const videoMenuSaveSchema = z
  .object({
    /** 고칠 분류의 id — 새로 만들면 null */
    id: z.uuid().nullable(),
    /** 고칠 때 화면을 연 때의 수정 시각(충돌 막기) */
    seen: z.string().min(1).nullable(),
    /** 상위 메뉴 key(예배 = worship) */
    parent: z.string().regex(SLUG),
    /** 새 분류는 비워도 된다 — 저장할 때 v + 다음 번호(nextVideoSlug) */
    slug: z
      .string()
      .trim()
      .refine(
        v => v === '' || SLUG.test(v),
        '영문 주소는 영문 소문자로 시작하고 영문 소문자 · 숫자 · - 만 씁니다.'
      )
      .refine(v => !RESERVED.has(v), '이미 쓰는 영문 주소입니다.'),
    label: z.string().trim().min(1, '이름을 넣어 주세요.').max(20, '이름은 20자까지입니다.'),
  })
  .refine(v => v.id === null || v.seen !== null, {
    path: ['seen'],
    message: '화면을 다시 열어 주세요.',
  })
  .refine(v => v.id === null || v.slug !== '', {
    path: ['slug'],
    message: '영문 주소를 넣어 주세요.',
  });

/** 비워 둔 영문 주소 — v + 이미 쓴 v 번호 중 가장 큰 것 + 1(v1, v2 …). slugs = 같은 메뉴의 영상 분류 영문 주소 */
export const nextVideoSlug = (slugs: readonly string[]): string => {
  const used = slugs
    .map(s => /^v(\d+)$/.exec(s)?.[1])
    .filter(Boolean)
    .map(Number);
  return `v${Math.max(0, ...used) + 1}`;
};

export type VideoMenuSaveInput = z.input<typeof videoMenuSaveSchema>;

/** 칸별 오류(칸마다 첫 문장) — 키는 «label» · «slug». 맞으면 빈 묶음 */
export const videoMenuErrors = (input: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const issue of videoMenuSaveSchema.safeParse(input).error?.issues ?? []) {
    const key = issue.path.map(String).join('.');
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
};
