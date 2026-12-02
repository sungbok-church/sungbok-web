// 변경 이력 창의 고정 칸 표(2026-12-01 사용자 — 일시 · 사용자 · 작업 · 항목 · 이전 값 · 변경 값, 거르기는 사용자 · 항목 · 기간).
// 이력 한 건을 바뀐 칸마다 한 줄로 풀고(보이는 값이 같은 줄은 빼고), 고른 조건으로 거른다. 순수 함수.
import {
  actionLabel,
  formatChanges,
  HIDDEN,
  type NameLookup,
  subjectOf,
  tableLabel,
} from './auditFormat';

type Item = {
  id: number;
  /** 바뀐 줄의 id — 표 전체의 이력에서 rowNames 로 어느 줄인지 찾는다 */
  rowId?: string | null;
  table_name: string;
  action: string;
  at: string;
  changes: unknown;
  actorName: string;
};

export type HistoryRow = {
  /** 줄 key */
  key: string;
  /** 이력 한 건의 id — 같은 건의 줄은 같은 값 */
  entryId: number;
  /** 그 건의 첫 줄인가(일시 · 사용자 · 작업은 첫 줄에만 보인다) */
  first: boolean;
  at: string;
  actor: string;
  work: string;
  /** 바뀐 항목 — 그 글 자신의 등록 · 삭제는 null */
  field: string | null;
  before: string;
  after: string;
};

export type HistoryFilter = {
  actor: string | null;
  field: string | null;
  /** «YYYY-MM-DD»(서울) — 비면 끝없음 */
  from: string;
  to: string;
};

const SEOUL_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const seoulDate = (iso: string) => SEOUL_DATE.format(new Date(iso));

/**
 * ownTable: 한 건의 이력이면 그 글의 표(그 글 자신의 등록 · 삭제는 항목 없이 한 줄), 표 전체의 이력이면 null.
 * 딸린 표(부서 담당자 · 그룹 소속 등)와 표 전체의 등록 · 삭제는 항목 = 그 표 이름, 값 = 그 줄의 이름.
 */
/**
 * 홈 히어로가 «기본» 이 된 수정(set_home_hero_default)에서 LP 칸(youth_*)을 뺀다 — LP 는 사이트에 하나라 «기본» 줄에 두고,
 * 새 «기본» 이 앞 «기본» 의 값을 이어받는다. 그 줄의 값은 바뀌지만 사이트의 LP 는 그대로라 «LP 바뀜» 으로 보이면 거짓이다
 */
const withoutInheritedLp = (item: Item): Item => {
  if (item.table_name !== 'home_hero' || item.action !== 'UPDATE') return item;
  const changes = item.changes as Record<string, unknown> | null;
  const flag = changes?.is_default;
  if (!Array.isArray(flag) || flag[0] !== false || flag[1] !== true) return item;
  return {
    ...item,
    changes: Object.fromEntries(
      Object.entries(changes ?? {}).filter(([k]) => !k.startsWith('youth_'))
    ),
  };
};

export const toHistoryRows = (
  items: readonly Item[],
  names: NameLookup,
  ownTable: string | null,
  /** 표 전체의 이력에서 줄 id → 그 줄의 이름(예배 시간표 — 수정 기록에는 바뀐 칸만 있어 어느 예배인지 알 수 없다) */
  rowNames: NameLookup = {}
): HistoryRow[] =>
  items.map(withoutInheritedLp).flatMap(item => {
    const base = {
      entryId: item.id,
      at: item.at,
      actor: item.actorName,
      work: actionLabel(item.action),
    };
    const one = (field: string | null, before: string, after: string): HistoryRow[] => [
      { ...base, key: `${item.id}`, first: true, field, before, after },
    ];
    if (item.action === 'INSERT' || item.action === 'DELETE') {
      if (item.table_name === ownTable) return one(null, '', '');
      // 이름 칸이 없는 줄(그룹 권한 · 소속 · 영상 연결)은 그 줄의 값을 이어 적는다 — «주보 · 수정»
      const name =
        subjectOf(item) ??
        formatChanges(item, names)
          .map(line => (item.action === 'INSERT' ? line.after : line.before))
          .filter(Boolean)
          .join(' · ');
      const field = tableLabel(item.table_name);
      return item.action === 'INSERT' ? one(field, '', name) : one(field, name, '');
    }
    const all = formatChanges(item, names);
    // 보이는 값이 같은 줄은 뺀다 — 사진 묶음은 저장할 때마다 새로 만들어 «파일 3개 → 파일 3개» 가 남는다. 다 같으면 그 건을 뺀다
    // 값을 남기지 않는 개인정보 칸은 이전 · 이후가 같아 보여도 «바뀜» 이다
    const lines = all.filter(line => line.before !== line.after || line.before === HIDDEN);
    if (all.length === 0) return one(null, '', '');
    if (lines.length === 0) return [];
    const rowName = !ownTable && item.rowId ? rowNames[item.rowId] : undefined;
    const prefix =
      ownTable && item.table_name !== ownTable
        ? `${tableLabel(item.table_name)} · `
        : rowName
          ? `${rowName} · `
          : '';
    return lines.map((line, i) => ({
      ...base,
      key: `${item.id}:${i}`,
      first: i === 0,
      field: `${prefix}${line.field}`,
      before: line.before,
      after: line.after,
    }));
  });

/** 고를 거리 — 이력에 나온 사용자 · 항목(나온 순서) */
export const historyOptions = (rows: readonly HistoryRow[]) => ({
  actors: [...new Set(rows.map(r => r.actor))],
  fields: [...new Set(rows.flatMap(r => (r.field ? [r.field] : [])))],
});

export const filterHistoryRows = (rows: readonly HistoryRow[], f: HistoryFilter): HistoryRow[] =>
  rows.filter(r => {
    const day = seoulDate(r.at);
    return (
      (!f.actor || r.actor === f.actor) &&
      (!f.field || r.field === f.field) &&
      (!f.from || day >= f.from) &&
      (!f.to || day <= f.to)
    );
  });
