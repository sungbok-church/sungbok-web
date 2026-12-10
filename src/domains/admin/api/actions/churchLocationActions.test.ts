import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { saveChurchLocation } from './churchLocationActions';

const ROW = '0190a0b0-0000-7000-8000-0000000000a1';

const m = vi.hoisted(() => ({
  allowed: true,
  row: null as { id: string } | null,
  versioned: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock('next/cache', () => ({ updateTag: m.updateTag, revalidatePath: m.revalidatePath }));
vi.mock('../server/adminContext.server', () => ({
  actionPermission: vi.fn(async (menu: string, action: string) =>
    m.allowed && menu === 'location' && action === 'UPDATE' ? { user: { id: 'u' } } : null
  ),
  NO_PERMISSION: { ok: false, error: { code: 'NO_PERMISSION', message: '권한이 없습니다.' } },
}));
vi.mock('../server/versionedUpdate.server', () => ({ updateVersioned: m.versioned }));
vi.mock('@/shared/api/supabase/serverClient.server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from: () => ({ select: () => ({ maybeSingle: async () => ({ data: m.row, error: null }) }) }),
  })),
}));

const input = {
  address: '서울특별시 동대문구 장안벚꽃로 139',
  addressDetail: '',
  phone: '02-2245-5840',
  phoneHours: '평일 09:00 – 18:00',
  fax: ' ',
  email: 'sungbok1979@naver.com',
  parking: '교회 주차장',
  transit: '',
  updatedAt: 't1',
};

beforeEach(() => {
  m.allowed = true;
  m.row = { id: ROW };
  m.versioned.mockResolvedValue({ ok: true, data: { updatedAt: 't2' }, message: '저장했습니다.' });
});
afterEach(() => vi.clearAllMocks());

describe('saveChurchLocation', () => {
  it('칸을 저장하고(빈 칸은 null) 공개 화면 태그를 지운다', async () => {
    const res = await saveChurchLocation(input);
    expect(m.versioned).toHaveBeenCalledWith(expect.anything(), 'church_location', ROW, 't1', {
      address: '서울특별시 동대문구 장안벚꽃로 139',
      address_detail: null,
      phone: '02-2245-5840',
      phone_hours: '평일 09:00 – 18:00',
      fax: null,
      email: 'sungbok1979@naver.com',
      parking: '교회 주차장',
      transit: null,
    });
    expect(res).toMatchObject({ ok: true });
    expect(m.updateTag).toHaveBeenCalledWith('church-location');
  });

  it('«찾아오시는 길» 수정 권한이 없으면 막는다', async () => {
    m.allowed = false;
    expect(await saveChurchLocation(input)).toMatchObject({
      ok: false,
      error: { code: 'NO_PERMISSION' },
    });
    expect(m.versioned).not.toHaveBeenCalled();
  });

  it('줄이 없으면 NOT_FOUND, 저장에 실패하면 태그를 지우지 않는다', async () => {
    m.row = null;
    expect(await saveChurchLocation(input)).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
    m.row = { id: ROW };
    m.versioned.mockResolvedValue({ ok: false, error: { code: 'CONFLICT', message: '충돌' } });
    await saveChurchLocation(input);
    expect(m.updateTag).not.toHaveBeenCalled();
  });
});
