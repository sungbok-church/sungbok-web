import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { PASTOR_DEFAULTS } from './pastors';
import { pastorsFrom } from './pastorsLoad.server';

const BASE = 'https://x.supabase.co';
const row = (role: 'LEAD' | 'EMERITUS', name: string) => ({
  role,
  name,
  salutation: 's',
  headline: 'h',
  greeting: 'g',
  photo: null,
  sign: null,
});

describe('pastorsFrom', () => {
  it('직분마다 한 사람 — 없는 직분은 기본값', () => {
    const got = pastorsFrom({ data: [row('LEAD', '새 이름')], error: null }, BASE);
    expect(got.LEAD.name).toBe('새 이름');
    expect(got.EMERITUS).toEqual(PASTOR_DEFAULTS.EMERITUS);
  });

  it('읽기 오류는 던진다', () => {
    expect(() => pastorsFrom({ data: null, error: { message: 'boom' } }, BASE)).toThrow('boom');
  });
});
