// 설교 목록 계산(순수) — 정렬·검색·시리즈 묶기. 서버가 한 번 실어 보낸 설교 배열을 화면에서 그대로 다룬다
// (목록을 바꿀 때마다 서버·유튜브를 부르지 않는다).
import { includesAtBoundary, tightColon, verseForm } from '@/shared/lib/verseSearch';

import { SINGLES } from './sermonParse';
import type { Sermon, SermonSeries } from './worshipVideo.types';
import { dotDate } from '@/shared/lib/seoulDate';

/** 전체 목록을 한 번에 더 보여 주는 편수(처음에도 이만큼). */
export const PAGE_STEP = 12;

export type ListQuery = {
  q: string;
  /** 시리즈 이름. '' 이면 전체 */
  series: string;
  sort: 'new' | 'old';
};

/** 날짜 최신순, 같은 날은 회차 큰 순. 서버가 이 순서로 내려 주고 화면은 이 순서를 믿는다. */
export const sortSermons = (list: readonly Sermon[]): Sermon[] =>
  [...list].sort((a, b) => b.date.localeCompare(a.date) || (b.no ?? 0) - (a.no ?? 0));

/** 검색어를 본문 표기에 맞춘다 — «12장» → «12:», «13장 4절» → «13:4». 소문자·앞뒤 공백 제거. */
export const searchKey = (q: string): string => verseForm(q.trim());

/** 목록을 거르는 방식 — 페이지마다 다르다(config/videoPageProfile). 주지 않으면 예배 설교 목록의 규칙. */
export type ListOptions = {
  /** 칩이 가리키는 것 — series: 시리즈·분류 이름(기본), year: 연도(«2026년») */
  chips?: 'series' | 'year';
  /** 날짜로도 찾는다(«10.25») */
  searchDate?: boolean;
};

/** 달력 날짜(YYYY-MM-DD)의 연도 — «2026년». 연도 칩과, 제목이 곧 날짜인 영상(주일광고)의 줄 표시에 쓴다. */
export const yearLabel = (date: string): string => `${date.slice(0, 4)}년`;

/** 그 영상이 속한 칩 이름 */
const chipOf = (s: Sermon, chips: ListOptions['chips']) =>
  chips === 'year' ? yearLabel(s.date) : s.series;

/** 그 영상이 칩(묶음)에 드는지 — 예배 분류는 든 카테고리 모두(한 영상이 두 카테고리에 들 수 있다), 그 밖은 칩 이름 하나 */
const inChip = (s: Sermon, name: string, chips: ListOptions['chips']) =>
  s.categories && chips !== 'year' ? s.categories.includes(name) : chipOf(s, chips) === name;

const searchText = (s: Sermon, withDate?: boolean) =>
  [
    s.title,
    s.passage,
    s.series,
    s.occasion,
    s.no !== undefined && `${s.no}편`,
    withDate && dotDate(s.date),
  ]
    .filter(Boolean)
    .join(' ');

/** sermons 는 최신순이어야 한다(sortSermons). 오래된 순은 그 역순. */
export const filterSermons = (
  sermons: readonly Sermon[],
  query: ListQuery,
  options: ListOptions = {}
): Sermon[] => {
  const raw = tightColon(query.q.trim().toLowerCase());
  const key = searchKey(query.q);
  const list = sermons.filter(s => {
    if (query.series && !inChip(s, query.series, options.chips)) return false;
    if (!raw) return true;
    const text = searchText(s, options.searchDate);
    // 친 그대로(제목 속 «12장» 같은 글자) 또는 본문 표기로 바꾼 것(«12장» → «12:»)
    return tightColon(text.toLowerCase()).includes(raw) || includesAtBoundary(verseForm(text), key);
  });
  return query.sort === 'old' ? list.reverse() : list;
};

/**
 * 시리즈 목록 — 최근 편이 있는 시리즈부터. 단편 설교는 시리즈가 아닌 묶음이라 늘 맨 뒤. 입력 순서와 무관하다.
 * 예배 분류(카테고리가 있는 설교)는 카테고리마다 하나 — 편수는 든 영상 수(두 카테고리에 든 영상은 양쪽에 센다).
 */
