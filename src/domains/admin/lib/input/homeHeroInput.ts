// 홈 히어로 저장의 입력(화면 · Server Action 이 같은 스키마, 설계 6.12). 종류는 사진 · 유튜브, 대표 사진은 어느 종류에서나
// 꼭 한 장(영상 전 · 좁은 화면 · 동작 줄이기 · 사진 띠에 내려앉는 카드). 유튜브는 주소나 id 를 받아 영상 id 로 바꾼다.
// LP 영상(홈 턴테이블)은 홈 화면(homePageInput)이 맡는다(2026-12-07). 칸 제한은 DB check 와 같다.
import { parseYoutubeVideoId } from '@/shared/lib/youtube';
import { z } from 'zod';

import { fileItemSchema } from './fileInput';
import { isCalendarDate } from '@/shared/lib/seoulDate';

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
    /** 화면이 열었을 때의 수정 시각(동시 수정 막기) — 새로 만들 때는 빈 값 */
    updatedAt: z.string(),
  })
  .transform((v, ctx) => {
    // 두 칸을 모두 본 뒤 틀린 칸마다 오류를 단다 — 하나씩 고치며 여러 번 저장하지 않게
    const videoId = v.kind === 'PHOTO' ? null : parseYoutubeVideoId(v.video);
    if (v.kind === 'YOUTUBE' && !videoId)
      ctx.addIssue({ code: 'custom', path: ['video'], message: '유튜브 주소를 넣어 주세요.' });
    // 있는 날짜만(2월 31일 등은 DB 에서 오류가 된다)
    const day = { test: isCalendarDate };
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
    if ((v.kind === 'YOUTUBE' && !videoId) || !periodOk) return z.NEVER;
    return {
      ...v,
      showFrom: v.periodOn ? v.showFrom : null,
      showUntil: v.periodOn ? v.showUntil : null,
      videoId: videoId ?? null,
    };
  });
