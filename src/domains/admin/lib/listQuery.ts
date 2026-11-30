// 관리자 목록의 상태(검색 · 필터 · 정렬 · 페이지 · 휴지통)를 주소 쿼리에 둔다(설계 6.10 «편의 기능»).
// 새로고침 · 뒤로 가기에도 그대로이고, 서버 컴포넌트가 이 값으로 다시 조회한다.
// 주소는 브라우저 기록과 서버 로그에 남으므로 개인정보 검색어를 싣지 않는 목록(새가족)은 searchInUrl: false.

/** 쪽당 개수 선택지와 기본값(설계 6.10 «목록 편의 기능») */
export const PAGE_SIZES = [10, 20, 50, 100] as const;
export const PAGE_SIZE = 20;
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MAX_PAGE = 10_000;
const MAX_Q = 100;
/** 값을 정해 두지 않은 필터(그룹 id 등)가 받는 모양 */
const FREE_VALUE = /^[\w-]{1,100}$/;

export type ListSpec = {
  /** 정렬할 수 있는 칸 */
  sorts: readonly string[];
  defaultSort: string;
  defaultDir: 'asc' | 'desc';
  /** 필터 이름 → 받을 값(null 이면 영문 · 숫자 · `-` · `_` 100자 안의 아무 값) */
  filters: Record<string, readonly string[] | null>;
  /**
   * 필터 이름 → 주소에 없을 때 쓸 값(그 필터가 받을 값 중 하나 — 예: 상태 «사용 중» — 꺼진 계정 · 그룹은 기본 목록에서 숨긴다, 2026-11-30 사용자 결정).
   * 이 필터의 «전체»(제한 없음)는 주소에 `all` 로 싣는다 — 그래서 기본값을 주는 필터는 `all` 을 값으로 쓰면 안 된다
   * (사용자 목록의 부서 필터는 `all` 이 «모든 부서» 라는 값이라 기본값을 주지 않는다).
   */
  filterDefaults?: Record<string, string>;
  /** false 면 검색어를 주소에 싣지도 읽지도 않는다(개인정보 목록) */
  searchInUrl?: boolean;
  /** 기간 조건(from · to, YYYY-MM-DD)을 쓰는 목록 */
  dateRange?: boolean;
};

export type ListQuery = {
  q: string;
  page: number;
  /** 쪽당 개수(PAGE_SIZES 중 하나) */
  size: number;
  sort: string;
  dir: 'asc' | 'desc';
  filters: Record<string, string>;
  trash: boolean;
  /** 기간(YYYY-MM-DD, 비면 제한 없음) */
  from: string;
  to: string;
};

type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const isSize = (n: number) => (PAGE_SIZES as readonly number[]).includes(n);

/** 기본값이 있는 필터의 «전체»(제한 없음) — 주소 값 */
const ANY = 'all';

/** 필터 상태가 목록의 기본과 다른 필터 이름들 — 기본값이 있는 필터는 «전체»(값 없음)도 다른 것이다 */
const changedFilters = (query: ListQuery, spec: ListSpec): string[] => {
  const defaults = spec.filterDefaults ?? {};
  const names = new Set([...Object.keys(query.filters), ...Object.keys(defaults)]);
  return [...names].filter(name => query.filters[name] !== defaults[name]);
};

/**
 * 주소 쿼리 → 목록 상태. 틀린 값은 버리고 기본값을 쓴다(던지지 않는다).
 * defaults.size: 주소에 쪽당 개수가 없을 때 쓸 값(사용자가 마지막에 고른 값 — 쿠키).
 */
