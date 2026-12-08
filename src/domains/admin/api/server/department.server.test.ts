import { describe, expect, it } from 'vitest';

import { loadStaffRoles } from './department.server';

const ROWS = [
  { id: 'r1', label: '부장', is_active: true },
  { id: 'r2', label: '총무', is_active: false },
  { id: 'r3', label: '교사', is_active: false },
];
const client = () =>
  ({
    from: () => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        order: async () => ({ data: ROWS }),
      };
      return chain;
    },
  }) as never;

describe('loadStaffRoles', () => {
  it('켜진 직분 + 꺼졌어도 이미 고른 직분', async () => {
    expect(await loadStaffRoles(client(), ['r2'])).toEqual([
      { value: 'r1', label: '부장' },
      { value: 'r2', label: '총무' },
    ]);
  });

  it('고른 직분을 약속으로 받는다 — 부서를 읽는 동안 직분도 함께 읽게', async () => {
    let resolve: (ids: string[]) => void = () => {};
    const selected = new Promise<string[]>(r => (resolve = r));
    const roles = loadStaffRoles(client(), selected);
    resolve(['r3']);
    expect(await roles).toEqual([
      { value: 'r1', label: '부장' },
      { value: 'r3', label: '교사' },
    ]);
  });
});
