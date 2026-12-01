import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { saveWorship } from './worshipActions';

const ID = '0190a0b0-0000-7000-8000-000000000001';

const m = vi.hoisted(() => ({
  perms: new Set<string>(['worship:UPDATE']),
  limit: null as string | null,
  rpc: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ updateTag: m.updateTag, revalidatePath: m.revalidatePath }));
vi.mock('../server/adminContext.server', () => ({
  actionPermission: vi.fn(async (menu: string, action: string) =>
    m.perms.has(`${menu}:${action}`) ? { user: { id: 'u' } } : null
  ),
  NO_PERMISSION: { ok: false, error: { code: 'NO_PERMISSION', message: '권한이 없습니다.' } },
}));
vi.mock('@/shared/api/supabase/serverClient.server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    rpc: async (name: string, args: unknown) =>
      name === 'my_department_limit' ? { data: m.limit, error: null } : m.rpc(name, args),
  })),
}));

const row = {
  id: ID,
  day: 'SUNDAY',
  name: '주일 1부',
  startsAt: '07:00',
  place: '예루살렘성전 3F',
  note: '',
};
const adult = { department: null, seen: [{ id: ID, updatedAt: 't1' }], rows: [row] };

beforeEach(() => {
  m.perms = new Set(['worship:UPDATE']);
  m.limit = null;
  m.rpc.mockResolvedValue({ data: true, error: null });
});
afterEach(() => vi.clearAllMocks());

describe('saveWorship', () => {
  it('장년 무리는 부서 없이 저장한다 — 공개 태그 · 관리자 화면 갱신', async () => {
    const res = await saveWorship(adult);
    expect(res).toMatchObject({ ok: true, message: '저장했습니다.' });
    expect(m.rpc).toHaveBeenCalledWith('save_worship', {
      p_seen: [{ id: ID, updated_at: 't1' }],
      p_rows: [
        {
          id: ID,
          day: 'SUNDAY',
          name: '주일 1부',
          starts_at: '07:00',
          place: '예루살렘성전 3F',
          note: '',
        },
      ],
    });
    expect(m.updateTag).toHaveBeenCalledWith('worship');
    expect(m.revalidatePath).toHaveBeenCalledWith('/admin/worship', 'layout');
  });

  it('부서 무리는 DB 의 부서 값으로', async () => {
    await saveWorship({ ...adult, department: 'young-adult' });
    expect(m.rpc).toHaveBeenCalledWith(
      'save_worship',
      expect.objectContaining({ p_department: 'YOUNG_ADULT' })
    );
  });

  it('«다음세대 부서» 수정 권한은 부서 무리만', async () => {
    m.perms = new Set(['departments:UPDATE']);
    expect(await saveWorship({ ...adult, department: 'infant' })).toMatchObject({ ok: true });
    expect(await saveWorship(adult)).toMatchObject({ ok: false, error: { code: 'NO_PERMISSION' } });
  });

  it('권한이 없으면 저장하지 않는다', async () => {
    m.perms = new Set();
    expect(await saveWorship({ ...adult, department: 'infant' })).toMatchObject({
      ok: false,
      error: { code: 'NO_PERMISSION' },
    });
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it('부서 범위가 정해진 사람은 자기 부서만(장년도 안 된다)', async () => {
    m.limit = 'INFANT';
    expect(await saveWorship(adult)).toMatchObject({ error: { code: 'NO_PERMISSION' } });
    expect(await saveWorship({ ...adult, department: 'middle' })).toMatchObject({
      error: { code: 'NO_PERMISSION' },
    });
    expect(await saveWorship({ ...adult, department: 'infant' })).toMatchObject({ ok: true });
  });

  it('화면을 연 뒤 바뀌었으면 충돌', async () => {
    m.rpc.mockResolvedValue({ data: false, error: null });
    expect(await saveWorship(adult)).toMatchObject({ ok: false, error: { code: 'CONFLICT' } });
    expect(m.updateTag).not.toHaveBeenCalled();
  });

  it('입력이 틀리면 칸 오류', async () => {
    const res = await saveWorship({ ...adult, rows: [{ ...row, name: '' }] });
    expect(res.ok).toBe(false);
    expect(m.rpc).not.toHaveBeenCalled();
  });
});
