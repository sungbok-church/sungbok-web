// 원로 · 담임목사 저장의 입력(화면 · Server Action 이 같은 스키마, 2026-12-07 — DB pastors 두 줄). 칸 제한은 DB check 와 같다.
import { z } from 'zod';

import { fileItemSchema } from './fileInput';

/** 주소의 직분(/admin/pastors/lead · emeritus) → DB 직분 */
export const pastorRoleSchema = z
  .enum(['lead', 'emeritus'])
  .transform(r => (r === 'lead' ? 'LEAD' : 'EMERITUS'));

const required = (max: number, missing: string, tooLong: string) =>
  z.string().trim().min(1, missing).max(max, tooLong);

/** 사진 · 서명 — 그림 한 장, 비우면 기본 그림(레포) */
const oneImage = (label: string) =>
  z
    .array(fileItemSchema('pastors'))
    .max(1, `${label} 한 장입니다.`)
    .refine(fs => fs.every(f => f.kind === 'IMAGE'), `${label} 그림 파일만 넣습니다.`);

export const pastorSaveSchema = z.object({
  name: required(20, '이름을 넣어 주세요.', '이름은 20자까지입니다.'),
  salutation: required(20, '첫 줄을 넣어 주세요.', '첫 줄은 20자까지입니다.'),
  headline: required(120, '큰 글을 넣어 주세요.', '큰 글은 120자까지입니다.'),
  /** 인사말 — 빈 줄이 문단, 줄바꿈이 줄(그대로 둔다) */
  greeting: required(3000, '인사말을 넣어 주세요.', '인사말은 3000자까지입니다.'),
  photo: oneImage('사진은'),
  sign: oneImage('서명은'),
  /** 화면이 열었을 때의 수정 시각(동시 수정 막기) */
  updatedAt: z.string(),
});

export type PastorSave = z.input<typeof pastorSaveSchema>;
