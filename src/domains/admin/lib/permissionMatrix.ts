// 그룹 · 권한 화면의 «그룹 × (메뉴 · 기능)» 체크 표(설계 6.4 · 6.10). 칸은 그 메뉴에 있는 기능만 그린다(menus.actions).
// 표를 고치는 것은 «전체 관리» 만이라(DB 의 guard_group_permissions) 막힌 칸은 없다 — 그 밖의 사람에게는 보기 전용으로 그린다.
import type { Permission, PermissionAction } from './adminNav';

export const ACTION_LABELS: Record<PermissionAction, string> = {
  READ: '조회',
  CREATE: '등록',
  UPDATE: '수정',
  DELETE: '삭제',
  PURGE: '영구 삭제',
  EXPORT: '엑셀로 받기',
  HISTORY: '변경 이력 보기',
};

export type MatrixMenu = {
  key: string;
  label: string;
  parentKey: string | null;
  sort: number;
  actions: PermissionAction[];
};

export type MatrixCell = { action: PermissionAction; label: string; checked: boolean };
export type MatrixRow = { menuKey: string; label: string; groupLabel: string; cells: MatrixCell[] };

const has = (list: readonly Permission[], menuKey: string, action: PermissionAction) =>
  list.some(p => p.menuKey === menuKey && p.action === action);

export const buildMatrix = (
  menus: readonly MatrixMenu[],
  granted: readonly Permission[]
): MatrixRow[] => {
  const tops = menus.filter(m => m.parentKey === null).sort((a, b) => a.sort - b.sort);
  const order = (m: MatrixMenu) => {
    const top = tops.findIndex(t => t.key === (m.parentKey ?? m.key));
    return [top, m.parentKey === null ? -1 : m.sort] as const;
  };
  return menus
    .filter(m => m.actions.length > 0)
    .sort((a, b) => {
      const [ta, sa] = order(a);
      const [tb, sb] = order(b);
      return ta - tb || sa - sb;
    })
    .map(m => ({
      menuKey: m.key,
      label: m.label,
      groupLabel: tops.find(t => t.key === m.parentKey)?.label ?? '',
      cells: m.actions.map(action => ({
        action,
        label: ACTION_LABELS[action],
        checked: has(granted, m.key, action),
      })),
    }));
};

/** 표의 칸 하나를 가리키는 key — «메뉴:기능» */
export const permissionKey = (menuKey: string, action: PermissionAction) => `${menuKey}:${action}`;

/** 처음 그릴 때 체크된 칸들 */
export const checkedKeys = (rows: readonly MatrixRow[]) =>
  rows.flatMap(r => r.cells.filter(c => c.checked).map(c => permissionKey(r.menuKey, c.action)));

/** 칸 key 를 권한으로(모양이 틀리거나 없는 기능이면 버린다) */
export const keysToPermissions = (keys: Iterable<string>): Permission[] =>
  [...keys].flatMap(key => {
    const [menuKey, action, extra] = key.split(':');
    if (!menuKey || extra !== undefined || !(action in ACTION_LABELS)) return [];
    return [{ menuKey, action: action as PermissionAction }];
  });

// 칸 켜고 끄기(새 그룹의 임시 보관 되살리기가 쓴다).
// 조회가 있어야 다른 기능을 쓴다(2026-11-23) — 다른 기능을 켜면 그 줄의 조회도 켜고, 조회를 끄면 그 줄의 다른 기능도 끈다
// (toggleCells). 화면에서만 맞춘다 — DB 는 막지 않는다.

/** 메뉴 한 줄의 칸 key */
export const rowKeys = (row: MatrixRow) => row.cells.map(c => permissionKey(row.menuKey, c.action));

/**
 * 준 key 를 켜거나 끈 새 집합 — 새 그룹의 임시 보관을 되살릴 때 쓴다. 표에 없는 칸 key 는 버린다.
 * 조회가 아닌 칸을 켜면 그 줄의 조회도 켜고(그 메뉴에 조회가 있을 때), 조회를 끄면 그 줄의 다른 칸도 끈다.
 */
export const toggleCells = (
  rows: readonly MatrixRow[],
  checked: ReadonlySet<string>,
  keys: readonly string[],
  on: boolean
) => {
  const cells = new Map(rows.flatMap(r => rowKeys(r).map(k => [k, r] as const)));
  const next = new Set(checked);
  keys.forEach(key => {
    const row = cells.get(key);
    if (!row) return;
    const read = permissionKey(row.menuKey, 'READ');
    if (on) {
      next.add(key);
      if (key !== read && cells.has(read)) next.add(read);
    } else if (key === read) {
      rowKeys(row).forEach(k => next.delete(k));
    } else {
      next.delete(key);
    }
  });
  return next;
};

