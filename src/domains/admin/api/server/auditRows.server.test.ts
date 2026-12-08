import { describe, expect, it, vi } from 'vitest';

import {
  menuRowNames,
  referenceNames,
  rowActorNameMap,
  withHistoryNames,
} from './auditRows.server';

const row = (id: number, actor_id: string | null) => ({
  id,
  table_name: 'groups',
  action: 'UPDATE',
  at: 't',
  changes: {},
  actor_id,
});

const M1 = '01a1f5c5-0000-7000-8000-0000000000m1'.replace('m1', 'a1');
const G1 = '01a1f5c5-0000-7000-8000-0000000000b1';
const U1 = 'd935ee10-e856-4ddd-a9c4-02ed6d730a97';

describe('referenceNames', () => {
  it('바뀐 칸에 나온 메뉴 · 그룹 · 사람 id 를 이름표로', async () => {
    const tables: Record<
      string,
      { id: string; name?: string; label?: string | null; default_label?: string }[]
    > = {
      menus: [{ id: M1, label: null, default_label: '주보' }],
      groups: [{ id: G1, name: '콘텐츠 담당' }],
    };
    const client = {
      from: (t: string) => ({
        select: () => ({ in: async () => ({ data: tables[t], error: null }) }),
      }),
      rpc: vi.fn(async () => ({ data: [{ id: U1, name: '홍길동' }], error: null })),
    };
    const names = await referenceNames(client as never, [
      { changes: { menu_id: M1, group_id: G1 } },
      { changes: { user_id: [U1, U1], name: '무시' } },
    ]);
    expect(names).toEqual({ [M1]: '주보', [G1]: '콘텐츠 담당', [U1]: '홍길동' });
  });

  it('직분 — 담당자의 role_id 와 섬기는 이들 명단(members, 등록 · 수정 모양 모두) 안의 role_id 를 공통코드 이름으로', async () => {
    const R1 = '01a1f5c5-0000-7000-8000-0000000000e1';
    const R2 = '01a1f5c5-0000-7000-8000-0000000000e2';
    const R3 = '01a1f5c5-0000-7000-8000-0000000000e3';
    const asked: string[][] = [];
    const client = {
      from: (t: string) => ({
        select: () => ({
          in: async (_c: string, ids: string[]) => {
            if (t === 'codes') asked.push([...ids].sort());
            return {
              data:
                t === 'codes'
                  ? [
                      { id: R1, label: '목사' },
                      { id: R2, label: '전도사' },
                      { id: R3, label: '장로' },
                    ]
                  : [],
              error: null,
            };
          },
        }),
      }),
      rpc: vi.fn(),
    };
    const names = await referenceNames(client as never, [
      { changes: { role_id: R1 } },
      { changes: { members: [{ role_id: R2, name: '가' }] } },
      { changes: { members: [[{ role_id: R2 }], [{ role_id: R3 }, { role: 'PASTOR' }]] } },
    ]);
    expect(asked).toEqual([[R1, R2, R3].sort()]);
    expect(names).toEqual({ [R1]: '목사', [R2]: '전도사', [R3]: '장로' });
  });

  it('예배 영상 — 카테고리 id 는 카테고리 이름(공통 분류에 없으면), 재생목록 id 는 채널 재생목록 이름', async () => {
    const C1 = '01a1f5c5-0000-7000-8000-0000000000d1';
    const PL = 'PLE3XUsm60vXRJfKfjTduV4HPOhLx7xa5b';
    const tables: Record<string, unknown[]> = {
      categories: [],
      video_categories: [{ id: C1, name: '에스라 강해' }],
      youtube_channel_playlists: [{ playlist_id: PL, title: '에스라 강해 재생목록' }],
    };
    const client = {
      from: (t: string) => ({
        select: () => ({ in: async () => ({ data: tables[t] ?? [], error: null }) }),
      }),
      rpc: vi.fn(),
    };
    const names = await referenceNames(client as never, [
      { changes: { category_id: C1, playlist_id: PL, sort: 10 } },
    ]);
    expect(names).toEqual({ [C1]: '에스라 강해', [PL]: '에스라 강해 재생목록' });
  });

  it('글의 파일 묶음 칸(쪽 · 사진 · 파일)은 «파일 n개(앞 두 파일 이름 외 n)» 로 — 같은 장수로 바꿔 끼워도 다르게 보인다, 정리돼 없어진 묶음은 «파일 정리됨»', async () => {
    const L1 = '01a1f5c5-0000-7000-8000-0000000000c1';
    const L2 = '01a1f5c5-0000-7000-8000-0000000000c2';
    const L3 = '01a1f5c5-0000-7000-8000-0000000000c3';
    const client = {
      from: (t: string) => ({
        select: () => ({
          // 묶음과 그 파일을 한 번에(file_lists → files) — 파일 표를 따로 읽지 않는다
          in: async () => ({
            data:
              t === 'file_lists'
                ? [
                    {
                      id: L1,
                      files: [
                        { original_name: 'b.jpg', sort: 2 },
                        { original_name: 'a.jpg', sort: 1 },
                        { original_name: 'c.jpg', sort: 3 },
                      ],
                    },
                    { id: L2, files: [{ original_name: 'd.jpg', sort: 1 }] },
                  ]
                : null,
            error: null,
          }),
        }),
      }),
      rpc: vi.fn(),
    };
    const names = await referenceNames(client as never, [
      { changes: { pages_list_id: [L1, L2] } },
      { changes: { images_list_id: L3 } },
    ]);
    expect(names).toEqual({
      [L1]: '파일 3개(a.jpg, b.jpg 외 1)',
      [L2]: '파일 1개(d.jpg)',
      [L3]: '파일 정리됨',
    });
  });

  it('묶음이 많으면 나눠 읽는다 — 서버의 한 번에 주는 줄 수(1000)에 잘려 «파일 0개» 로 보이지 않게 · 주소가 너무 길지 않게', async () => {
    const ids = Array.from(
      { length: 45 },
      (_, i) => `01a1f5c5-0000-7000-8000-${String(i).padStart(12, '0')}`
    );
    const calls: { table: string; n: number }[] = [];
    const client = {
      from: (t: string) => ({
        select: () => ({
          in: async (_col: string, values: string[]) => {
            calls.push({ table: t, n: values.length });
            return {
              data:
                t === 'file_lists'
                  ? values.map(id => ({ id, files: [{ original_name: 'a.jpg', sort: 1 }] }))
                  : null,
              error: null,
            };
          },
        }),
      }),
      rpc: vi.fn(),
    };
    const names = await referenceNames(
      client as never,
      ids.map(id => ({ changes: { images_list_id: id } }))
    );
    expect(Object.values(names).every(n => n === '파일 1개(a.jpg)')).toBe(true);
    expect(Object.keys(names)).toHaveLength(45);
    // 20개씩 — 묶음 표만 3번(파일은 묶음에 딸려 함께 온다)
    expect(calls.filter(c => c.table === 'files')).toEqual([]);
    expect(calls.filter(c => c.table === 'file_lists').map(c => c.n)).toEqual([20, 20, 5]);
  });

  it('분류 칸(category_id)은 분류 이름으로', async () => {
    const C1 = '01a1f5c5-0000-7000-8000-0000000000d1';
    const client = {
      from: (t: string) => ({
        select: () => ({
          in: async () => ({
            data: t === 'categories' ? [{ id: C1, label: '부흥집회' }] : [],
            error: null,
          }),
        }),
      }),
      rpc: vi.fn(),
    };
    expect(await referenceNames(client as never, [{ changes: { category_id: C1 } }])).toEqual({
      [C1]: '부흥집회',
    });
  });

  it('찾을 id 가 없으면 DB 를 부르지 않는다', async () => {
    const client = { from: vi.fn(), rpc: vi.fn() };
    expect(await referenceNames(client as never, [{ changes: { name: '가' } }])).toEqual({});
    expect(client.from).not.toHaveBeenCalled();
  });
});

