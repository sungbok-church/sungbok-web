// 찾아오시는 길 저장의 입력(화면 · Server Action 이 같은 스키마, 2026-12-07 — DB church_location 한 줄). 칸 제한은 DB check 와 같다.
import { z } from 'zod';

/** 전화 · 팩스 번호(DB check 와 같다) */
const PHONE = /^[0-9+()\- ]{3,20}$/;

/** 비운 칸은 null(DB 는 «있으면 한 글자 이상») — label 은 조사까지(«건물은») */
const optional = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} ${max}자까지입니다.`)
    .transform(v => v || null);

export const churchLocationSaveSchema = z.object({
  address: z.string().trim().min(1, '주소를 넣어 주세요.').max(100, '주소는 100자까지입니다.'),
  addressDetail: optional(60, '건물은'),
  phone: z
    .string()
    .trim()
    .min(1, '전화번호를 넣어 주세요.')
    // 비었으면 «넣어 주세요» 하나만
    .refine(v => !v || PHONE.test(v), '전화번호는 숫자와 - 로 적어 주세요.'),
  /** 응대 시간 · 주차 · 대중교통 — 줄바꿈 그대로(화면이 줄마다 나눠 그린다) */
  phoneHours: optional(100, '응대 시간은'),
  fax: z
    .string()
    .trim()
    .refine(v => !v || PHONE.test(v), '팩스 번호는 숫자와 - 로 적어 주세요.')
    .transform(v => v || null),
  email: z
    .string()
    .trim()
    .max(100, '이메일은 100자까지입니다.')
    .refine(v => !v || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), '이메일 주소를 확인해 주세요.')
    .transform(v => v || null),
  parking: optional(200, '주차는'),
  transit: optional(200, '대중교통은'),
  /** 화면이 열었을 때의 수정 시각(동시 수정 막기) */
  updatedAt: z.string(),
});

export type ChurchLocationSave = z.input<typeof churchLocationSaveSchema>;
