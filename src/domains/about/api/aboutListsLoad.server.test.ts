import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { staffFrom, trainingFrom } from './aboutListsLoad.server';
import { STAFF_DEFAULTS } from './staff';
import { TRAINING_DEFAULTS } from './training';

const BASE = 'https://x.supabase.co';
const P = '0190a0b0-0000-7000-8000-0000000000c1';
const ROLES = { data: [{ id: P, label: '담당 목사' }], error: null };

describe('staffFrom · trainingFrom', () => {
  it('읽은 줄을 화면 값으로 — 직분 이름은 공통코드에서', () => {
    const staff = staffFrom(
      {
        data: {
          members: [{ role_id: P, name: '새 목사', duties: [], photo: null, legacy: null }],
          photos: null,
        },
        error: null,
      },
      ROLES,
      BASE
    );
    expect(staff.map(m => [m.name, m.roleLabel])).toEqual([['새 목사', '담당 목사']]);
    expect(
      trainingFrom({
        data: { stages: [{ title: '가', courses: [{ name: 'a', weeks: 1, description: '' }] }] },
        error: null,
      })[0].title
    ).toBe('가');
  });

  it('줄이 없으면(옮기기 전) 기본값, 오류는 던진다(명단 · 직분 둘 다)', () => {
    expect(staffFrom({ data: null, error: null }, ROLES, BASE)).toEqual(STAFF_DEFAULTS);
    expect(trainingFrom({ data: null, error: null })).toEqual(TRAINING_DEFAULTS);
    expect(() => staffFrom({ data: null, error: { message: 'boom' } }, ROLES, BASE)).toThrow(
      'boom'
    );
    expect(() =>
      staffFrom(
        { data: { members: [], photos: null }, error: null },
        { data: null, error: { message: 'codes' } },
        BASE
      )
    ).toThrow('codes');
  });

  it('명단을 모두 지웠으면 빈 명단(기본값으로 되살리지 않는다)', () => {
    expect(staffFrom({ data: { members: [], photos: null }, error: null }, ROLES, BASE)).toEqual(
      []
    );
  });
});
