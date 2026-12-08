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
import { seoulDate } from '@/shared/lib/seoulDate';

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
  /** 바뀐 항목 — 그 글 자신의 등록 · 삭제는 null. 거르기는 이 값으로(어느 줄인지 빼고) */
  field: string | null;
  /** 어느 줄인지(딸린 표 이름 · 메뉴 이름 · 카테고리 이름) — 화면은 «who · field» 로 그린다(rowLabel) */
  who?: string;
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

/**
 * ownTable: 한 건의 이력이면 그 글의 표(그 글 자신의 등록 · 삭제는 항목 없이 한 줄), 표 전체의 이력이면 null.
 * 딸린 표(부서 담당자 · 그룹 소속 등)와 표 전체의 등록 · 삭제는 항목 = 그 표 이름, 값 = 그 줄의 이름.
 */
/**
 * 홈 히어로가 «기본» 이 된 수정(set_home_hero_default)에서 LP 칸(youth_*)을 뺀다 — LP 는 사이트에 하나라 «기본» 줄에 두고,
 * 새 «기본» 이 앞 «기본» 의 값을 이어받는다. 그 줄의 값은 바뀌지만 사이트의 LP 는 그대로라 «LP 바뀜» 으로 보이면 거짓이다.
 * 2026-12-07 에 LP 가 홈 화면(home_page)으로 옮겨 home_hero 의 youth_* 칸은 없어졌다 — 그 전의 이력에만 남아 있다.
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

/** 등록 · 삭제를 칸마다 풀 때 뺄 값(비어 있음) */
const EMPTY_VALUES = new Set(['(없음)', '(기본 이름)']);
/**
 * 등록 · 삭제를 칸마다 한 줄로 푸는 표와 그때 보일 칸(2026-12-07 사용자 — 한 줄에 값 하나). 여기 없는 표는 예전처럼 한 줄
 * (이름, 이름이 없으면 값을 이어 적기) — 부모 id · 내부 코드 칸까지 남는 기록이라 표마다 보일 칸을 정한 곳만 푼다(리뷰).
 */
const SPLIT_FIELDS: Record<string, readonly string[]> = {
  // 늘 같은 값(종류 · 순서 · 사용 여부 · 잠김)은 빼고, 이 순서로(상위 메뉴부터)
  menus: ['parent_id', 'path', 'child_kinds'],
  video_playlists: ['playlist_id'],
};
/**
 * 딸린 줄이 부모를 가리키는 칸(감사 트리거 audit_row 의 첫 인자) — 부모 글의 이력 창에서는 지금 보는 그 글이라 값을 이어 적을 때
 * 뺀다(«콘텐츠 담당» 그룹 이력의 권한 줄에 «콘텐츠 담당» 이 또 붙지 않게)
 */
const PARENT_FIELD: Record<string, string> = {
  user_groups: 'user_id',
  group_permissions: 'group_id',
  video_categories: 'menu_id',
  video_playlists: 'menu_id',
  files: 'list_id',
  resource_videos: 'resource_id',
  department_staff: 'department_id',
};
/** 값을 이어 적을 때의 칸 순서(«메뉴 · 기능») — 없으면 기록 순서 */
const JOIN_ORDER: Record<string, readonly string[]> = { group_permissions: ['menu_id', 'action'] };

/** 이름 칸이 없는 줄의 «어느 줄인지» 를 대신하는 칸(카테고리 재생목록 → 그 카테고리 이름) */
const OWNER_FIELD: Record<string, string> = { video_playlists: 'category_id' };

