import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { saveBrand } from './brandActions';

const LIST = '0190a0b0-0000-7000-8000-000000000001';
const ROW = '0190a0b0-0000-7000-8000-0000000000a1';

const m = vi.hoisted(() => ({
  allowed: true,
  row: null as { id: string; logo_list_id: string | null; favicon_list_id: string | null } | null,
  keep: vi.fn(),
  versioned: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock('next/cache', () => ({ updateTag: m.updateTag, revalidatePath: m.revalidatePath }));
vi.mock('../server/adminContext.server', () => ({
  actionPermission: vi.fn(async (menu: string, action: string) =>
    m.allowed && menu === 'brand' && action === 'UPDATE' ? { user: { id: 'u' } } : null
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

const img = (n: number) => ({
  path: `brand/${LIST}/0190a0b0-0000-7000-8000-00000000000${n}.webp`,
  kind: 'IMAGE',
  width: 512,
  height: 512,
  bytes: 1,
  originalName: `${n}.webp`,
  alt: null,
});

beforeEach(() => {
  m.allowed = true;
  m.row = { id: ROW, logo_list_id: 'L-logo', favicon_list_id: null };
  let n = 0;
  m.keep.mockImplementation(async () => ({ ok: true, data: { listId: `new-${++n}` } }));
  m.versioned.mockResolvedValue({ ok: true, data: { updatedAt: 't2' }, message: '저장했습니다.' });
});
afterEach(() => vi.clearAllMocks());

describe('saveBrand', () => {
  it('로고 · 파비콘은 지금 묶음과 같으면 그대로(keepFileList), 고쳐서 저장하고 공개 태그 · 관리자 화면을 새로', async () => {
    const res = await saveBrand({
      logo: [img(2)],
      showName: false,
      faviconFrom: 'OWN',
      favicon: [img(3)],
      updatedAt: 't1',
    });
    expect(m.keep).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      'brand',
      [expect.objectContaining({ path: img(2).path })],
      'L-logo'
    );
    expect(m.keep).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      'brand',
      [expect.objectContaining({ path: img(3).path })],
      null
    );
    expect(m.versioned).toHaveBeenCalledWith(expect.anything(), 'site_brand', ROW, 't1', {
      logo_list_id: 'new-1',
      show_name: false,
      favicon_from: 'OWN',
      favicon_list_id: 'new-2',
    });
    expect(res).toMatchObject({ ok: true });
    expect(m.updateTag).toHaveBeenCalledWith('brand');
    expect(m.revalidatePath).toHaveBeenCalledWith('/admin', 'layout');
  });

  it('비운 칸은 묶음을 만들지 않고 비운다(지금 모습) — «로고와 같게» 면 파비콘도', async () => {
    await saveBrand({
      logo: [],
      showName: true,
      faviconFrom: 'LOGO',
      favicon: [img(3)],
      updatedAt: 't1',
    });
    expect(m.keep).not.toHaveBeenCalled();
    expect(m.versioned).toHaveBeenCalledWith(expect.anything(), 'site_brand', ROW, 't1', {
      logo_list_id: null,
      show_name: true,
      favicon_from: 'LOGO',
      favicon_list_id: null,
    });
  });

  it('수정 권한이 없으면 거절 · 설정 줄이 없으면 없음', async () => {
    m.allowed = false;
    expect(
      await saveBrand({
        logo: [],
        showName: true,
        faviconFrom: 'OWN',
        favicon: [],
        updatedAt: 't1',
      })
    ).toMatchObject({
      error: { code: 'NO_PERMISSION' },
    });
    m.allowed = true;
    m.row = null;
    expect(
      await saveBrand({
        logo: [],
        showName: true,
        faviconFrom: 'OWN',
        favicon: [],
        updatedAt: 't1',
      })
    ).toMatchObject({
      error: { code: 'NOT_FOUND' },
    });
    expect(m.versioned).not.toHaveBeenCalled();
  });
});
