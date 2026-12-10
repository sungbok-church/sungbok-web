import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { CHURCH_LOCATION_DEFAULTS } from './churchLocation';
import { churchLocationFrom } from './churchLocationLoad.server';

const ROW = {
  address: '주소',
  address_detail: null,
  phone: '02-000-0000',
  phone_hours: null,
  fax: null,
  email: null,
  parking: null,
  transit: null,
};

describe('churchLocationFrom', () => {
  it('읽은 줄을 화면 값으로', () => {
    expect(churchLocationFrom({ data: ROW, error: null }).phone).toBe('02-000-0000');
  });

  it('줄이 없으면(옮기기 전) 기본값', () => {
    expect(churchLocationFrom({ data: null, error: null })).toEqual(CHURCH_LOCATION_DEFAULTS);
  });

  it('읽기 오류는 던진다 — 서버 캐시가 실패를 담고 직전 값 · 기본값으로 버틴다', () => {
    expect(() => churchLocationFrom({ data: null, error: { message: 'boom' } })).toThrow('boom');
  });
});