describe('withHistoryNames — 이력 창의 «누가» 와 바뀐 칸의 이름표를 함께', () => {
  it('사람 이름은 한 번에 — 한 사람(actor) · 바뀐 칸의 사람을 합쳐 actor_names 를 한 번만 부른다', async () => {
    const U2 = 'd935ee10-e856-4ddd-a9c4-02ed6d730a98';
    const rpc = vi.fn(async () => ({
      data: [
        { id: U1, name: '홍길동' },
        { id: U2, name: '김철수' },
      ],
      error: null,
    }));
    const { items, names } = await withHistoryNames({ rpc } as never, [
      { ...row(1, U2), changes: { user_id: U1 } },
      row(2, null),
      row(3, 'u9'),
      row(4, U2),
    ]);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('actor_names', { p_ids: [U1, U2, 'u9'] });
    // 사람이 없는 변경은 «시스템», 이름을 못 찾으면 «알 수 없는 사용자»
    expect(items.map(r => r.actorName)).toEqual([
      '김철수',
      '시스템',
      '알 수 없는 사용자',
      '김철수',
    ]);
    // 이름표는 바뀐 칸에 나온 것만
    expect(names).toEqual({ [U1]: '홍길동' });
  });

  it('사람이 하나도 없으면 DB 를 부르지 않는다', async () => {
    const rpc = vi.fn();
    const { items } = await withHistoryNames({ rpc } as never, [row(1, null)]);
    expect(rpc).not.toHaveBeenCalled();
    expect(items[0]?.actorName).toBe('시스템');
  });
});

