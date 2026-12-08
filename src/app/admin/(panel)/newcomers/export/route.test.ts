import { afterEach, describe, expect, it, vi } from 'vitest';

import { GET } from './route';

const m = vi.hoisted(() => ({
  allowed: true,
  rows: [] as unknown[],
  audit: vi.fn(),
  filters: [] as unknown[][],
}));
vi.mock('server-only', () => ({}));
vi.mock('@/domains/admin/api/server/adminContext.server', () => ({
  actionPermission: vi.fn(async () => (m.allowed ? { user: { id: 'u' } } : null)),
}));
vi.mock('@/shared/api/supabase/serverClient.server', () => ({
  createSupabaseServerClient: vi.fn(async () => {
    const q: Record<string, unknown> = {};
    for (const k of ['select', 'order', 'eq', 'gte', 'lt'])
      q[k] = (...a: unknown[]) => (m.filters.push([k, ...a]), q);
    // 한 번에 1,000줄까지만 온다(supabase/config.toml max_rows) — 범위로 나눠 받는지 본다
    q.range = async (from: number, to: number) => (
      m.filters.push(['range', from, to]),
      { data: m.rows.slice(from, Math.min(to + 1, from + 1000)), error: null }
    );
    return {
      from: (t: string) =>
        t === 'audit_log' ? { insert: async (r: unknown) => (m.audit(r), { error: null }) } : q,
    };
  }),
}));

afterEach(() => {
  vi.clearAllMocks();
  m.filters = [];
});

const req = (qs: string) => new Request(`https://x.kr/admin/newcomers/export?${qs}`);

describe('GET /admin/newcomers/export', () => {
  it('지금 조건 그대로 .xlsx 를 주고, 내려받은 건수를 이력에 남긴다', async () => {
    m.rows = [
      {
        created_at: '2026-11-25T01:30:00Z',
        intent: 'INQUIRY',
        name: '홍길동',
        phone: '010-1',
        visit_date: null,
        message: null,
        status: 'NEW',
        note: null,
      },
    ];
    const res = await GET(req('status=NEW'));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('spreadsheetml');
    expect(res.headers.get('content-disposition')).toContain("filename*=UTF-8''");
    expect(res.headers.get('cache-control')).toContain('no-store');
    expect(m.filters).toContainEqual(['eq', 'status', 'NEW']);
    expect(m.audit).toHaveBeenCalledWith({
      table_name: 'newcomers',
      action: 'EXPORT',
      changes: { count: 1 },
    });
  });
  it('1,000줄이 넘어도 나눠 받아 모두 담는다(같은 시각의 줄이 쪽 사이에서 빠지거나 겹치지 않게 id 로도 줄 세운다)', async () => {
    m.rows = Array.from({ length: 2500 }, (_, i) => ({
      created_at: '2026-11-25T01:30:00Z',
      intent: 'REGISTER',
      name: `${i}`,
      phone: '010-1',
      visit_date: null,
      message: null,
      status: 'NEW',
      note: null,
    }));
    expect((await GET(req(''))).status).toBe(200);
    expect(m.filters.filter(f => f[0] === 'range')).toEqual([
      ['range', 0, 999],
      ['range', 1000, 1999],
      ['range', 2000, 2999],
    ]);
    expect(m.filters).toContainEqual(['order', 'id', { ascending: false }]);
    expect(m.audit).toHaveBeenCalledWith(expect.objectContaining({ changes: { count: 2500 } }));
  });
  it('«내려받기» 권한이 없으면 404', async () => {
    m.allowed = false;
    expect((await GET(req(''))).status).toBe(404);
    expect(m.audit).not.toHaveBeenCalled();
    m.allowed = true;
  });
});