// ---------------------------------------------------------------------------
// 권한 3단계(2026-12-07 ADR 0034) — 화면에서만 «없음 / 보기 / 관리» 로 묶는다. DB 의 기능 7개(permission_action)는 그대로.
// 보기 = 조회 · 이력, 관리 = 보기 + 등록 · 수정 · 삭제 · 영구 삭제(그 메뉴에 있는 것만). 엑셀은 개인정보라 따로 체크한다.
// ---------------------------------------------------------------------------

export type Level = 'none' | 'view' | 'manage';
/** 칸마다 따로 고른 예전 그룹 — 단계를 고르면 맞춰진다 */
export type RowLevel = Level | 'partial';

export const LEVEL_LABELS: Record<Level, string> = { none: '없음', view: '보기', manage: '관리' };

const VIEW: readonly PermissionAction[] = ['READ', 'HISTORY'];
const MANAGE: readonly PermissionAction[] = ['CREATE', 'UPDATE', 'DELETE', 'PURGE'];

const actionKeys = (row: MatrixRow, actions: readonly PermissionAction[]) =>
  row.cells.filter(c => actions.includes(c.action)).map(c => permissionKey(row.menuKey, c.action));

/** 그 메뉴에서 고를 수 있는 단계 — 등록 · 수정 같은 기능이 없는 메뉴는 «관리» 가 없다 */
export const rowLevels = (row: MatrixRow): Level[] =>
  actionKeys(row, MANAGE).length > 0 ? ['none', 'view', 'manage'] : ['none', 'view'];

/** 엑셀로 받기가 있는 메뉴인가 */
export const hasExport = (row: MatrixRow) => row.cells.some(c => c.action === 'EXPORT');

/** 그 줄의 지금 단계 — 엑셀은 보지 않는다 */
export const rowLevel = (row: MatrixRow, checked: ReadonlySet<string>): RowLevel => {
  const view = actionKeys(row, VIEW);
  const manage = actionKeys(row, MANAGE);
  const on = (keys: string[]) => keys.filter(k => checked.has(k)).length;
  if (on(view) + on(manage) === 0) return 'none';
  if (on(view) === view.length && on(manage) === 0) return 'view';
  if (on(view) === view.length && on(manage) === manage.length && manage.length > 0)
    return 'manage';
  return 'partial';
};

/** 그 줄을 한 단계로 — 엑셀은 그대로 두되 «없음» 이면 함께 끈다. 다른 줄은 건드리지 않는다 */
export const setRowLevel = (
  rows: readonly MatrixRow[],
  checked: ReadonlySet<string>,
  menuKey: string,
  level: Level
): Set<string> => {
  const row = rows.find(r => r.menuKey === menuKey);
  const next = new Set(checked);
  if (!row) return next;
  [...actionKeys(row, VIEW), ...actionKeys(row, MANAGE)].forEach(k => next.delete(k));
  if (level === 'none') actionKeys(row, ['EXPORT']).forEach(k => next.delete(k));
  if (level !== 'none') actionKeys(row, VIEW).forEach(k => next.add(k));
  if (level === 'manage') actionKeys(row, MANAGE).forEach(k => next.add(k));
  return next;
};

/** 모든 줄을 같은 단계로(«관리» 가 없는 메뉴는 «보기») */
export const setAllLevels = (
  rows: readonly MatrixRow[],
  checked: ReadonlySet<string>,
  level: Level
): Set<string> =>
  rows.reduce<Set<string>>(
    (acc, row) =>
      setRowLevel(rows, acc, row.menuKey, rowLevels(row).includes(level) ? level : 'view'),
    new Set(checked)
  );

/** 엑셀 켜고 끄기 — 켜면 볼 수도 있어야 하므로 «없음» 줄은 «보기» 로 */
export const setExport = (
  rows: readonly MatrixRow[],
  checked: ReadonlySet<string>,
  menuKey: string,
  on: boolean
): Set<string> => {
  const row = rows.find(r => r.menuKey === menuKey);
  if (!row || !hasExport(row)) return new Set(checked);
  const next =
    on && rowLevel(row, checked) === 'none'
      ? setRowLevel(rows, checked, menuKey, 'view')
      : new Set(checked);
  const key = permissionKey(menuKey, 'EXPORT');
  if (on) next.add(key);
  else next.delete(key);
  return next;
};