describe('LIST_FIELDS', () => {
  it('이력에서 이름표로 바꾸는 묶음 칸(…_list_id)은 모두 «파일 n개» 로 읽는다 — 빠지면 uuid 가 그대로 보인다', async () => {
    const { REFERENCE_FIELDS } = await import('../../lib/auditLabels');
    const { LIST_FIELDS } = await import('./auditRows.server');
    const lists = [...REFERENCE_FIELDS].filter(f => f.endsWith('_list_id'));
    expect(lists.filter(f => !LIST_FIELDS.has(f))).toEqual([]);
  });
});

describe('menuRowNames — 메뉴 관리 전체 이력에서 줄 id → 메뉴 이름', () => {
  it('지금 메뉴는 바꾼 이름(없으면 기본 이름), 지워진 메뉴는 그 기록의 기본 이름', async () => {
    const client = {
      from: () => ({
        select: () => ({
          in: async () => ({
            data: [
              { id: 'm1', label: null, default_label: '주일예배' },
              { id: 'm2', label: '금요예배', default_label: '금요 생수의 강' },
            ],
            error: null,
          }),
        }),
      }),
    };
    const names = await menuRowNames(client as never, [
      { row_id: 'm1', action: 'UPDATE', changes: { sort: [10, 20] } },
      { row_id: 'm2', action: 'UPDATE', changes: { is_active: [true, false] } },
      { row_id: 'gone', action: 'DELETE', changes: { default_label: '지울분류', label: null } },
      { row_id: 'gone', action: 'UPDATE', changes: { sort: [50, 51] } },
    ]);
    expect(names).toEqual({ m1: '주일예배', m2: '금요예배', gone: '지울분류' });
  });
});

describe('rowActorNameMap — 글 한 건의 사람 이름(본문과 동시에 부른다)', () => {
  it('표 · 키로 DB 함수를 한 번 불러 id → 이름 표로', async () => {
    const rpc = vi.fn(async () => ({ data: [{ id: U1, name: '홍길동' }], error: null }));
    expect(await rowActorNameMap({ rpc } as never, 'bulletins', 'b1')).toEqual({ [U1]: '홍길동' });
    expect(rpc).toHaveBeenCalledWith('row_actor_names', { p_table: 'bulletins', p_key: 'b1' });
  });
  it('한 줄뿐인 설정은 키 없이, 못 읽으면 빈 표(이름 없이 시각만 보인다)', async () => {
    const rpc = vi.fn(async () => ({ data: null, error: { message: 'x' } }));
    expect(await rowActorNameMap({ rpc } as never, 'church_location')).toEqual({});
    expect(rpc).toHaveBeenCalledWith('row_actor_names', { p_table: 'church_location' });
  });
});