export const parseListQuery = (
  sp: SearchParams,
  spec: ListSpec,
  defaults: { size?: number } = {}
): ListQuery => {
  const page = Number.parseInt(first(sp.page) ?? '', 10);
  const size = Number.parseInt(first(sp.size) ?? '', 10);
  const date = (v: string | undefined) => (spec.dateRange && v && DATE.test(v) ? v : '');
  const sort = first(sp.sort);
  const dir = first(sp.dir);
  const filters: Record<string, string> = {};
  for (const [name, allowed] of Object.entries(spec.filters)) {
    const value = first(sp[name]);
    const fallback = spec.filterDefaults?.[name];
    if (fallback !== undefined && value === ANY) continue;
    if (value !== undefined && (allowed ? allowed.includes(value) : FREE_VALUE.test(value)))
      filters[name] = value;
    else if (fallback !== undefined) filters[name] = fallback;
  }
  return {
    q: spec.searchInUrl === false ? '' : (first(sp.q) ?? '').trim().slice(0, MAX_Q),
    page: Number.isFinite(page) && page >= 1 ? Math.min(page, MAX_PAGE) : 1,
    size: isSize(size) ? size : defaults.size && isSize(defaults.size) ? defaults.size : PAGE_SIZE,
    sort: sort && spec.sorts.includes(sort) ? sort : spec.defaultSort,
    dir: dir === 'asc' || dir === 'desc' ? dir : spec.defaultDir,
    filters,
    trash: first(sp.trash) === '1',
    from: date(first(sp.from)),
    to: date(first(sp.to)),
  };
};

/**
 * 목록 상태 → 주소. 기본값은 싣지 않는다(기본값이 있는 필터를 «전체» 로 바꾸면 `<이름>=all` 을 싣는다). 검색 · 필터 · 정렬 · 휴지통이 바뀌면 1쪽으로 돌아간다
 * (patch 에 page 가 없을 때).
 */
export const listQueryHref = (
  pathname: string,
  query: ListQuery,
  patch: Partial<ListQuery>,
  spec: ListSpec
): string => {
  const next: ListQuery = {
    ...query,
    ...patch,
    filters: patch.filters ?? query.filters,
    page: patch.page ?? (Object.keys(patch).length > 0 ? 1 : query.page),
  };
  const params = new URLSearchParams();
  if (spec.searchInUrl !== false && next.q) params.set('q', next.q);
  for (const [name, value] of Object.entries(next.filters))
    if (value && value !== spec.filterDefaults?.[name]) params.set(name, value);
  for (const name of Object.keys(spec.filterDefaults ?? {}))
    if (!next.filters[name]) params.set(name, ANY);
  if (next.sort !== spec.defaultSort) params.set('sort', next.sort);
  if (next.dir !== spec.defaultDir) params.set('dir', next.dir);
  if (next.trash) params.set('trash', '1');
  if (spec.dateRange && next.from) params.set('from', next.from);
  if (spec.dateRange && next.to) params.set('to', next.to);
  if (next.size !== PAGE_SIZE) params.set('size', String(next.size));
  if (next.page > 1) params.set('page', String(next.page));
  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
};

/** 쪽 번호 → Supabase `.range(from, to)` 값(0 부터, 끝 포함) */
export const rangeOf = (page: number, size: number = PAGE_SIZE): [number, number] => [
  (page - 1) * size,
  page * size - 1,
];

/**
 * 적용된 조건(검색어 · 필터 · 기간 · 휴지통)이 하나라도 있는가 — 빈 목록이 «조건에 맞는 항목이 없습니다» 를 띄울지.
 * 필터는 목록의 기본(spec.filterDefaults)과 다를 때만 조건이다.
 */
export const hasConditions = (query: ListQuery, spec: ListSpec): boolean =>
  query.q !== '' ||
  changedFilters(query, spec).length > 0 ||
  query.from !== '' ||
  query.to !== '' ||
  query.trash;

/**
 * 검색 줄에 [초기화] 를 보일까 — 조건이 있거나, 정렬 · 방향 · 쪽당 개수가 목록의 기본값(spec · PAGE_SIZE)과 다를 때.
 * 쪽 번호만 넘긴 것은 «조건» 이 아니라 넣지 않는다.
 */
