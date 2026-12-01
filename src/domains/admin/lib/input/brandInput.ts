// 로고 · 파비콘 저장의 입력(화면 · Server Action 이 같은 스키마, 2026-12-01). 로고 · 파비콘은 그림 한 장까지 — 비우면 지금 모습
// (파란 점 · 교회 아이콘 · 레포 파비콘). 로고를 올리면 로고가 교회 이름을 대신해 «이름 보이기» 칸은 없다. 파비콘은 «로고와 같게»(LOGO)면 따로 올린 그림을 저장하지 않는다.
import { z } from 'zod';

import { fileItemSchema } from './fileInput';

const oneImage = (label: string) =>
  z
    .array(fileItemSchema('brand'))
    .max(1, `${label}는 한 장입니다.`)
    .refine(fs => fs.every(f => f.kind === 'IMAGE'), `${label}는 그림 파일입니다.`);

export const brandSaveSchema = z
  .object({
    logo: oneImage('로고'),
    faviconFrom: z.enum(['LOGO', 'OWN']),
    favicon: oneImage('파비콘'),
    /** 화면이 열었을 때의 수정 시각(동시 수정 막기) */
    updatedAt: z.string().min(1),
  })
  .transform(v => (v.faviconFrom === 'LOGO' ? { ...v, favicon: [] } : v));

export type BrandSaveInput = z.input<typeof brandSaveSchema>;
