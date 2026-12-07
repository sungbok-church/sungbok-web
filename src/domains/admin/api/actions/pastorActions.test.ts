import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { savePastor } from './pastorActions';

const LIST = '0190a0b0-0000-7000-8000-000000000001';
const ROW = '0190a0b0-0000-7000-8000-0000000000a1';

const m = vi.hoisted(() => ({
  allowed: true,
  row: null as { id: string; photo_list_id: string | null; sign_list_id: string | null } | null,
  eq: vi.fn(),
  keep: vi.fn(),
  versioned: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock('next/cache', () => ({ updateTag: m.updateTag, revalidatePath: m.revalidatePath }));
vi.mock('../server/adminContext.server', () => ({
  actionPermission: vi.fn(async (menu: string, action: string) =>
    m.allowed && menu === 'pastors' && action === 'UPDATE' ? { user: { id: 'u' } } : null
  ),
  NO_PERMISSION: { ok: false, error: { code: 'NO_PERMISSION', message: '권한이 없습니다.' } },
}));
vi.mock('../server/fileList.server', () => ({ keepFileList: m.keep }));
vi.mock('../server/versionedUpdate.server', () => ({ updateVersioned: m.versioned }));
vi.mock('@/shared/api/supabase/serverClient.server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from: () => ({
      select: () => ({
        eq: (...args: unknown[]) => {
          m.eq(...args);
          return { maybeSingle: async () => ({ data: m.row, error: null }) };
        },
      }),
    }),
  })),
}));

const img = {
  path: `pastors/${LIST}/0190a0b0-0000-7000-8000-000000000002.webp`,
  kind: 'IMAGE',
  width: 800,
  height: 1000,
  bytes: 1,
  originalName: 'p.webp',
  alt: null,
};
const input = {
  name: '이요셉',
  salutation: '할렐루야!',
  headline: '환영합니다.',
  greeting: '인사',
  photo: [img],
  sign: [],
  updatedAt: 't1',
};

beforeEach(() => {
  m.allowed = true;
  m.row = { id: ROW, photo_list_id: 'L-photo', sign_list_id: 'L-sign' };
  m.keep.mockResolvedValue({ ok: true, data: { listId: 'L-new' } });
  m.versioned.mockResolvedValue({ ok: true, data: { updatedAt: 't2' }, message: '저장했습니다.' });
});
afterEach(() => vi.clearAllMocks());

describe('savePastor', () => {
  it('주소의 직분 줄을 고친다 — 사진은 지금 묶음과 같으면 그대로, 비운 서명은 묶음 없이(레포의 그림)', async () => {
    const res = await savePastor('lead', input);
    expect(m.eq).toHaveBeenCalledWith('role', 'LEAD');
    expect(m.keep).toHaveBeenCalledTimes(1);
    expect(m.keep).toHaveBeenCalledWith(
      expect.anything(),
      'pastors',
      [expect.objectContaining({ path: img.path })],
      'L-photo'
    );
    expect(m.versioned).toHaveBeenCalledWith(expect.anything(), 'pastors', ROW, 't1', {
      name: '이요셉',
      salutation: '할렐루야!',
      headline: '환영합니다.',
      greeting: '인사',
      photo_list_id: 'L-new',
      sign_list_id: null,
    });
    expect(res).toMatchObject({ ok: true });
    expect(m.updateTag).toHaveBeenCalledWith('pastors');
  });

  it('직분 주소가 틀리면 NOT_FOUND, 권한이 없으면 막는다', async () => {
    expect(await savePastor('ASSOCIATE', input)).toMatchObject({ error: { code: 'NOT_FOUND' } });
    m.allowed = false;
    expect(await savePastor('lead', input)).toMatchObject({ error: { code: 'NO_PERMISSION' } });
    expect(m.versioned).not.toHaveBeenCalled();
  });

  it('저장에 실패하면 태그를 지우지 않는다', async () => {
    m.versioned.mockResolvedValue({ ok: false, error: { code: 'CONFLICT', message: '충돌' } });
    await savePastor('emeritus', input);
    expect(m.eq).toHaveBeenCalledWith('role', 'EMERITUS');
    expect(m.updateTag).not.toHaveBeenCalled();
  });
});
