import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { saveStaff, saveTraining } from './aboutListsActions';

const LIST = '0190a0b0-0000-7000-8000-000000000001';
const ROW = '0190a0b0-0000-7000-8000-0000000000a1';

const m = vi.hoisted(() => ({
  allowed: new Set<string>(),
  row: null as Record<string, unknown> | null,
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
    from: () => ({ select: () => ({ maybeSingle: async () => ({ data: m.row, error: null }) }) }),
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
  m.allowed = new Set(['staff', 'training']);
  m.row = { id: ROW, photos_list_id: 'L-old' };
  m.keep.mockResolvedValue({ ok: true, data: { listId: 'L-new' } });
  m.versioned.mockResolvedValue({ ok: true, data: { updatedAt: 't2' }, message: '저장했습니다.' });
});
afterEach(() => vi.clearAllMocks());

describe('saveStaff', () => {
  const input = {
    members: [
      { key: 'a', role: 'PASTOR', name: '이원효', duties: '수석목사', photo: [img], legacy: null },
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
        { role: 'PASTOR', name: '이원효', duties: ['수석목사'], photo: img.path, legacy: null },
      ],
    });
    expect(m.updateTag).toHaveBeenCalledWith('staff');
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
