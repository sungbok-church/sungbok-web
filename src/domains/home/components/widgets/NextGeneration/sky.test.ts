import { describe, expect, it } from 'vitest';

import { phaseGroups, TWINKLE_PHASES } from './sky';

describe('phaseGroups', () => {
  it('별을 위상 수만큼 i % n 으로 나누고 원래 번호를 함께 둔다(같은 입력이면 늘 같은 묶음)', () => {
    expect(phaseGroups(['a'])).toHaveLength(TWINKLE_PHASES.length);
    const g = phaseGroups(['a', 'b', 'c', 'd', 'e', 'f'], 4);
    expect(g).toHaveLength(4);
    expect(g[0]).toEqual([
      ['a', 0],
      ['e', 4],
    ]);
    expect(g[1]).toEqual([
      ['b', 1],
      ['f', 5],
    ]);
    expect(g.flat()).toHaveLength(6);
  });
});
