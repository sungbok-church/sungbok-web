import { describe, expect, it } from 'vitest';

import {
  hasExport,
  rowLevel,
  setAllLevels,
  setExport,
  setRowLevel,
  ACTION_LABELS,
  buildMatrix,
  checkedKeys,
  keysToPermissions,
  type MatrixMenu,
  permissionKey,
  rowKeys,
  toggleCells,
} from './permissionMatrix';

const MENUS: MatrixMenu[] = [
  { key: 'system', label: '시스템', parentKey: null, sort: 40, actions: [] },
  { key: 'content', label: '콘텐츠', parentKey: null, sort: 10, actions: [] },
  { key: 'dashboard', label: '대시보드', parentKey: null, sort: 0, actions: [] },
  {
    key: 'users',
    label: '사용자',
    parentKey: 'system',
    sort: 10,
    actions: ['READ', 'CREATE', 'UPDATE', 'HISTORY'],
  },
  {
    key: 'bulletin',
    label: '주보',
    parentKey: 'content',
    sort: 10,
    actions: ['READ', 'UPDATE', 'PURGE'],
  },
];

describe('buildMatrix', () => {
  it('기능이 있는 화면만, 묶음 순서 · 화면 순서대로, 칸은 그 화면의 기능만', () => {
    const rows = buildMatrix(MENUS, []);
    expect(rows.map(r => [r.groupLabel, r.menuKey, r.cells.map(c => c.action)])).toEqual([
      ['콘텐츠', 'bulletin', ['READ', 'UPDATE', 'PURGE']],
      ['시스템', 'users', ['READ', 'CREATE', 'UPDATE', 'HISTORY']],
    ]);
  });

  it('그룹이 가진 권한은 체크(표는 «전체 관리» 만 고치므로 막힌 칸이 없다)', () => {
    const [bulletin] = buildMatrix(MENUS, [{ menuKey: 'bulletin', action: 'READ' }]);
    expect(bulletin.cells).toEqual([
      { action: 'READ', label: '조회', checked: true },
      { action: 'UPDATE', label: '수정', checked: false },
      { action: 'PURGE', label: '영구 삭제', checked: false },
    ]);
  });

  it('기능 이름 7개', () => {
    expect(ACTION_LABELS).toEqual({
      READ: '조회',
      CREATE: '등록',
      UPDATE: '수정',
      DELETE: '삭제',
      PURGE: '영구 삭제',
      EXPORT: '엑셀로 받기',
      HISTORY: '변경 이력 보기',
    });
  });
});

describe('칸 key ↔ 권한', () => {
  it('체크된 칸만 «메뉴:기능» key 로', () => {
    const rows = buildMatrix(MENUS, [{ menuKey: 'users', action: 'HISTORY' }]);
    expect(checkedKeys(rows)).toEqual(['users:HISTORY']);
    expect(permissionKey('bulletin', 'READ')).toBe('bulletin:READ');
  });

  it('key 를 권한으로 되돌린다(모양이 틀린 key 는 버린다)', () => {
    expect(
      keysToPermissions(['users:READ', 'bulletin:PURGE', 'broken', 'x:nope', 'users:read'])
    ).toEqual([
      { menuKey: 'users', action: 'READ' },
      { menuKey: 'bulletin', action: 'PURGE' },
    ]);
  });
});

describe('칸 켜고 끄기(줄)', () => {
  const rows = buildMatrix(MENUS, [{ menuKey: 'users', action: 'HISTORY' }]);
  const [bulletin, users] = rows;

  it('줄의 key 는 그 메뉴의 모든 칸', () => {
    expect(rowKeys(bulletin)).toEqual(['bulletin:READ', 'bulletin:UPDATE', 'bulletin:PURGE']);
    expect(rowKeys(users)).toEqual(['users:READ', 'users:CREATE', 'users:UPDATE', 'users:HISTORY']);
  });

  it('켜고 끄기는 준 key 만 — 다른 칸은 그대로, 원래 집합은 바꾸지 않는다', () => {
    const before = new Set(['users:HISTORY', 'bulletin:READ']);
    const on = toggleCells(rows, before, rowKeys(bulletin), true);
    expect([...on].sort()).toEqual([
      'bulletin:PURGE',
      'bulletin:READ',
      'bulletin:UPDATE',
      'users:HISTORY',
    ]);
    const off = toggleCells(rows, on, rowKeys(bulletin), false);
    expect([...off].sort()).toEqual(['users:HISTORY']);
    expect([...before].sort()).toEqual(['bulletin:READ', 'users:HISTORY']);
  });
});

