// 홈 화면 저장의 입력(화면 · Server Action 이 같은 스키마, 2026-12-07 — DB home_page 한 줄). 표어 · 사진 띠.
// 칸 제한은 DB check 와 같다. 청년 예배 LP 는 2026-12-15 홈에서 뺐다.
import { z } from 'zod';

import { fileItemSchema } from './fileInput';

/** 비운 칸은 null(DB 는 «있으면 한 글자 이상») */
const optional = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform(v => v || null);

export const homePageSaveSchema = z
  .object({
    mottoEyebrow: z.string().trim().min(1, '윗줄을 넣어 주세요.').max(30, '윗줄은 30자까지입니다.'),
    /** 표어 — 줄바꿈 그대로 */
    mottoText: z
      .string()
      .trim()
      .min(1, '표어를 넣어 주세요.')
      .max(80, '표어는 80자까지입니다.')
      // 휴대폰 첫 화면(100svh)에 사진 띠와 함께 들어가게
      .refine(t => t.split('\n').filter(l => l.trim()).length <= 3, '표어는 세 줄까지입니다.'),
    /** 색을 넣을 낱말 — 표어 안의 글자(비우면 색 없음) */
    mottoAccent: optional(20, '색을 넣을 낱말은 20자까지입니다.'),
    mottoVerse: optional(80, '성경 구절은 80자까지입니다.'),
    /** 사진 띠 — 비우면 레포의 사진 */
    strip: z
      .array(fileItemSchema('home'))
      .refine(fs => fs.every(f => f.kind === 'IMAGE'), '사진 띠에는 그림 파일만 넣습니다.'),
    /** 화면이 열었을 때의 수정 시각(동시 수정 막기) */
    updatedAt: z.string(),
  })
  .transform((v, ctx) => {
    // 색을 넣을 낱말은 표어 안에 있어야 한다
    if (v.mottoAccent && !v.mottoText.includes(v.mottoAccent)) {
      ctx.addIssue({
        code: 'custom',
        path: ['mottoAccent'],
        message: '표어 안에 있는 낱말을 넣어 주세요.',
      });
      return z.NEVER;
    }
    return v;
  });

export type HomePageSave = z.input<typeof homePageSaveSchema>;
