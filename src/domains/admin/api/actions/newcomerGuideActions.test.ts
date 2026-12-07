import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { saveNewcomerGuide } from './newcomerGuideActions';

const LIST = '0190a0b0-0000-7000-8000-000000000001';
const ROW = '0190a0b0-0000-7000-8000-0000000000a1';

const m = vi.hoisted(() => ({
  allowed: true,
  row: null as { id: string; bg_list_id: string | null } | null,
  keep: vi.fn(),
  versioned: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock('next/cache', () => ({ updateTag: m.updateTag, revalidatePath: m.revalidatePath }));
vi.mock('../server/adminContext.server', () => ({
  actionPermission: vi.fn(async (menu: string, action: string) =>
    m.allowed && menu === 'newcomer-guide' && action === 'UPDATE' ? { user: { id: 'u' } } : null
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
  path: `newcomer-guide/${LIST}/0190a0b0-0000-7000-8000-000000000002.webp`,
  kind: 'IMAGE',
  width: 2000,
  height: 1200,
  bytes: 1,
  originalName: 'bg.webp',
  alt: null,
};
const input = {
  bg: [img],
  eyebrow: 'NEW FAMILY',
  heading: '처음 오신 분께',
  lead: '안내합니다.',
  steps: [{ key: 'a', title: '등록카드', desc: '씁니다.' }],
  weeks: [{ key: 'b', title: '교회 소개', desc: '' }],
  updatedAt: 't1',
};

beforeEach(() => {
  m.allowed = true;
  m.row = { id: ROW, bg_list_id: 'L-bg' };
  m.keep.mockResolvedValue({ ok: true, data: { listId: 'L-new' } });
  m.versioned.mockResolvedValue({ ok: true, data: { updatedAt: 't2' }, message: '저장했습니다.' });
});
afterEach(() => vi.clearAllMocks());

describe('saveNewcomerGuide', () => {
  it('배경 사진은 지금 묶음과 같으면 그대로(keepFileList), 글 · 절차 · 과정을 저장하고 공개 홈 태그를 지운다', async () => {
    const res = await saveNewcomerGuide(input);
    expect(m.keep).toHaveBeenCalledWith(
      expect.anything(),
      'newcomer-guide',
      [expect.objectContaining({ path: img.path })],
      'L-bg'
    );
    expect(m.versioned).toHaveBeenCalledWith(expect.anything(), 'newcomer_guide', ROW, 't1', {
      bg_list_id: 'L-new',
      eyebrow: 'NEW FAMILY',
      heading: '처음 오신 분께',
      lead: '안내합니다.',
      steps: [{ title: '등록카드', desc: '씁니다.' }],
      weeks: [{ title: '교회 소개', desc: '' }],
    });
    expect(res).toMatchObject({ ok: true });
    expect(m.updateTag).toHaveBeenCalledWith('newcomer-guide');
  });

  it('배경 사진을 비우면 묶음 없이(레포의 사진)', async () => {
    await saveNewcomerGuide({ ...input, bg: [] });
    expect(m.keep).not.toHaveBeenCalled();
    expect(m.versioned.mock.calls[0][4]).toMatchObject({ bg_list_id: null });
  });

  it('«새가족 › 안내» 수정 권한이 없으면 막는다(읽지도 쓰지도 않는다)', async () => {
    m.allowed = false;
    expect(await saveNewcomerGuide(input)).toMatchObject({
      ok: false,
      error: { code: 'NO_PERMISSION' },
    });
    expect(m.versioned).not.toHaveBeenCalled();
  });

  it('줄이 없으면 NOT_FOUND, 저장에 실패하면 공개 홈 태그를 지우지 않는다', async () => {
    m.row = null;
    expect(await saveNewcomerGuide(input)).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
    m.row = { id: ROW, bg_list_id: null };
    m.versioned.mockResolvedValue({ ok: false, error: { code: 'CONFLICT', message: '충돌' } });
    await saveNewcomerGuide(input);
    expect(m.updateTag).not.toHaveBeenCalled();
  });
});
