// 새가족 안내의 값(2026-12-07 — 관리자 «새가족 › 안내», DB newcomer_guide 한 줄): 홈 «처음 오신 분께»(배경 사진 · 윗줄 · 제목 ·
// 소개 글)와 등록·문의 창 «새가족 과정 안내»(등록 절차 · 새가족 과정). 배경 사진이 비면 null — 화면이 레포의 사진을 쓴다. 순수 함수.
import type { UploadedPhoto } from '@/shared/lib/photoVariant';
import { bySort, toUploadedPhoto } from '@/shared/lib/uploadedPhoto';

export type GuideStep = { title: string; desc: string };
/** 새가족 과정 한 주 — 주 이름(«1주»)은 순서로 붙인다(weekLabel) */
export type GuideWeek = { title: string; desc: string };

export type NewcomerGuideData = {
  eyebrow: string;
  heading: string;
  lead: string;
  steps: GuideStep[];
  weeks: GuideWeek[];
  /** 배경 사진 — null 이면 레포의 사진 */
  bg: UploadedPhoto | null;
};

/** DB 의 처음 값(reference.sql)과 같다 — DB 를 한 번도 읽지 못했을 때(장애 대비 · 빌드) */
export const NEWCOMER_GUIDE_DEFAULTS: NewcomerGuideData = {
  eyebrow: 'NEW FAMILY',
  heading: '처음 오신 분께',
  lead: '등록부터 교구 편성까지, 새가족이 교회에 정착하는 과정을 안내합니다.',
  steps: [
    {
      title: '등록카드',
      desc: '교회에 소속되기 위한 등록카드를 작성합니다. 예배당 내 안내위원의 안내를 받으실 수 있습니다.',
    },
    {
      title: '담당교역자 만남',
      desc: '새가족 담당교역자와 만나 신앙상담과 교회에 대한 간략한 소개를 받습니다.',
    },
    { title: '새가족 심방', desc: '등록을 마친 후 이른 시일 내 가정을 심방합니다.' },
    {
      title: '새가족 5주 과정',
      desc: '5주 과정(새생명의 길·새생활의 길)을 통해 하나님과 교회, 이웃을 알아갑니다.',
    },
    {
      title: '새가족 수료식',
      desc: '5주 과정을 마친 분들은 수료식을 통해 각 교구로 편성됩니다.',
    },
    {
      title: '교구 편성',
      desc: '상황에 맞는 교구로 편성되어 새로운 가족들과 교제하며 신앙이 성장하도록 돕습니다.',
    },
  ],
  weeks: [
    { title: '교회 소개', desc: '성복교회의 목회자와 기관, 부서 등을 소개합니다.' },
    {
      title: '우리가 믿는 하나님',
      desc: '창조주 성부, 구원자 성자, 구원을 완성하시는 성령 하나님을 배웁니다.',
    },
    {
      title: '우리가 믿는 성경',
      desc: '성경이 무엇인지 배워 인생을 살아가는 기준을 세웁니다.',
    },
    {
      title: '우리가 섬기는 교회',
      desc: '공동체인 교회를 배우고 좋은 구성원이 되기 위해 훈련합니다.',
    },
    {
      title: '우리의 신앙생활',
      desc: '기독교인의 삶과 신앙생활의 어려움을 이기는 힘을 배웁니다.',
    },
  ],
  bg: null,
};

type FileRow = {
  path: string;
  kind: string;
  width: number | null;
  height: number | null;
  alt: string | null;
  sort: number;
  variants: unknown;
};

export type NewcomerGuideRow = {
  eyebrow: string;
  heading: string;
  lead: string;
  /** jsonb — 모양은 화면 입력이 지킨다. 여기서 다시 거른다 */
  steps: unknown;
  weeks: unknown;
  bg: { files: FileRow[] } | null;
};

const text = (v: unknown) => (typeof v === 'string' ? v : '');

/** jsonb 줄 목록 → 제목이 있는 항목만 */
const items = (raw: unknown): Record<string, unknown>[] =>
  Array.isArray(raw)
    ? raw.filter(
        (o): o is Record<string, unknown> =>
          !!o && typeof o === 'object' && typeof (o as { title?: unknown }).title === 'string'
      )
    : [];

/** jsonb 등록 절차 → 줄 목록(관리자 화면도 쓴다) */
export const guideSteps = (raw: unknown): GuideStep[] =>
  items(raw).map(o => ({ title: text(o.title), desc: text(o.desc) }));

/** jsonb 새가족 과정 → 줄 목록(관리자 화면도 쓴다) */
export const guideWeeks = (raw: unknown): GuideWeek[] =>
  items(raw).map(o => ({ title: text(o.title), desc: text(o.desc) }));

/** DB 행 → 화면 값. 목록이 비면(모양이 틀린 줄뿐) 기본 목록 — 창이 비지 않게 */
export const rowToNewcomerGuide = (baseUrl: string, row: NewcomerGuideRow): NewcomerGuideData => {
  const steps = guideSteps(row.steps);
  const weeks = guideWeeks(row.weeks);
  const first = bySort(row.bg?.files ?? []).find(f => f.kind === 'IMAGE');
  return {
    eyebrow: row.eyebrow,
    heading: row.heading,
    lead: row.lead,
    steps: steps.length > 0 ? steps : NEWCOMER_GUIDE_DEFAULTS.steps,
    weeks: weeks.length > 0 ? weeks : NEWCOMER_GUIDE_DEFAULTS.weeks,
    bg: first ? toUploadedPhoto(baseUrl, first) : null,
  };
};

/** 등록 절차 번호 — 순서로(01 · 02 …) */
export const stepNo = (index: number) => String(index + 1).padStart(2, '0');

/** 새가족 과정 주 이름 — 순서로(1주 · 2주 …). 줄을 빼거나 옮겨도 제목의 주 수와 맞는다 */
export const weekLabel = (index: number) => `${index + 1}주`;

/**
 * 윗줄이 영문 · 숫자 · 기호뿐인가 — 홈은 영문 윗줄을 작은 고정폭 글꼴 · 넓은 자간으로 그린다(«NEW FAMILY»). 한글이 들어오면
 * 그 모양은 13px 아래 한글이 되므로(DESIGN.md 한글 타이포) 본문 글꼴로 그린다
 */
export const eyebrowIsLatin = (text: string) => !/[\u3131-\u318E\uAC00-\uD7A3]/.test(text);

/** «새가족 5주 과정» — 주 수는 줄 수 */
export const courseHeading = (weeks: readonly GuideWeek[]) => `새가족 ${weeks.length}주 과정`;
