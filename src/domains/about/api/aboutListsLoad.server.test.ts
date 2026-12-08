import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { staffFrom, trainingFrom } from './aboutListsLoad.server';
import { STAFF_DEFAULTS } from './staff';
import { TRAINING_DEFAULTS } from './training';

const BASE = 'https://x.supabase.co';

describe('staffFrom · trainingFrom', () => {
  it('읽은 줄을 화면 값으로', () => {
    const staff = staffFrom(
      {
        data: {
          members: [{ role: 'PASTOR', name: '새 목사', duties: [], photo: null, legacy: null }],
          photos: null,
        },
        error: null,
      },
      BASE
    );
    expect(staff.map(m => m.name)).toEqual(['새 목사']);
    expect(
      trainingFrom({
        data: { stages: [{ title: '가', courses: [{ name: 'a', weeks: 1, description: '' }] }] },
        error: null,
      })[0].title
    ).toBe('가');
  });

  it('줄이 없으면(옮기기 전) 기본값, 오류는 던진다', () => {
    expect(staffFrom({ data: null, error: null }, BASE)).toEqual(STAFF_DEFAULTS);
    expect(trainingFrom({ data: null, error: null })).toEqual(TRAINING_DEFAULTS);
    expect(() => staffFrom({ data: null, error: { message: 'boom' } }, BASE)).toThrow('boom');
  });

  it('명단을 모두 지웠으면 빈 명단(기본값으로 되살리지 않는다)', () => {
    expect(staffFrom({ data: { members: [], photos: null }, error: null }, BASE)).toEqual([]);
  });
});
