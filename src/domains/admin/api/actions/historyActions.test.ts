import { afterEach, describe, expect, it, vi } from 'vitest';

import { loadHistory } from './historyActions';

const m = vi.hoisted(() => ({
  permission: vi.fn<(menu?: string, action?: string) => Promise<unknown>>(async () => ({
    user: { id: 'actor' },
  })),
  orFilter: vi.fn(),
  eqFilter: vi.fn(),
  ltFilter: vi.fn(),
  rows: [] as unknown[],
  /** 여러 메뉴 중 하나 — 권한은 한 번만 읽고 메뉴마다 본다(메뉴마다의 판단은 permission 으로 흉내) */
  any: vi.fn(async (menus: readonly string[], action: string) => {
    for (const menu of menus) {
      const ctx = await m.permission(menu, action);
      if (ctx) return ctx;
    }
    return null;
  }),
}));

vi.mock('../server/adminContext.server', () => ({
  actionPermissionAny: m.any,
  NO_PERMISSION: { ok: false, error: '권한이 없습니다.' },
}));
vi.mock('../server/auditRows.server', () => ({
  // «누가» 와 바뀐 칸의 이름표를 함께 — 사람 이름(actor_names)을 한 번만 묻는다
  withHistoryNames: vi.fn(async (_: unknown, rows: { id: number }[]) => ({
    items: rows.map(r => ({ ...r, actorName: '홍길동' })),
    names: { g1: '콘텐츠 담당' },
  })),
  worshipRowNames: vi.fn(async () => ({ w1: '장년 수요예배' })),
  menuRowNames: vi.fn(async () => ({ m1: '금요 생수의 강' })),
}));
vi.mock('@/shared/api/supabase/serverClient.server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from: () => ({
      select: () => {
        const rest: Record<string, unknown> = {
          eq: (c: string, v: string) => (m.eqFilter(c, v), rest),
          lt: (c: string, v: number) => (m.ltFilter(c, v), rest),
          order: () => ({ limit: async () => ({ data: m.rows, error: null }) }),
        };
        return {
          or: (f: string) => (m.orFilter(f), rest),
          eq: (c: string, v: string) => (m.eqFilter(c, v), rest),
        };
      },
    }),
  })),
}));

const ID = '0190a0b0-0000-7000-8000-000000000001';
afterEach(() => {
  m.rows = [];
  vi.clearAllMocks();
});