describe('조회가 있어야 다른 기능(toggleCells)', () => {
  const rows = buildMatrix(MENUS, []);

  it('조회가 아닌 칸을 켜면 그 줄의 조회도 켠다', () => {
    expect([...toggleCells(rows, new Set(), ['bulletin:PURGE'], true)].sort()).toEqual([
      'bulletin:PURGE',
      'bulletin:READ',
    ]);
  });

  it('조회를 끄면 그 줄의 다른 칸도 끈다', () => {
    const before = new Set(['users:READ', 'users:CREATE', 'users:HISTORY', 'bulletin:READ']);
    expect([...toggleCells(rows, before, ['users:READ'], false)]).toEqual(['bulletin:READ']);
  });

  it('조회가 아닌 칸을 끄면 그 칸만 끈다', () => {
    const before = new Set(['bulletin:READ', 'bulletin:UPDATE', 'bulletin:PURGE']);
    expect([...toggleCells(rows, before, ['bulletin:UPDATE'], false)].sort()).toEqual([
      'bulletin:PURGE',
      'bulletin:READ',
    ]);
  });

  it('표에 없는 칸 key 는 건드리지 않는다', () => {
    expect([...toggleCells(rows, new Set(), ['users:DELETE', 'nope:READ'], true)]).toEqual([]);
  });
});

describe('권한 3단계(없음 / 보기 / 관리, 2026-12-07 ADR 0035)', () => {
  const rows = buildMatrix(
    [
      { key: 'g', label: '교회소식', parentKey: null, sort: 50, actions: [] },
      {
        key: 'bulletin',
        label: '주보',
        parentKey: 'g',
        sort: 10,
        actions: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'PURGE', 'HISTORY'],
      },
      {
        key: 'newcomers',
        label: '접수',
        parentKey: 'g',
        sort: 20,
        actions: ['READ', 'UPDATE', 'EXPORT', 'PURGE', 'HISTORY'],
      },
    ],
    []
  );
  const [bulletin, newcomers] = rows;
  const set = (...keys: string[]) => new Set(keys);

  it('rowLevel — 아무것도 없으면 없음, 조회 · 이력이면 보기, 모두면 관리, 그 밖은 일부', () => {
    expect(rowLevel(bulletin, set())).toBe('none');
    expect(rowLevel(bulletin, set('bulletin:READ', 'bulletin:HISTORY'))).toBe('view');
    expect(
      rowLevel(
        bulletin,
        set(...['READ', 'CREATE', 'UPDATE', 'DELETE', 'PURGE', 'HISTORY'].map(a => `bulletin:${a}`))
      )
    ).toBe('manage');
    // 예전에 칸마다 고른 그룹(예: 등록 · 수정만) — 단계를 고르면 맞춰진다
    expect(rowLevel(bulletin, set('bulletin:READ', 'bulletin:CREATE'))).toBe('partial');
  });

  it('rowLevel — 엑셀은 단계에 들지 않는다', () => {
    expect(
      rowLevel(newcomers, set('newcomers:READ', 'newcomers:HISTORY', 'newcomers:EXPORT'))
    ).toBe('view');
  });

  it('setRowLevel — 그 줄의 단계 칸을 맞추고, 엑셀은 그대로(없음이면 엑셀도 끈다), 다른 줄은 건드리지 않는다', () => {
    const start = set('bulletin:READ', 'newcomers:EXPORT', 'newcomers:READ');
    const view = setRowLevel(rows, start, 'newcomers', 'view');
    expect([...view].sort()).toEqual(
      ['bulletin:READ', 'newcomers:EXPORT', 'newcomers:HISTORY', 'newcomers:READ'].sort()
    );
    const manage = setRowLevel(rows, start, 'newcomers', 'manage');
    expect(manage.has('newcomers:UPDATE') && manage.has('newcomers:PURGE')).toBe(true);
    expect(manage.has('newcomers:EXPORT')).toBe(true);
    const none = setRowLevel(rows, start, 'newcomers', 'none');
    expect([...none]).toEqual(['bulletin:READ']);
  });

  it('setAllLevels — 모든 줄을 같은 단계로', () => {
    const all = setAllLevels(rows, set(), 'view');
    expect(rows.map(r => rowLevel(r, all))).toEqual(['view', 'view']);
  });

  it('setExport — 켜면 볼 수도 있어야 하므로 «없음» 줄은 «보기» 로, 끄면 엑셀만 끈다', () => {
    const on = setExport(rows, set(), 'newcomers', true);
    expect(on.has('newcomers:EXPORT')).toBe(true);
    expect(rowLevel(newcomers, on)).toBe('view');
    expect(setExport(rows, on, 'newcomers', false).has('newcomers:EXPORT')).toBe(false);
    expect(hasExport(newcomers)).toBe(true);
    expect(hasExport(bulletin)).toBe(false);
  });
});
