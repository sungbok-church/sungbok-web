// 홈 히어로 저장의 입력(화면 · Server Action 이 같은 스키마, 설계 6.12). 종류는 사진 · 유튜브, 대표 사진은 어느 종류에서나
// 꼭 한 장(영상 전 · 좁은 화면 · 동작 줄이기 · 사진 띠에 내려앉는 카드). 유튜브는 주소나 id 를 받아 영상 id 로 바꾼다.
// LP 영상(홈 턴테이블)은 영상 · 위 글자(윗줄 · 제목) · 채널 칩(글자 · 주소, 끌 수 있다)을 함께 고친다. 칸 제한은 DB check 와 같다.
import { parseYoutubeVideoId } from '@/domains/resources/api/resourceInput';
import { z } from 'zod';

import { fileItemSchema } from './fileInput';

export const homeHeroSaveSchema = z
  .object({
    /** 모습의 이름(«기본» · «성탄 2026», 2026-12-01 시안 B) */
    name: z.string().trim().min(1, '이름을 넣어 주세요.').max(40, '이름은 40자까지입니다.'),
    /** 보이는 기간 — 켜면 그 기간(서울 날짜, 첫날 · 끝날 포함)에만 홈에 보인다. «기본» 에는 없다 */
    periodOn: z.boolean(),
    showFrom: z.string(),
    showUntil: z.string(),
    kind: z.enum(['PHOTO', 'YOUTUBE']),
    photo: z
      .array(fileItemSchema('home-hero'))
      .min(1, '대표 사진을 올려 주세요.')
      .max(1, '대표 사진은 한 장입니다.')
      .refine(fs => fs.every(f => f.kind === 'IMAGE'), '대표 사진은 그림 파일입니다.'),
    /** 유튜브 주소나 영상 id — 사진이면 무시한다 */
    video: z.string().trim().max(200),
    /** 청년 예배 영상(홈 LP 턴테이블)의 유튜브 주소나 id — 늘 있어야 한다 */
    youthVideo: z.string().trim().max(200),
    /** LP 영상 위 글자(2026-12-01) — 작은 윗줄(비어도 된다) · 큰 제목 */
    youthEyebrow: z.string().trim().max(60, '윗줄은 60자까지입니다.'),
    youthTitle: z
      .string()
      .trim()
      .min(1, 'LP 영상 제목을 넣어 주세요.')
      .max(40, 'LP 영상 제목은 40자까지입니다.'),
    /** 오른쪽 아래 채널 칩 — 끄면 글자 · 주소를 저장하지 않는다 */
    youthChannelOn: z.boolean(),
    youthChannelLabel: z.string().trim().max(40, '채널 칩 글자는 40자까지입니다.'),
    youthChannelHref: z.string().trim().max(300, '주소는 300자까지입니다.'),
    /** 화면이 열었을 때의 수정 시각(동시 수정 막기) — 새로 만들 때는 빈 값 */
    updatedAt: z.string(),
  })
  .transform((v, ctx) => {
    // 두 칸을 모두 본 뒤 틀린 칸마다 오류를 단다 — 하나씩 고치며 여러 번 저장하지 않게
    const videoId = v.kind === 'PHOTO' ? null : parseYoutubeVideoId(v.video);
    const youthVideoId = parseYoutubeVideoId(v.youthVideo);
    if (v.kind === 'YOUTUBE' && !videoId)
      ctx.addIssue({ code: 'custom', path: ['video'], message: '유튜브 주소를 넣어 주세요.' });
    if (!youthVideoId)
      ctx.addIssue({
        code: 'custom',
        path: ['youthVideo'],
        message: '청년 예배 영상의 유튜브 주소를 넣어 주세요.',
      });
    // 채널 칩을 켰으면 글자 · https 주소가 꼭 있어야 한다(DB 도 둘이 함께 있거나 함께 없다)
    const channelOk =
      !v.youthChannelOn || (v.youthChannelLabel && /^https:\/\/\S+$/.test(v.youthChannelHref));
    if (v.youthChannelOn && !v.youthChannelLabel)
      ctx.addIssue({
        code: 'custom',
        path: ['youthChannelLabel'],
        message: '채널 칩 글자를 넣어 주세요.',
      });
    if (v.youthChannelOn && !/^https:\/\/\S+$/.test(v.youthChannelHref))
      ctx.addIssue({
        code: 'custom',
        path: ['youthChannelHref'],
        message: 'https:// 로 시작하는 주소를 넣어 주세요.',
      });
    // 있는 날짜만(2월 31일 등은 DB 에서 오류가 된다)
    const day = {
      test: (d: string) =>
        /^\d{4}-\d{2}-\d{2}$/.test(d) &&
        !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) &&
        new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d,
    };
    if (v.periodOn && !day.test(v.showFrom))
      ctx.addIssue({ code: 'custom', path: ['showFrom'], message: '시작일을 골라 주세요.' });
    if (v.periodOn && !day.test(v.showUntil))
      ctx.addIssue({ code: 'custom', path: ['showUntil'], message: '끝일을 골라 주세요.' });
    const periodOk =
      !v.periodOn || (day.test(v.showFrom) && day.test(v.showUntil) && v.showFrom <= v.showUntil);
    if (v.periodOn && day.test(v.showFrom) && day.test(v.showUntil) && v.showFrom > v.showUntil)
      ctx.addIssue({
        code: 'custom',
        path: ['showUntil'],
        message: '끝일은 시작일과 같거나 뒤여야 합니다.',
      });
    if ((v.kind === 'YOUTUBE' && !videoId) || !youthVideoId || !channelOk || !periodOk)
      return z.NEVER;
    return {
      ...v,
      showFrom: v.periodOn ? v.showFrom : null,
      showUntil: v.periodOn ? v.showUntil : null,
      videoId: videoId ?? null,
      youthVideoId,
      youthChannel: v.youthChannelOn
        ? { label: v.youthChannelLabel, href: v.youthChannelHref }
        : null,
    };
  });

export type HomeHeroSaveInput = z.input<typeof homeHeroSaveSchema>;
