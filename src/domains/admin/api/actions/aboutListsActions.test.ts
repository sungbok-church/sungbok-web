import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { saveHistory, saveStaff, saveTraining } from './aboutListsActions';

const LIST = '0190a0b0-0000-7000-8000-000000000001';
const ROW = '0190a0b0-0000-7000-8000-0000000000a1';
/** 직분(공통코드 STAFF_ROLE) id */
const PASTOR = '0190a0b0-0000-7000-8000-0000000000c1';

const m = vi.hoisted(() => ({
  allowed: new Set<string>(),
  row: null as Record<string, unknown> | null,
  codes: [] as { id: string }[],
  codeQuery: vi.fn(),
  keep: vi.fn(),
  versioned: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock('next/cache', () => ({ updateTag: m.updateTag, revalidatePath: m.revalidatePath }));
vi.mock('../server/adminContext.server', () => ({
  actionPermission: vi.fn(async (menu: string, action: string) =>
    action === 'UPDATE' && m.allowed.has(menu) ? { user: { id: 'u' } } : null
  ),
  NO_PERMISSION: { ok: false, error: { code: 'NO_PERMISSION', message: '권한이 없습니다.' } },
}));
vi.mock('../server/fileList.server', () => ({ keepFileList: m.keep }));
vi.mock('../server/versionedUpdate.server', () => ({ updateVersioned: m.versioned }));
vi.mock('@/shared/api/supabase/serverClient.server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from: (table: string) => ({
      select: () => ({
        maybeSingle: async () => ({ data: m.row, error: null }),
        // 공통코드 — .eq('group_key', …) 로 좁혀 읽는다
        eq: async (column: string, value: string) => {
          m.codeQuery(table, column, value);
          return { data: m.codes, error: null };
        },
      }),
    }),
  })),
}));

const img = {
  path: `staff/${LIST}/0190a0b0-0000-7000-8000-000000000002.webp`,
  kind: 'IMAGE',
  width: 800,
  height: 1000,
  bytes: 1,
  originalName: 'a.webp',
  alt: null,
};

beforeEach(() => {
  m.allowed = new Set(['staff', 'training', 'history']);
  m.row = { id: ROW, photos_list_id: 'L-old' };
  m.codes = [{ id: PASTOR }];
  m.keep.mockResolvedValue({ ok: true, data: { listId: 'L-new' } });
  m.versioned.mockResolvedValue({ ok: true, data: { updatedAt: 't2' }, message: '저장했습니다.' });
});
afterEach(() => vi.clearAllMocks());

describe('saveStaff', () => {
  const input = {
    members: [
      { key: 'a', roleId: PASTOR, name: '이원효', duties: '수석목사', photo: [img], legacy: null },
    ],
    updatedAt: 't1',
  };

  it('사진을 한 묶음으로(지금 묶음과 같으면 그대로), 명단은 경로를 적어 저장하고 태그를 지운다', async () => {
    expect(await saveStaff(input)).toMatchObject({ ok: true });
    expect(m.keep).toHaveBeenCalledWith(
      expect.anything(),
      'staff',
      [expect.objectContaining({ path: img.path })],
      'L-old'
    );
    expect(m.versioned).toHaveBeenCalledWith(expect.anything(), 'staff_page', ROW, 't1', {
      photos_list_id: 'L-new',
      members: [
        {
          role_id: PASTOR,
          name: '이원효',
          duties: ['수석목사'],
          photo: img.path,
          legacy: null,
        },
      ],
    });
    expect(m.updateTag).toHaveBeenCalledWith('staff');
  });

  it('직분은 role_id 하나로만 적는다(옛 글자 role 은 적지 않는다 — ADR 0037)', async () => {
    await saveStaff(input);
    expect(m.versioned.mock.calls[0][4].members[0]).not.toHaveProperty('role');
  });

  it('직분은 공통코드 STAFF_ROLE 에 있는 것만 — 없으면(지워졌거나 다른 묶음) 저장하지 않는다', async () => {
    m.codes = [];
    const res = await saveStaff(input);
    expect(m.codeQuery).toHaveBeenCalledWith('codes', 'group_key', 'STAFF_ROLE');
    expect(res).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } });
    expect(res.ok ? '' : res.error.message).toContain('직분');
    expect(m.versioned).not.toHaveBeenCalled();
    expect(m.updateTag).not.toHaveBeenCalled();
  });

  it('사진이 하나도 없으면 묶음 없이, 권한이 없으면 막는다', async () => {
    await saveStaff({ ...input, members: [{ ...input.members[0], photo: [] }] });
    expect(m.keep).not.toHaveBeenCalled();
    expect(m.versioned.mock.calls[0][4]).toMatchObject({ photos_list_id: null });
    m.allowed = new Set(['training']);
    expect(await saveStaff(input)).toMatchObject({ error: { code: 'NO_PERMISSION' } });
  });
});