export const buildSeries = (sermons: readonly Sermon[]): SermonSeries[] => {
  const map = new Map<string, SermonSeries>();
  for (const s of sermons) {
    for (const name of s.categories ?? [s.series]) {
      const cur = map.get(name);
      if (!cur) {
        map.set(name, { name, count: 1, latest: s.date, thumbnail: s.thumbnail });
        continue;
      }
      cur.count++;
      if (s.date > cur.latest) {
        cur.latest = s.date;
        cur.thumbnail = s.thumbnail;
      }
    }
  }
  const all = [...map.values()].sort((a, b) => b.latest.localeCompare(a.latest));
  return [...all.filter(x => x.name !== SINGLES), ...all.filter(x => x.name === SINGLES)];
};

/**
 * 목록 페이지의 칩 — series 면 시리즈(buildSeries), year 면 연도(최근 연도부터, 그 해의 편수·가장 최근 편).
 * sermons 는 최신순이어야 한다.
 */
export const buildChips = (
  sermons: readonly Sermon[],
  chips: NonNullable<ListOptions['chips']>,
  /** 관리자가 정한 카테고리 순서(ADR 0034 — fetchCategoryOrder) — 주면 이 순서가 먼저, 없는 것은 뒤에 원래 순서 */
  order?: readonly string[]
): SermonSeries[] => {
  const list = chipsOf(sermons, chips);
  if (!order?.length) return list;
  const at = (name: string) => {
    const i = order.indexOf(name);
    return i < 0 ? order.length : i;
  };
  // 정렬은 안정적이라 순서에 없는 것끼리는 원래(최근순) 순서를 지킨다
  return [...list].sort((a, b) => at(a.name) - at(b.name));
};

const chipsOf = (
  sermons: readonly Sermon[],
  chips: NonNullable<ListOptions['chips']>
): SermonSeries[] => {
  if (chips === 'series') return buildSeries(sermons);
  const map = new Map<string, SermonSeries>();
  for (const s of sermons) {
    const name = chipOf(s, 'year');
    const cur = map.get(name);
    if (cur) cur.count++;
    else map.set(name, { name, count: 1, latest: s.date, thumbnail: s.thumbnail });
  }
  return [...map.values()].sort((a, b) => b.latest.localeCompare(a.latest));
};

/**
 * 그 시리즈의 편 — 회차 큰 편부터. 날짜가 아니라 회차로 세운다: 설교일을 못 찾아 업로드 날짜를 쓴 편이 섞이면
 * 날짜순은 회차 순서와 어긋난다(이전/다음 편도 이 순서를 쓴다). 단편 설교는 회차가 없어 날짜순 그대로.
 * 예배 분류의 카테고리는 그 카테고리에 든 영상 모두를 날짜순 그대로(여러 시리즈가 섞여 회차로 세울 수 없다).
 */
export const seriesSermons = (sermons: readonly Sermon[], name: string): Sermon[] => {
  if (sermons.some(s => s.categories)) return sermons.filter(s => s.categories?.includes(name));
  const list = sermons.filter(s => s.series === name);
  return name === SINGLES ? list : list.sort((a, b) => (b.no ?? -1) - (a.no ?? -1));
};

/** 칩 줄에 보일 시리즈 — 최근 n개. 보고 있는 시리즈가 그 안에 없으면 마지막 자리에 넣는다. */
export const topSeries = (series: readonly SermonSeries[], current: string, n = 4) => {
  const top = series.slice(0, n);
  const cur = series.find(x => x.name === current);
  if (cur && !top.includes(cur)) top[top.length - 1] = cur;
  return top;
};

