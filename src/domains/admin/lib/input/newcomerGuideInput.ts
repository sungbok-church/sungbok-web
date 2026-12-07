// 새가족 안내 저장의 입력(화면 · Server Action 이 같은 스키마, 2026-12-07 — DB newcomer_guide 한 줄). 홈 «처음 오신 분께»
// (배경 사진 · 윗줄 · 제목 · 소개 글)와 등록·문의 창의 등록 절차 · 새가족 과정. 칸 제한은 DB check 와 같다(줄 모양 · 글자 수는 여기만).
import { z } from 'zod';

import { fileItemSchema } from './fileInput';

/** 등록 절차 · 새가족 과정의 줄 수 한도 — DB check 와 같다 */
export const MAX_GUIDE_ROWS = 12;

/** label 은 조사까지(«제목은») */
const text = (max: number, label: string) =>
  z.string().trim().max(max, `${label} ${max}자까지입니다.`);
const required = (max: number, label: string, missing: string) => text(max, label).min(1, missing);

/** 화면의 줄은 key(줄을 가르는 값)를 더 갖는다 — 저장하지 않는다(z.object 가 버린다) */
const stepSchema = z.object({
  title: required(30, '단계 이름은', '단계 이름을 넣어 주세요.'),
  desc: text(200, '설명은'),
});
/** 주 이름(«1주»)은 순서로 붙인다 — 칸이 없다 */
const weekSchema = z.object({
  title: required(30, '제목은', '제목을 넣어 주세요.'),
  desc: text(200, '설명은'),
});

export const newcomerGuideSaveSchema = z.object({
  /** 배경 사진 — 비우면 레포의 사진 */
  bg: z
    .array(fileItemSchema('newcomer-guide'))
    .max(1, '배경 사진은 한 장입니다.')
    .refine(fs => fs.every(f => f.kind === 'IMAGE'), '배경 사진은 그림 파일만 넣습니다.'),
  eyebrow: text(40, '윗줄은'),
  heading: required(30, '제목은', '제목을 넣어 주세요.'),
  lead: required(200, '소개 글은', '소개 글을 넣어 주세요.'),
  steps: z
    .array(stepSchema)
    .min(1, '등록 절차를 한 단계 이상 넣어 주세요.')
    .max(MAX_GUIDE_ROWS, `등록 절차는 ${MAX_GUIDE_ROWS}단계까지입니다.`),
  weeks: z
    .array(weekSchema)
    .min(1, '새가족 과정을 한 주 이상 넣어 주세요.')
    .max(MAX_GUIDE_ROWS, `새가족 과정은 ${MAX_GUIDE_ROWS}주까지입니다.`),
  /** 화면이 열었을 때의 수정 시각(동시 수정 막기) */
  updatedAt: z.string(),
});

export type NewcomerGuideSave = z.input<typeof newcomerGuideSaveSchema>;