describe('loadHistory', () => {
  it('그 메뉴의 «이력조회» 권한으로 확인하고, 그 행과 딸린 행의 이력을 이름과 함께 돌려준다', async () => {
    m.rows = [{ id: 2 }, { id: 1 }];
    const res = await loadHistory({ table: 'groups', rowId: ID });
    expect(m.permission).toHaveBeenCalledWith('groups', 'HISTORY');
    expect(m.orFilter).toHaveBeenCalledWith(
      `and(table_name.eq.groups,row_id.eq.${ID}),and(parent_table.eq.groups,parent_id.eq.${ID})`
    );
    expect(res).toMatchObject({
      ok: true,
      data: {
        items: [{ id: 2, actorName: '홍길동' }, { id: 1 }],
        names: { g1: '콘텐츠 담당' },
        hasMore: false,
      },
    });
  });

  it('더 보기 — 받은 것보다 오래된 것(id 가 before 보다 작은 것)만 이어서', async () => {
    await loadHistory({ table: 'bulletins', rowId: ID }, 120);
    expect(m.ltFilter).toHaveBeenCalledWith('id', 120);
    vi.clearAllMocks();
    await loadHistory({ table: 'bulletins', rowId: ID });
    expect(m.ltFilter).not.toHaveBeenCalled();
    // 숫자가 아니면 DB 를 부르지 않는다
    expect(await loadHistory({ table: 'bulletins', rowId: ID }, 'x')).toMatchObject({ ok: false });
  });

  it('새가족 목록(한 건 없이)은 엑셀 받기 기록만 — 개인정보를 내려받은 기록을 볼 곳', async () => {
    await loadHistory({ table: 'newcomers' });
    expect(m.permission).toHaveBeenCalledWith('newcomers', 'HISTORY');
    expect(m.eqFilter).toHaveBeenCalledWith('table_name', 'newcomers');
    expect(m.eqFilter).toHaveBeenCalledWith('action', 'EXPORT');
  });

  it('사용자 이력은 «사용자» 메뉴의 이력조회 권한', async () => {
    await loadHistory({ table: 'profiles', rowId: ID });
    expect(m.permission).toHaveBeenCalledWith('users', 'HISTORY');
  });

  it('주일광고 · 성복의 뜰(한 표)은 두 메뉴 중 한쪽의 이력조회 권한 — 어느 글인지는 DB 가 거른다', async () => {
    m.permission.mockResolvedValueOnce(null);
    expect(await loadHistory({ table: 'news_videos', rowId: ID })).toMatchObject({ ok: true });
    // 권한(사용자 · 권한 목록)은 한 번만 읽는다 — Server Action 안에서는 cache 가 겹친 읽기를 덜지 못한다
    expect(m.any).toHaveBeenCalledTimes(1);
    expect(m.any).toHaveBeenCalledWith(['announcements', 'garden'], 'HISTORY');
    expect(m.permission).toHaveBeenCalledWith('announcements', 'HISTORY');
    expect(m.permission).toHaveBeenCalledWith('garden', 'HISTORY');
    m.permission.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    expect(await loadHistory({ table: 'news_videos', rowId: ID })).toMatchObject({ ok: false });
  });

  it('홈 화면 · 새가족 안내 · 찾아오시는 길(한 줄 설정)은 그 메뉴의 이력조회 권한', async () => {
    expect(await loadHistory({ table: 'home_page', rowId: ID })).toMatchObject({ ok: true });
    expect(m.permission).toHaveBeenCalledWith('home', 'HISTORY');
    expect(await loadHistory({ table: 'newcomer_guide', rowId: ID })).toMatchObject({ ok: true });
    expect(m.permission).toHaveBeenCalledWith('newcomer-guide', 'HISTORY');
    expect(await loadHistory({ table: 'church_location', rowId: ID })).toMatchObject({ ok: true });
    expect(m.permission).toHaveBeenCalledWith('location', 'HISTORY');
    expect(await loadHistory({ table: 'pastors', rowId: ID })).toMatchObject({ ok: true });
    expect(m.permission).toHaveBeenCalledWith('pastors', 'HISTORY');
    expect(await loadHistory({ table: 'staff_page', rowId: ID })).toMatchObject({ ok: true });
    expect(m.permission).toHaveBeenCalledWith('staff', 'HISTORY');
    expect(await loadHistory({ table: 'training_page', rowId: ID })).toMatchObject({ ok: true });
    expect(m.permission).toHaveBeenCalledWith('training', 'HISTORY');
    expect(await loadHistory({ table: 'history_page', rowId: ID })).toMatchObject({ ok: true });
    expect(m.permission).toHaveBeenCalledWith('history', 'HISTORY');
  });

  it('주보 한 호의 이력은 «주보» 메뉴의 이력조회 권한', async () => {
    await loadHistory({ table: 'bulletins', rowId: ID });
    expect(m.permission).toHaveBeenCalledWith('bulletin', 'HISTORY');
  });

  it('권한이 없으면 거절, 정해 둔 표가 아니거나 id 모양이 틀리면 DB 를 부르지 않는다', async () => {
    m.permission.mockResolvedValueOnce(null);
    expect(await loadHistory({ table: 'groups', rowId: ID })).toEqual({
      ok: false,
      error: '권한이 없습니다.',
    });
    expect(await loadHistory({ table: 'submission_attempts', rowId: ID })).toMatchObject({
      ok: false,
    });
    expect(await loadHistory({ table: 'groups', rowId: 'x),or(id.gt.0' })).toMatchObject({
      ok: false,
    });
    expect(m.orFilter).not.toHaveBeenCalled();
  });

  it('예배 영상의 분류 하나 — 그 분류와 딸린 카테고리 · 재생목록 연결의 이력, «예배 영상» 이나 «메뉴 관리» 이력조회 권한', async () => {
    m.permission.mockImplementation(async (menu?: string) =>
      menu === 'worship-videos' ? { user: { id: 'actor' } } : null
    );
    expect(await loadHistory({ table: 'menus', rowId: ID })).toMatchObject({ ok: true });
    expect(m.permission).toHaveBeenCalledWith('worship-videos', 'HISTORY');
    expect(m.orFilter).toHaveBeenCalledWith(
      `and(table_name.eq.menus,row_id.eq.${ID}),and(parent_table.eq.menus,parent_id.eq.${ID})`
    );
    m.permission.mockImplementation(async () => null);
    expect(await loadHistory({ table: 'menus', rowId: ID })).toMatchObject({ ok: false });
    m.permission.mockImplementation(async () => ({ user: { id: 'actor' } }));
  });

  it('메뉴 관리 전체 이력은 줄 이름(어느 메뉴인지)을 함께 준다', async () => {
    m.rows = [{ id: 1 }];
    const res = await loadHistory({ table: 'menus' });
    expect(res).toMatchObject({ ok: true, data: { rowNames: { m1: '금요 생수의 강' } } });
  });

  it('메뉴 · 분류 · 코드는 화면 전체의 이력(그 표의 모든 행) — 그 메뉴의 이력조회 권한', async () => {
    await loadHistory({ table: 'menus' });
    expect(m.permission).toHaveBeenCalledWith('menus', 'HISTORY');
    expect(m.eqFilter).toHaveBeenCalledWith('table_name', 'menus');
    await loadHistory({ table: 'codes' });
    expect(m.permission).toHaveBeenCalledWith('codes', 'HISTORY');
    expect(m.eqFilter).toHaveBeenCalledWith('table_name', 'codes');
    await loadHistory({ table: 'categories' });
    expect(m.permission).toHaveBeenCalledWith('categories', 'HISTORY');
    expect(m.eqFilter).toHaveBeenCalledWith('table_name', 'categories');
  });

  it('예배 시간표는 표 전체의 이력 — «예배 시간표» 의 이력조회 권한, 어느 예배인지(rowNames)를 함께 준다', async () => {
    m.rows = [
      {
        id: 3,
        table_name: 'worship_services',
        row_id: 'w1',
        action: 'UPDATE',
        at: 'x',
        changes: {},
        actor_id: null,
      },
    ];
    const result = await loadHistory({ table: 'worship_services' });
    expect(m.permission).toHaveBeenCalledWith('worship', 'HISTORY');
    expect(m.eqFilter).toHaveBeenCalledWith('table_name', 'worship_services');
    expect(result.ok && result.data?.rowNames).toEqual({ w1: '장년 수요예배' });
  });

  it('사용자 · 그룹은 한 건(rowId)이 있어야 한다', async () => {
    expect(await loadHistory({ table: 'groups' })).toMatchObject({ ok: false });
    expect(m.eqFilter).not.toHaveBeenCalled();
    expect(m.orFilter).not.toHaveBeenCalled();
  });
});