export const canResetList = (query: ListQuery, spec: ListSpec): boolean =>
  hasConditions(query, spec) ||
  query.sort !== spec.defaultSort ||
  query.dir !== spec.defaultDir ||
  query.size !== PAGE_SIZE;

/**
 * 기간 칸의 값이 «다 고른 날짜» 인가 — [적용] 을 보일지. 날짜 칸에서 연도를 치는 동안에는 0002 · 0020 · 0202 같은
 * 값이 차례로 들어오므로 1900년 이후만 완성으로 본다.
 */
export const isCompleteDate = (value: string): boolean =>
  DATE.test(value) && Number(value.slice(0, 4)) >= 1900;

type DateRange = { from: string; to: string };

/**
 * 기간 칸의 [적용] 을 보일까 — 적용된 값과 다르고, 두 칸이 각각 비었거나 다 고른 날짜일 때만
 * (날짜를 치는 중인 값은 칸에만 둔다).
 */
export const canApplyDates = (
  draft: DateRange,
  applied: DateRange,
  /** 날짜 칸이 고치는 중이라 잠깐 빈 값인가(input.validity.badInput) — 그때의 '' 는 «비움» 이 아니다 */
  partial: { from?: boolean; to?: boolean } = {}
): boolean =>
  (draft.from !== applied.from || draft.to !== applied.to) &&
  !(partial.from && draft.from === '') &&
  !(partial.to && draft.to === '') &&
  [draft.from, draft.to].every(v => v === '' || isCompleteDate(v)) &&
  // 시작일이 끝일보다 늦으면 늘 빈 목록이다 — 적용하지 않는다(날짜 고르개의 min · max 는 손으로 친 값을 막지 못한다)
  !(draft.from !== '' && draft.to !== '' && draft.from > draft.to);

export type Condition = { key: string; label: string; value: string };

/**
 * 적용된 조건 — 최근 검색 조건의 이름(«상태: 사용 중 · 검색어: 홍»)에 쓴다. 필터 값은 filterLabels 로 사람이 읽는 이름으로.
 * key 는 q · from · to · trash 또는 필터 이름.
 */
export const activeConditions = (
  query: ListQuery,
  filterLabels: Record<string, { label: string; options?: Record<string, string> }>,
  spec: ListSpec
): Condition[] => {
  const out: Condition[] = [];
  if (query.q) out.push({ key: 'q', label: '검색어', value: query.q });
  // 목록의 기본과 다른 필터만 — 기본값이 있는 필터를 «전체» 로 바꾼 것도 조건이다
  for (const name of changedFilters(query, spec)) {
    const meta = filterLabels[name];
    const value = query.filters[name];
    out.push({
      key: name,
      label: meta?.label ?? name,
      value: value === undefined ? '전체' : (meta?.options?.[value] ?? value),
    });
  }
  if (query.from) out.push({ key: 'from', label: '시작일', value: query.from });
  if (query.to) out.push({ key: 'to', label: '끝일', value: query.to });
  if (query.trash) out.push({ key: 'trash', label: '보기', value: '삭제된 항목' });
  return out;
};

/**
 * 여러 칸 중 하나라도 검색어를 포함하는 PostgREST `or` 필터 문자열. 검색어를 그대로 이어 붙이면 필터 문법을
 * 끼워 넣을 수 있어서(«a,email.eq.x»), 값을 큰따옴표 안에 두고 `\` · `"` 를 이스케이프한다(PostgREST 의 따옴표 규칙).
 * `.or(orIlike([...], q))` 로만 쓴다 — 검색어를 필터 문자열에 직접 넣지 않는다(계획 Global Constraints).
 */
export const orIlike = (columns: readonly string[], q: string): string => {
  const value = q.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return columns
    .map(col => {
      if (!/^[a-z_]+$/.test(col)) throw new Error(`검색 칸 이름이 올바르지 않습니다: ${col}`);
      return `${col}.ilike."*${value}*"`;
    })
    .join(',');
};