/** 전체 시리즈 고르기 상자의 묶음 — 최근 편의 연도별(최근 연도부터), 단편 설교는 맨 뒤 묶음. */
export const seriesByYear = (series: readonly SermonSeries[]): [string, SermonSeries[]][] => {
  const groups = new Map<string, SermonSeries[]>();
  for (const s of series) {
    const label = s.name === SINGLES ? '단편' : `${s.latest.slice(0, 4)}년`;
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label)!.push(s);
  }
  return [...groups];
};

/**
 * 이전(오래된)·다음(최신) 편 — 설교 목록에 보이는 순서(seriesSermons) 그대로: 시리즈는 회차, 단편 설교는 단편끼리 날짜.
 * 없는 쪽은 싣지 않는다.
 */
export const neighbors = (
  sermons: readonly Sermon[],
  id: string,
  /** true 면 묶음을 가르지 않고 전체 목록(최신순)에서 이웃한다 — 회차가 없는 영상(주일광고 등) */
  flat = false
): { older?: Sermon; newer?: Sermon } => {
  const cur = sermons.find(s => s.id === id);
  if (!cur) return {};
  const list = flat ? sermons : seriesSermons(sermons, cur.series);
  const i = list.indexOf(cur);
  const older = list[i + 1];
  const newer = list[i - 1];
  return { ...(older && { older }), ...(newer && { newer }) };
};

/**
 * 목록 페이지에 그릴 줄 — 조건이 하나도 없는 첫 화면(전체·최신순·검색 없음)에서는 맨 앞(최신 설교)을 뺀다.
 * 바로 위에 «최신 설교» 로 크게 보이므로 두 번 그리지 않는다. 조건을 걸면 최신 설교도 결과에 나온다.
 */
export const listRows = (
  sermons: readonly Sermon[],
  query: ListQuery,
  options: ListOptions = {}
): Sermon[] => {
  const list = filterSermons(sermons, query, options);
  return !query.q.trim() && !query.series && query.sort === 'new' ? list.slice(1) : list;
};

const WEEKDAYS = ['주일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

/** 달력 날짜(YYYY-MM-DD)의 요일 — 일요일은 «주일». 날짜 모양이 아니면 빈 문자열. */
export const weekdayLabel = (date: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return '';
  // 달력 날짜라 시간대와 무관하게 UTC 로 센다(ADR 0012)
  return WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()] ?? '';
};

/** 화면 날짜 — 설교일은 «2026.10.25», 업로드 날짜는 «업로드 2026.10.25»(설교일이 아닐 수 있다). */
export const dateLabel = (s: Sermon): string =>
  `${s.dateFrom === 'upload' ? '업로드 ' : ''}${dotDate(s.date)}`;

/** 분류 표시 — 시리즈는 «이름 N편», 단편은 절기·주제 이름(없으면 «단편 설교»). */
export const sermonTag = (s: Sermon): string =>
  s.no !== undefined ? `${s.series} ${s.no}편` : (s.occasion ?? s.series);

const escapeRegExp = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * 글에서 검색어와 맞는 조각을 가른다(목록의 검색어 강조용). filterSermons 와 같은 기준 —
 * 친 그대로와 본문 표기로 바꾼 것(«12장» → «12:») 둘 다 찾는다.
 */
export const highlightParts = (text: string, q: string): { text: string; hit: boolean }[] => {
  const raw = q.trim();
  if (!raw) return [{ text, hit: false }];
  const keys = [...new Set([raw, searchKey(q)])].sort((a, b) => b.length - a.length);
  // filterSermons 와 같은 기준 — «:» 앞뒤 공백은 있든 없든, 숫자로 시작하면 앞이 숫자가 아닌 자리에서만
  const pattern = keys
    .map(k => (/^\d/.test(k) ? '(?<!\\d)' : '') + escapeRegExp(k).replace(/\s*:\s*/g, '\\s*:\\s*'))
    .join('|');
  const re = new RegExp(`(${pattern})`, 'gi');
  // 캡처 그룹으로 나누면 홀수 번째가 맞은 조각이다
  return text
    .split(re)
    .map((part, i) => ({ text: part, hit: i % 2 === 1 }))
    .filter(p => p.text);
};
