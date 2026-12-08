// 양육·훈련의 값(2026-12-07 — 관리자 «교회소개 › 양육·훈련», DB training_page 한 줄): 코스(기초 · 성장 · 섬김) › 과정(이름 · 주 ·
// 설명). 출처는 처음 홈페이지 게시판 0109 의 안내 그림(2025-04). 신청 · 일정은 자료가 없어 두지 않는다. 순수 함수 · 데이터.

export type Course = { name: string; weeks: number; description: string };
export type Stage = { title: string; courses: Course[] };

const obj = (o: unknown): o is Record<string, unknown> => !!o && typeof o === 'object';

/** jsonb 코스 목록 → 화면 값. 모양이 틀린 과정 · 과정이 없는 코스는 빼고, 남는 것이 없으면 기본값 */
export const trainingStages = (raw: unknown): Stage[] => {
  const stages = (Array.isArray(raw) ? raw.filter(obj) : [])
    .filter(s => typeof s.title === 'string' && s.title)
    .map(s => ({
      title: s.title as string,
      courses: (Array.isArray(s.courses) ? s.courses.filter(obj) : [])
        .filter(c => typeof c.name === 'string' && c.name && Number.isInteger(c.weeks))
        .map(c => ({
          name: c.name as string,
          weeks: c.weeks as number,
          description: typeof c.description === 'string' ? c.description : '',
        })),
    }))
    .filter(s => s.courses.length > 0);
  return stages.length > 0 ? stages : TRAINING_DEFAULTS;
};

/** DB 의 처음 값(reference.sql)과 같다 — DB 를 한 번도 읽지 못했을 때(장애 대비 · 빌드) */
export const TRAINING_DEFAULTS: Stage[] = [
  {
    title: '기초코스',
    courses: [
      {
        name: '새가족 훈련',
        weeks: 5,
        description:
          '새로 방문하신 교우와 한가족이 되기 위한 훈련 과정입니다. 훈련을 통해 교회를 소개받고 교구에 배정되며, 복음의 기초를 쌓게 됩니다.',
      },
    ],
  },
  {
    title: '성장코스',
    courses: [
      {
        name: '일대일 양육',
        weeks: 16,
        description:
          '일대일 리더와 함께하는 훈련과정입니다. 훈련을 통해서 복음의 핵심을 배우고 신앙인의 삶을 함께 살아보며 체득하는 시간입니다. 또한 일대일 양육을 통해 평생을 동역하게 될 신앙의 동역자를 만나는 귀한 경험을 하게 될 것입니다.',
      },
    ],
  },
  {
    title: '섬김코스',
    courses: [
      {
        name: '교사대학',
        weeks: 8,
        description:
          '교육부서의 선생님들과 리더들을 세우기 위한 훈련과정입니다. 훈련을 통해 학습자를 이해하고 교수자로서 개발되며, 소그룹 진행과 소통 방법 등을 연습합니다. 훈련을 마치게 되면 맡겨진 영혼들을 사랑으로 품고 믿음의 도약을 돕는 교사로 설 수 있게 됩니다.',
      },
      {
        name: '임직자 학교',
        weeks: 8,
        description:
          '임직자들을 길러내기 위한 훈련과정입니다. 훈련으로 교회를 섬기고 이끌 귀한 리더십을 세웁니다. 교회의 임직자가 되기 위해서 예배와 기도로 다른 이들의 본이 되며, 말씀을 통해 하나님을 배우고, 형제자매에게 사랑을 실천합니다.',
      },
    ],
  },
];
