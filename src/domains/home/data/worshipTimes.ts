// 예배 시간표의 모양 · 표 묶음(순수). 값은 DB(worship_services — 관리자 «예배 시간표»)가 정본이다(2026-11-30, 코드의 표를 옮김).
import type { DepartmentSlug } from '@/domains/next-generation/config/departmentSlug';

/** 예배 요일 — 표에서 요일별로 묶는 기준 */
export type WorshipDay = '주일' | '새벽' | '수요일' | '금요일';

export interface WorshipServiceSummary {
  /** DB 줄 id(목록 key) */
  id: string;
  name: string;
  place: string;
  time: string;
  day: WorshipDay;
  /** 정기 주일 외 반복 안내 (예: 새벽예배 '월~금') */
  note?: string;
  /** 다음세대 예배(부서 줄) — 표에서 장년과 나눠 그린다 */
  gen: boolean;
  /** 부서 줄이면 그 부서(공개 주소 값), 장년은 null */
  department: DepartmentSlug | null;
}

// ── 시간 표기 헬퍼 ────────────────────────────────────────────
/** '오전 7:00' → '7:00' */
export const stripPeriod = (t: string) => t.replace('오전 ', '').replace('오후 ', '');
/** '오전 7:00' → '오전' */
export const periodKo = (t: string) => (t.includes('오전') ? '오전' : '오후');
/** 정렬용 분 단위 변환 */
export const toMinutes = (t: string) => {
  const pm = t.includes('오후');
  const [h, m] = stripPeriod(t).split(':').map(Number);
  // 정오(오후 12시)는 그대로 12, 자정(오전 12시)은 0
  const hour = (h % 12) + (pm ? 12 : 0);
  return hour * 60 + m;
};

// ── 요일별 파생 ──────────────────────────────────────────────
/** 그 요일의 예배를 시간 순으로 — 같은 시각은 받은 순서(장년 → 부서 나이 순) 유지 */
const on = (list: readonly WorshipServiceSummary[], day: WorshipDay) =>
  list.filter(s => s.day === day).sort((a, b) => toMinutes(a.time) - toMinutes(b.time));

export type WorshipTable = {
  /** 주일 시각(중복 제거 후 정렬) */
  SUNDAY_TIMES: string[];
  /** 해당 시각의 주일 예배들 */
  sundayAt: (t: string) => WorshipServiceSummary[];
  /** 주중·새벽 예배 요일 묶음 — 한 요일 안에서는 장년 → 다음세대 순. 예배가 없는 요일은 뺀다 */
  WEEKDAY_SECTIONS: { day: string; services: WorshipServiceSummary[] }[];
  /** 요일별 전체 묶음(휴대폰 표) — 주일만 장년·다음세대 두 줄로 나뉜다. 빈 묶음 · 빈 줄은 뺀다 */
  DAY_SECTIONS: {
    day: string;
    lanes: { label?: string; services: WorshipServiceSummary[] }[];
  }[];
};

/**
 * 예배 목록(DB — worshipSchedule.rowsToWorshipServices) → 시간표 표가 쓰는 묶음. 받은 순서가 «같은 시각» 안의 순서다.
 * 순수 함수.
 */
export const buildWorshipTable = (services: readonly WorshipServiceSummary[]): WorshipTable => {
  const adult = services.filter(s => !s.gen);
  const gen = services.filter(s => s.gen);
  const sundayAll = [...on(adult, '주일'), ...on(gen, '주일')];
  const weekday = (
    [
      ['매일 새벽', '새벽'],
      ['수요일', '수요일'],
      ['금요일', '금요일'],
    ] as const
  )
    .map(([day, key]) => ({ day, services: [...on(adult, key), ...on(gen, key)] }))
    .filter(sec => sec.services.length > 0);
  const sundayLanes = [
    { label: '장년', services: on(adult, '주일') },
    { label: '다음세대', services: on(gen, '주일') },
  ].filter(l => l.services.length > 0);
  return {
    SUNDAY_TIMES: [...new Set(sundayAll.map(s => s.time))].sort(
      (a, b) => toMinutes(a) - toMinutes(b)
    ),
    sundayAt: t => sundayAll.filter(s => s.time === t),
    WEEKDAY_SECTIONS: weekday,
    DAY_SECTIONS: [
      ...(sundayLanes.length > 0 ? [{ day: '주일', lanes: sundayLanes }] : []),
      ...weekday.map(sec => ({ day: sec.day, lanes: [{ services: sec.services }] })),
    ],
  };
};
