// 매주 올리는 글의 «올리기 전 확인»(2026-11-30 C안 — 사용자 결정) — 놓치기 쉬운 것을 화면이 대신 본다. 저장을 막는 것(error)과
// 알려만 주는 것(warn), 맞은 것(ok). 막는 것은 저장 규칙(입력 검사 · DB)도 따로 막는다 — 이 목록은 미리 보여 줄 뿐이다. 순수 함수.

export type UploadCheck = { level: 'ok' | 'warn' | 'error'; text: string };

type Page = { width: number | null; height: number | null; originalName: string };

const DAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

/** «YYYY-MM-DD» → 그날의 요일 번호(0 = 일) — 시간대가 끼지 않게 UTC 로 */
const dayOf = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};
const monthDay = (iso: string) => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일`;

/** 주보 — 주일 날짜인지 · 같은 날 주보가 있는지 · 장수가 지난주와 같은지 · 펼친 두 면(가로) 그림인지 */
export const bulletinChecks = ({
  date,
  pages,
  existingDates,
  last,
}: {
  date: string;
  pages: readonly Page[];
  /** 이미 있는 주보의 날짜(고치는 주보는 뺀다) — 읽지 못했으면 null(«같은 날 주보» 를 판단하지 않는다) */
  existingDates: readonly string[] | null;
  /** 지난(가장 최근) 주보 — 없으면 null */
  last: { date: string; pages: number } | null;
}): UploadCheck[] => {
  const portrait = pages.flatMap((p, i) =>
    p.width && p.height && p.height > p.width ? [i + 1] : []
  );
  return [
    !date
      ? { level: 'error', text: '주일 날짜를 골라 주세요.' }
      : dayOf(date) === 0
        ? { level: 'ok', text: `${monthDay(date)}은 주일입니다.` }
        : {
            level: 'warn',
            text: `${monthDay(date)}은 ${DAYS[dayOf(date)]}입니다. 주일 날짜가 맞는지 확인해 주세요.`,
          },
    ...(existingDates === null
      ? []
      : [
          date && existingDates.includes(date)
            ? {
                level: 'error' as const,
                text: `${monthDay(date)} 주보가 이미 있습니다. 그 주보를 고치거나 날짜를 바꿔 주세요.`,
              }
            : { level: 'ok' as const, text: '같은 날 주보가 없습니다.' },
        ]),
    pages.length === 0
      ? { level: 'error', text: '주보 파일을 올려 주세요.' }
      : !last
        ? { level: 'ok', text: `주보 파일 ${pages.length}장.` }
        : pages.length === last.pages
          ? { level: 'ok', text: `주보 파일 ${pages.length}장 — 지난주와 같습니다.` }
          : {
              level: 'warn',
              text: `주보 파일 ${pages.length}장 — 지난주(${monthDay(last.date)})는 ${last.pages}장이었습니다.`,
            },
    // 파일이 없으면 볼 그림이 없다
    ...(pages.length === 0
      ? []
      : [
          portrait.length === 0
            ? { level: 'ok' as const, text: '모두 펼친 두 면(가로) 그림입니다.' }
            : {
                level: 'warn' as const,
                text: `${portrait.join(' · ')}번째 장이 세로 그림입니다. 펼친 두 면을 한 장으로 올렸는지 확인해 주세요.`,
              },
        ]),
  ];
};

/** 앨범 — 제목 · 같은 제목 · 장수(한도) · 목록 썸네일이 될 첫 장 */
export const albumChecks = ({
  title,
  images,
  existingTitles,
  max,
}: {
  title: string;
  images: readonly Page[];
  /** 이미 있는 앨범의 제목(고치는 앨범은 뺀다) */
  existingTitles: readonly string[];
  max: number;
}): UploadCheck[] => {
  const t = title.trim();
  const checks: UploadCheck[] = [
    !t
      ? { level: 'error', text: '제목을 적어 주세요.' }
      : existingTitles.some(x => x.trim() === t)
        ? { level: 'warn', text: '같은 제목의 앨범이 이미 있습니다. 다른 행사인지 확인해 주세요.' }
        : { level: 'ok', text: '제목이 있습니다.' },
  ];
  if (images.length === 0) return [...checks, { level: 'error', text: '사진을 올려 주세요.' }];
  return [
    ...checks,
    { level: 'ok', text: `사진 ${images.length}장(${max}장까지).` },
    ...(images.length >= max
      ? [
          {
            level: 'warn' as const,
            text: `${max}장이 다 찼습니다. 더 올리려면 앨범을 나눠 주세요.`,
          },
        ]
      : []),
    { level: 'ok', text: `1장(${images[0].originalName})이 목록 썸네일이 됩니다.` },
  ];
};

/** 지난주 주보 — 고른 날짜보다 앞선 다른 주보 중 가장 늦은 것(날짜가 비거나 없으면 null) */
export const previousBulletin = <T extends { date: string }>(
  others: readonly T[],
  date: string
): T | null =>
  date
    ? (others
        .filter(o => o.date < date)
        .reduce<T | null>((best, o) => (!best || o.date > best.date ? o : best), null) ?? null)
    : null;

/**
 * 다른 주보(휴지통 제외 · 고치는 주보 빼고)의 날짜 · 장수 — 최근 것부터 정해 둔 수까지만 받는다(서버가 한 번에 주는 줄 수에
 * 아무 줄에서나 잘리지 않게). since: 다 받지 못했을 때 받은 것 중 가장 이른 날짜(그보다 이른 날은 모른다), 다 받았으면 null
 */
export type OtherBulletins = { list: { date: string; pages: number }[]; since: string | null };

/**
 * 고른 날짜의 «같은 날 주보 · 지난주» 재료(bulletinChecks 의 existingDates · last). 받은 범위보다 이른 날이면 «같은 날» 을
 * 판단하지 않는다(null — 범위 밖에 있을 수 있어 «없습니다» 로 잘못 보이지 않게). 읽지 못했으면(null) 둘 다 판단하지 않는다
 */
export const bulletinNeighbors = (
  others: OtherBulletins | null,
  date: string
): { existingDates: string[] | null; last: { date: string; pages: number } | null } => {
  if (!others) return { existingDates: null, last: null };
  const outside = others.since !== null && date !== '' && date < others.since;
  return {
    existingDates: outside ? null : others.list.map(o => o.date),
    last: previousBulletin(others.list, date),
  };
};
