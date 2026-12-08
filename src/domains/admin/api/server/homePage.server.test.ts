import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { loadAdminHomePage } from './homePage.server';

const file = {
  path: 'home/L/a.webp',
  kind: 'IMAGE',
  width: 1600,
  height: 1000,
  bytes: 1,
  original_name: 'a.webp',
  alt: null,
  sort: 1,
  variants: null,
};
const client = (data: unknown) =>
  ({ from: () => ({ select: () => ({ maybeSingle: async () => ({ data }) }) }) }) as never;
const ROW = {
  id: 'r',
  motto_eyebrow: '2026년 표어',
  motto_text: '새 사람을 입고\n묵은 땅을 기경하라',
  motto_accent: '묵은 땅',
  motto_verse: null,
  youth_video_id: 'HYruCseVKZo',
  youth_eyebrow: '● 청년 예배',
  youth_title: '청년 예배',
  youth_channel_label: null,
  youth_channel_href: null,
  youth_when: '매주 토요일',
  created_at: 'c',
  created_by: null,
  updated_at: 'u',
  updated_by: 'p',
  strip: { files: [file] },
};

describe('loadAdminHomePage — 홈 화면 한 줄(관리자 화면이 고치는 모양)', () => {
  it('사진 띠 묶음의 파일을 폼의 파일 칸으로, 칸 값은 그대로', async () => {
    const page = await loadAdminHomePage(client(ROW));
    expect(page).toMatchObject({
      id: 'r',
      mottoEyebrow: '2026년 표어',
      mottoAccent: '묵은 땅',
      mottoVerse: null,
      youthVideoId: 'HYruCseVKZo',
      youthChannelLabel: null,
      youthWhen: '매주 토요일',
      updatedAt: 'u',
    });
    expect(page?.strip).toEqual([
      expect.objectContaining({ path: 'home/L/a.webp', originalName: 'a.webp' }),
    ]);
  });

  it('사진 띠가 없으면 빈 칸, 줄이 없으면 null', async () => {
    expect((await loadAdminHomePage(client({ ...ROW, strip: null })))?.strip).toEqual([]);
    expect(await loadAdminHomePage(client(null))).toBeNull();
  });
});
