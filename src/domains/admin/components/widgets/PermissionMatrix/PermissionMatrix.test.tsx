import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { buildMatrix, type MatrixMenu } from '@/domains/admin/lib/permissionMatrix';

import { PermissionMatrix } from '.';

const MENUS: MatrixMenu[] = [
  { key: 'site-news', label: '교회소식', parentKey: null, sort: 50, actions: [] },
  {
    key: 'bulletin',
    label: '주보',
    parentKey: 'site-news',
    sort: 10,
    actions: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'PURGE', 'HISTORY'],
  },
  { key: 'admin-newcomers', label: '새가족', parentKey: null, sort: 70, actions: [] },
  {
    key: 'newcomers',
    label: '접수',
    parentKey: 'admin-newcomers',
    sort: 10,
    actions: ['READ', 'UPDATE', 'EXPORT', 'PURGE', 'HISTORY'],
  },
];
const ROWS = buildMatrix(MENUS, [
  { menuKey: 'bulletin', action: 'READ' },
  { menuKey: 'bulletin', action: 'HISTORY' },
]);
/** «주보 권한» 묶음 안의 «관리» 처럼 — 단계 이름표는 짧고, 무엇의 권한인지는 묶음 이름이 알린다 */
const radio = (group: string, level: string) =>
  within(screen.getByRole('radiogroup', { name: `${group} 권한` })).getByRole('radio', {
    name: level,
  });
const lastSet = (fn: ReturnType<typeof vi.fn>) =>
  [...(fn.mock.lastCall?.[0] as Set<string>)].sort();

describe('PermissionMatrix — 없음 / 보기 / 관리(2026-12-07)', () => {
  it('줄마다 단계를 고른다 — 관리를 고르면 그 메뉴의 기능이 모두 켜진다', () => {
    const onChange = vi.fn();
    render(<PermissionMatrix rows={ROWS} onChange={onChange} />);
    expect(radio('주보', '보기').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(radio('주보', '관리'));
    expect(lastSet(onChange)).toEqual(
      ['READ', 'CREATE', 'UPDATE', 'DELETE', 'PURGE', 'HISTORY'].map(a => `bulletin:${a}`).sort()
    );
  });

  it('맨 위 «모든 메뉴» 로 한꺼번에', () => {
    const onChange = vi.fn();
    render(<PermissionMatrix rows={ROWS} checked={new Set()} onChange={onChange} />);
    fireEvent.click(radio('모든 메뉴', '보기'));
    expect(lastSet(onChange)).toEqual(
      ['bulletin:HISTORY', 'bulletin:READ', 'newcomers:HISTORY', 'newcomers:READ'].sort()
    );
  });

  it('엑셀은 있는 메뉴에만 체크가 있고, 켜면 «보기» 도 함께', () => {
    const onChange = vi.fn();
    render(<PermissionMatrix rows={ROWS} checked={new Set()} onChange={onChange} />);
    expect(screen.queryByRole('checkbox', { name: '주보 엑셀로 받기' })).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: '접수 엑셀로 받기' }));
    expect(lastSet(onChange)).toEqual(
      ['newcomers:EXPORT', 'newcomers:HISTORY', 'newcomers:READ'].sort()
    );
  });

  it('칸마다 따로 고른 예전 그룹은 «일부» 로 보인다 — 메뉴마다, 섞여 있으면 «모든 메뉴» 도', () => {
    render(
      <PermissionMatrix
        rows={ROWS}
        checked={new Set(['bulletin:READ', 'bulletin:CREATE'])}
        onChange={vi.fn()}
      />
    );
    expect(screen.getAllByText('일부')).toHaveLength(2);
  });

  it('보기 전용에는 고르는 칸이 없고 단계를 글자로', () => {
    render(<PermissionMatrix rows={ROWS} />);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.getByText('보기')).toBeTruthy();
    expect(screen.getByText('없음')).toBeTruthy();
  });
});