describe('saveTraining', () => {
  it('코스를 저장하고 태그를 지운다, 실패하면 태그를 지우지 않는다', async () => {
    m.row = { id: ROW };
    const input = {
      stages: [
        {
          key: 's',
          title: '기초코스',
          courses: [{ key: 'c', name: '새가족 훈련', weeks: '5', description: '' }],
        },
      ],
      updatedAt: 't1',
    };
    expect(await saveTraining(input)).toMatchObject({ ok: true });
    expect(m.versioned).toHaveBeenCalledWith(expect.anything(), 'training_page', ROW, 't1', {
      stages: [
        { title: '기초코스', courses: [{ name: '새가족 훈련', weeks: 5, description: '' }] },
      ],
    });
    expect(m.updateTag).toHaveBeenCalledWith('training');
    m.updateTag.mockClear();
    m.versioned.mockResolvedValue({ ok: false, error: { code: 'CONFLICT', message: '충돌' } });
    await saveTraining(input);
    expect(m.updateTag).not.toHaveBeenCalled();
  });
});

describe('saveHistory', () => {
  const himg = { ...img, path: `history/${LIST}/0190a0b0-0000-7000-8000-000000000003.webp` };
  const input = {
    pages: [
      {
        key: 'p',
        photo: [himg],
        legacy: 'wall-1',
        era: '1979 — 2000',
        alt: '설명',
        years: [{ key: 'y', year: '1979', joined: false, content: '4.8 창립\n- 창립자' }],
      },
      {
        key: 'q',
        photo: [],
        legacy: 'wall-2',
        era: '1979 — 2000',
        alt: '',
        years: [{ key: 'z', year: '1989', joined: false, content: '4.1 10주년' }],
      },
    ],
    updatedAt: 't1',
  };

  it('사진을 한 묶음으로, 쪽은 경로 · 줄 목록으로 적어 저장하고 태그를 지운다', async () => {
    expect(await saveHistory(input)).toMatchObject({ ok: true });
    expect(m.keep).toHaveBeenCalledWith(
      expect.anything(),
      'history',
      [expect.objectContaining({ path: himg.path })],
      'L-old'
    );
    expect(m.versioned).toHaveBeenCalledWith(expect.anything(), 'history_page', ROW, 't1', {
      photos_list_id: 'L-new',
      pages: [
        {
          photo: himg.path,
          legacy: null,
          era: '1979 — 2000',
          alt: '설명',
          years: [
            { year: 1979, joined: false, entries: [{ date: '4.8', text: '창립', note: '창립자' }] },
          ],
        },
        {
          photo: null,
          legacy: 'wall-2',
          era: '1979 — 2000',
          alt: '',
          years: [
            { year: 1989, joined: false, entries: [{ date: '4.1', text: '10주년', note: '' }] },
          ],
        },
      ],
    });
    expect(m.updateTag).toHaveBeenCalledWith('history');
    expect(m.revalidatePath).toHaveBeenCalledWith('/admin/history');
  });

  it('올린 사진이 없으면 묶음 없이, 내용의 틀린 줄은 그 칸 오류로 막는다, 권한이 없으면 막는다', async () => {
    await saveHistory({ ...input, pages: [{ ...input.pages[0], photo: [] }] });
    expect(m.keep).not.toHaveBeenCalled();
    expect(m.versioned.mock.calls[0][4]).toMatchObject({ photos_list_id: null });
    const bad = await saveHistory({
      ...input,
      pages: [
        { ...input.pages[0], years: [{ key: 'y', year: '1979', joined: false, content: '창립' }] },
      ],
    });
    expect(bad).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } });
    m.allowed = new Set(['staff']);
    expect(await saveHistory(input)).toMatchObject({ error: { code: 'NO_PERMISSION' } });
  });

  it('줄이 없으면 NOT_FOUND, 저장에 실패하면 태그를 지우지 않는다', async () => {
    m.row = null;
    expect(await saveHistory(input)).toMatchObject({ error: { code: 'NOT_FOUND' } });
    m.row = { id: ROW, photos_list_id: null };
    m.versioned.mockResolvedValue({ ok: false, error: { code: 'CONFLICT', message: 'x' } });
    await saveHistory(input);
    expect(m.updateTag).not.toHaveBeenCalled();
  });
});
