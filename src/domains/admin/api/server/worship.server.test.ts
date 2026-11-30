import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { groupWorshipRows } from './worship.server';

const row = (over: object) => ({
  id: 'a',
  department: null,
  sort: 1,
  day: 'SUNDAY' as const,
  name: '주일 1부',
  starts_at: '07:00:00',
  place: '예루살렘성전 3F',
  note: null,
  updated_at: 't1',
  ...over,
});

describe('groupWorshipRows — DB 줄 → 화면의 무리(장년 · 부서)', () => {
  it('무리마다 순서대로, 시각은 «HH:MM», 빈 안내는 빈 글자', () => {
    const groups = groupWorshipRows([
      row({ id: 'y2', department: 'YOUNG_ADULT', sort: 2, starts_at: '20:30:00' }),
      row({ id: 'a2', sort: 2, note: '월~금' }),
      row({ id: 'y1', department: 'YOUNG_ADULT' }),
      row({ id: 'a1' }),
    ]);
    expect(groups.adult.map(r => r.id)).toEqual(['a1', 'a2']);
    expect(groups.adult[1]).toEqual({
      id: 'a2',
      day: 'SUNDAY',
      name: '주일 1부',
      startsAt: '07:00',
      place: '예루살렘성전 3F',
      note: '월~금',
      updatedAt: 't1',
    });
    expect(groups.adult[0].note).toBe('');
    expect(groups.departments['young-adult']?.map(r => [r.id, r.startsAt])).toEqual([
      ['y1', '07:00'],
      ['y2', '20:30'],
    ]);
    expect(groups.departments.infant).toEqual([]);
  });
});