/** 이름 칸이 비어 기본 이름을 쓰는 줄(메뉴)의 기본 이름 */
const defaultLabelOf = ({ changes }: Item): string | null => {
  const v = (changes as Record<string, unknown> | null)?.default_label;
  const shown = Array.isArray(v) ? v[1] : v;
  return typeof shown === 'string' && shown ? shown : null;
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
      const insert = item.action === 'INSERT';
      const raw = (item.changes ?? {}) as Record<string, unknown>;
      const ownerField = OWNER_FIELD[item.table_name];
      const owner = ownerField ? names[String(raw[ownerField])] : undefined;
      const subject = subjectOf(item) ?? defaultLabelOf(item) ?? owner ?? null;
      const field = tableLabel(item.table_name);
      const single = (value: string) => (insert ? one(field, '', value) : one(field, value, ''));
      const keep = SPLIT_FIELDS[item.table_name];
      if (!keep) {
        // 이름 칸이 없는 줄(그룹 권한 · 소속 · 영상 연결)은 그 줄의 값을 이어 적는다 — «주보 · 수정»(부모 칸은 빼고)
        const parent = ownTable ? PARENT_FIELD[item.table_name] : undefined;
        const order = JOIN_ORDER[item.table_name] ?? Object.keys(raw);
        const joined = Object.fromEntries(
          [...order, ...Object.keys(raw)]
            .filter((k, i, all) => k in raw && k !== parent && all.indexOf(k) === i)
            .map(k => [k, raw[k]])
        );
        return single(
          subject ??
            formatChanges({ ...item, changes: joined }, names)
              .map(line => (insert ? line.after : line.before))
              .filter(Boolean)
              .join(' · ')
        );
      }
      // 칸마다 한 줄 — 앞에 어느 줄인지(지금 이름 · 기록의 이름 · 카테고리)
      const who = (item.rowId && rowNames[item.rowId]) || subject || field;
      const shown = {
        ...item,
        changes: Object.fromEntries(keep.filter(k => k in raw).map(k => [k, raw[k]])),
      };
      const lines = formatChanges(shown, names)
        .map(line => ({ field: line.field, value: insert ? line.after : line.before }))
        .filter(line => line.value && !EMPTY_VALUES.has(line.value) && line.value !== subject);
      if (lines.length === 0) return single(subject ?? '');
      return lines.map((line, i) => ({
        ...base,
        key: `${item.id}:${i}`,
        first: i === 0,
        who,
        field: line.field,
        before: insert ? '' : line.value,
        after: insert ? line.value : '',
      }));
    }
    const all = formatChanges(item, names);
    // 보이는 값이 같은 줄은 뺀다 — 사진 묶음은 저장할 때마다 새로 만들어 «파일 3개 → 파일 3개» 가 남는다. 다 같으면 그 건을 뺀다
    // 값을 남기지 않는 개인정보 칸은 이전 · 이후가 같아 보여도 «바뀜» 이다
    const lines = all.filter(line => line.before !== line.after || line.before === HIDDEN);
    if (all.length === 0) return one(null, '', '');
    if (lines.length === 0) return [];
    const rowName = !ownTable && item.rowId ? rowNames[item.rowId] : undefined;
    const who = ownTable && item.table_name !== ownTable ? tableLabel(item.table_name) : rowName;
    return lines.map((line, i) => ({
      ...base,
      key: `${item.id}:${i}`,
      first: i === 0,
      ...(who && { who }),
      field: line.field,
      before: line.before,
      after: line.after,
    }));
  });

/** 화면의 «항목» 칸 — 어느 줄인지가 있으면 앞에(«금요 생수의 강 · 종류») */
export const rowLabel = (r: Pick<HistoryRow, 'who' | 'field'>): string | null =>
  r.who && r.field ? `${r.who} · ${r.field}` : r.field;

/** 고를 거리 — 이력에 나온 사용자 · 항목(나온 순서) */
export const historyOptions = (rows: readonly HistoryRow[]) => ({
  actors: [...new Set(rows.map(r => r.actor))],
  fields: [...new Set(rows.flatMap(r => (r.field ? [r.field] : [])))],
});

export const filterHistoryRows = (rows: readonly HistoryRow[], f: HistoryFilter): HistoryRow[] =>
  rows.filter(r => {
    const day = seoulDate(r.at) ?? '';
    return (
      (!f.actor || r.actor === f.actor) &&
      (!f.field || r.field === f.field) &&
      (!f.from || day >= f.from) &&
      (!f.to || day <= f.to)
    );
  });
