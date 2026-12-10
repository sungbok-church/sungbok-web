import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { loadAdminChurchLocation } from './churchLocation.server';

const client = (data: unknown) =>
  ({ from: () => ({ select: () => ({ maybeSingle: async () => ({ data }) }) }) }) as never;
const ROW = {
  id: 'r',
  address: '주소',
  address_detail: null,
  phone: '02-000-0000',
  phone_hours: '평일\n주일',
  fax: '02-2246-7780',
  email: null,
  parking: '주차',
  transit: null,
  created_at: 'c',
  created_by: null,
  updated_at: 'u',
  updated_by: 'p',
};

describe('loadAdminChurchLocation — 찾아오시는 길 한 줄(관리자 화면이 고치는 모양)', () => {
  it('칸은 글자 그대로(빈 칸은 빈 글자 — 폼의 칸), 기록 칸도', async () => {
    expect(await loadAdminChurchLocation(client(ROW))).toEqual({
      id: 'r',
      values: {
        address: '주소',
        addressDetail: '',
        phone: '02-000-0000',
        phoneHours: '평일\n주일',
        fax: '02-2246-7780',
        email: '',
        parking: '주차',
        transit: '',
      },
      createdAt: 'c',
      createdBy: null,
      updatedAt: 'u',
      updatedBy: 'p',
    });
  });

  it('줄이 없으면 null', async () => {
    expect(await loadAdminChurchLocation(client(null))).toBeNull();
  });
});
