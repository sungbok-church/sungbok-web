// 홈 화면 저장의 입력(화면 · Server Action 이 같은 스키마, 2026-12-07 — DB home_page 한 줄). 표어 · 사진 띠 · 청년 예배 LP.
// LP(영상 · 윗줄 · 제목 · 채널 링크)는 홈 히어로에서 옮겨 왔다. 칸 제한은 DB check 와 같다.
import { parseYoutubeVideoId } from '@/shared/lib/youtube';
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
    /** 청년 예배 영상(홈 LP 턴테이블)의 유튜브 주소나 id — 늘 있어야 한다 */
    youthVideo: z.string().trim().max(200),
    youthEyebrow: z.string().trim().max(60, '윗줄은 60자까지입니다.'),
    youthTitle: z
      .string()
      .trim()
      .min(1, '청년 예배 영상의 제목을 넣어 주세요.')
      .max(40, '청년 예배 영상의 제목은 40자까지입니다.'),
    /** 오른쪽 아래 채널 링크 — 끄면 이름 · 주소를 저장하지 않는다 */
    youthChannelOn: z.boolean(),
    youthChannelLabel: z.string().trim().max(40, '채널 이름은 40자까지입니다.'),
    youthChannelHref: z.string().trim().max(300, '주소는 300자까지입니다.'),
    /** 모이는 때 · 곳 — 비우면 그 줄을 그리지 않는다 */
    youthWhen: optional(60, '모이는 때 · 곳은 60자까지입니다.'),
    /** 화면이 열었을 때의 수정 시각(동시 수정 막기) */
    updatedAt: z.string(),
  })
  .transform((v, ctx) => {
    // 칸을 모두 본 뒤 틀린 칸마다 오류를 단다 — 하나씩 고치며 여러 번 저장하지 않게
    const accentOk = !v.mottoAccent || v.mottoText.includes(v.mottoAccent);
    if (!accentOk)
      ctx.addIssue({
        code: 'custom',
        path: ['mottoAccent'],
        message: '표어 안에 있는 낱말을 넣어 주세요.',
      });
    const youthVideoId = parseYoutubeVideoId(v.youthVideo);
    if (!youthVideoId)
      ctx.addIssue({
        code: 'custom',
        path: ['youthVideo'],
        message: '청년 예배 영상의 유튜브 주소를 넣어 주세요.',
      });
    // 채널 링크를 켰으면 이름 · https 주소가 꼭 있어야 한다(DB 도 둘이 함께 있거나 함께 없다)
    const hrefOk = /^https:\/\/\S+$/.test(v.youthChannelHref);
    if (v.youthChannelOn && !v.youthChannelLabel)
      ctx.addIssue({
        code: 'custom',
        path: ['youthChannelLabel'],
        message: '채널 이름을 넣어 주세요.',
      });
    if (v.youthChannelOn && !hrefOk)
      ctx.addIssue({
        code: 'custom',
        path: ['youthChannelHref'],
        message: 'https:// 로 시작하는 주소를 넣어 주세요.',
      });
    const channelOk = !v.youthChannelOn || (v.youthChannelLabel && hrefOk);
    if (!accentOk || !youthVideoId || !channelOk) return z.NEVER;
    return {
      ...v,
      youthVideoId,
      youthChannel: v.youthChannelOn
        ? { label: v.youthChannelLabel, href: v.youthChannelHref }
        : null,
    };
  });

export type HomePageSave = z.input<typeof homePageSaveSchema>;
