import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { saveHomePage } from './homePageActions';

const LIST = '0190a0b0-0000-7000-8000-000000000001';
const ROW = '0190a0b0-0000-7000-8000-0000000000a1';

const m = vi.hoisted(() => ({
  allowed: true,
  row: null as { id: string; strip_list_id: string | null } | null,
  keep: vi.fn(),
  versioned: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock('next/cache', () => ({ updateTag: m.updateTag, revalidatePath: m.revalidatePath }));
vi.mock('../server/adminContext.server', () => ({
  actionPermission: vi.fn(async (menu: string, action: string) =>
    m.allowed && menu === 'home' && action === 'UPDATE' ? { user: { id: 'u' } } : null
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
  path: `home/${LIST}/0190a0b0-0000-7000-8000-00000000000${n}.webp`,
  kind: 'IMAGE',
  width: 1600,
  height: 1000,
  bytes: 1,
  originalName: `${n}.webp`,
  alt: null,
});
const input = {
  mottoEyebrow: '2026년 표어',
  mottoText: '새 사람을 입고\n묵은 땅을 기경하라',
  mottoAccent: '묵은 땅',
  mottoVerse: '',
  strip: [img(2)],
  youthVideo: 'https://youtu.be/HYruCseVKZo',
  youthEyebrow: '● 청년 예배',
  youthTitle: '청년 예배',
  youthChannelOn: false,
  youthChannelLabel: '',
  youthChannelHref: '',
  youthWhen: '매주 토요일 오후 7시 · 비전홀',
  updatedAt: 't1',
};

beforeEach(() => {
  m.allowed = true;
  m.row = { id: ROW, strip_list_id: 'L-strip' };
  m.keep.mockResolvedValue({ ok: true, data: { listId: 'L-new' } });
  m.versioned.mockResolvedValue({ ok: true, data: { updatedAt: 't2' }, message: '저장했습니다.' });
});
afterEach(() => vi.clearAllMocks());

describe('saveHomePage', () => {
  it('사진 띠는 지금 묶음과 같으면 그대로(keepFileList), 표어 · LP 를 고쳐 저장하고 공개 홈 태그를 지운다', async () => {
    const res = await saveHomePage(input);
    expect(m.keep).toHaveBeenCalledWith(
      expect.anything(),
      'home',
      [expect.objectContaining({ path: img(2).path })],
      'L-strip'
    );
    expect(m.versioned).toHaveBeenCalledWith(expect.anything(), 'home_page', ROW, 't1', {
      motto_eyebrow: '2026년 표어',
      motto_text: '새 사람을 입고\n묵은 땅을 기경하라',
      motto_accent: '묵은 땅',
      motto_verse: null,
      strip_list_id: 'L-new',
      youth_video_id: 'HYruCseVKZo',
      youth_eyebrow: '● 청년 예배',
      youth_title: '청년 예배',
      youth_channel_label: null,
      youth_channel_href: null,
      youth_when: '매주 토요일 오후 7시 · 비전홀',
    });
    expect(res).toMatchObject({ ok: true });
    expect(m.updateTag).toHaveBeenCalledWith('home-page');
  });

  it('사진 띠를 비우면 묶음 없이(레포의 사진)', async () => {
    await saveHomePage({ ...input, strip: [] });
    expect(m.keep).not.toHaveBeenCalled();
    expect(m.versioned.mock.calls[0][4]).toMatchObject({ strip_list_id: null });
  });

  it('«홈» 수정 권한이 없으면 막는다(읽지도 쓰지도 않는다)', async () => {
    m.allowed = false;
    expect(await saveHomePage(input)).toMatchObject({
      ok: false,
      error: { code: 'NO_PERMISSION' },
    });
    expect(m.versioned).not.toHaveBeenCalled();
  });

  it('저장에 실패하면 공개 홈 태그를 지우지 않는다', async () => {
    m.versioned.mockResolvedValue({ ok: false, error: { code: 'CONFLICT', message: '충돌' } });
    await saveHomePage(input);
    expect(m.updateTag).not.toHaveBeenCalled();
  });
});
