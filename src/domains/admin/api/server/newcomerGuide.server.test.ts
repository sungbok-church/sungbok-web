import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { loadAdminNewcomerGuide } from './newcomerGuide.server';

const file = {
  path: 'newcomer-guide/L/a.webp',
  kind: 'IMAGE',
  width: 2000,
  height: 1200,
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
  eyebrow: 'NEW FAMILY',
  heading: '처음 오신 분께',
  lead: '안내합니다.',
  steps: [{ title: '등록카드', desc: '씁니다.' }],
  weeks: [{ title: '교회 소개', desc: '' }],
  created_at: 'c',
  created_by: null,
  updated_at: 'u',
  updated_by: 'p',
  bg: { files: [file] },
};

describe('loadAdminNewcomerGuide — 새가족 안내 한 줄(관리자 화면이 고치는 모양)', () => {
  it('배경 사진 묶음의 파일을 폼의 파일 칸으로, 절차 · 과정은 줄 목록으로', async () => {
    const guide = await loadAdminNewcomerGuide(client(ROW));
    expect(guide).toMatchObject({
      id: 'r',
      heading: '처음 오신 분께',
      steps: [{ title: '등록카드', desc: '씁니다.' }],
      weeks: [{ title: '교회 소개', desc: '' }],
      updatedAt: 'u',
      updatedBy: 'p',
    });
    expect(guide?.bg).toEqual([
      expect.objectContaining({ path: 'newcomer-guide/L/a.webp', originalName: 'a.webp' }),
    ]);
  });

  it('배경 사진이 없으면 빈 칸, 줄이 없으면 null', async () => {
    expect((await loadAdminNewcomerGuide(client({ ...ROW, bg: null })))?.bg).toEqual([]);
    expect(await loadAdminNewcomerGuide(client(null))).toBeNull();
  });
});
