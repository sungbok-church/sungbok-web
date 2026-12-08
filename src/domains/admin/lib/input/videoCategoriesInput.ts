// 예배 영상 › 분류의 카테고리 저장 입력(ADR 0034 — 화면 · Server Action 이 같은 스키마). 제한은 DB save_video_categories ·
// video_categories · video_playlists 와 같다.
import { z } from 'zod';

export const MAX_VIDEO_CATEGORIES = 20;
export const MAX_CATEGORY_PLAYLISTS = 10;
export const MAX_CATEGORY_NAME = 20;

// 유튜브 재생목록 id — DB check 와 같다
const PLAYLIST_ID = /^[A-Za-z0-9_-]{10,64}$/;

const categorySchema = z.object({
  /** 있던 카테고리의 id — 새로 더한 것은 null */
  id: z.uuid().nullable(),
  name: z
    .string()
    .trim()
    .min(1, '카테고리 이름을 넣어 주세요.')
    .max(MAX_CATEGORY_NAME, `카테고리 이름은 ${MAX_CATEGORY_NAME}자까지입니다.`),
  /** 재생목록 id — 순서대로. 비어도 된다(만든 뒤 재생목록을 넣는다 — 홈페이지에는 넣은 뒤에 보인다) */
  playlists: z
    .array(z.string().regex(PLAYLIST_ID, '재생목록이 아닙니다.'))
    .max(MAX_CATEGORY_PLAYLISTS, `재생목록은 카테고리마다 ${MAX_CATEGORY_PLAYLISTS}개까지입니다.`)
    .refine(list => new Set(list).size === list.length, '같은 재생목록이 두 번 들어 있습니다.'),
});

/** DB 의 지금 모양(video_categories_state)과 같은 모양 — 화면을 연 때의 것을 그대로 돌려보낸다(충돌 막기) */
const stateSchema = z.array(
  z.object({ id: z.string(), name: z.string(), playlists: z.array(z.string()) })
);

export const videoCategoriesSaveSchema = z.object({
  /** 분류(menus.id) */
  menuId: z.uuid(),
  seen: stateSchema,
  categories: z
    .array(categorySchema)
    .max(MAX_VIDEO_CATEGORIES, `카테고리는 ${MAX_VIDEO_CATEGORIES}개까지입니다.`)
    // 겹친 줄(뒤의 것)의 이름 칸에 단다
    .superRefine((list, ctx) => {
      const seen = new Set<string>();
      list.forEach((c, i) => {
        if (seen.has(c.name))
          ctx.addIssue({
            code: 'custom',
            path: [i, 'name'],
            message: '같은 이름의 카테고리가 있습니다.',
          });
        seen.add(c.name);
      });
    }),
});

export type VideoCategoriesSaveInput = z.input<typeof videoCategoriesSaveSchema>;
export type VideoCategoryState = z.infer<typeof stateSchema>[number];

/** 칸별 오류(칸마다 첫 문장) — 키는 «categories» · «categories.0.name» 처럼. 맞으면 빈 묶음 */
export const videoCategoriesErrors = (input: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const issue of videoCategoriesSaveSchema.safeParse(input).error?.issues ?? []) {
    const key = issue.path.map(String).join('.');
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
};
