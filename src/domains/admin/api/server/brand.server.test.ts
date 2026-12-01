import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { loadAdminBrand } from './brand.server';

const file = {
  path: 'brand/L/a.webp',
  kind: 'IMAGE',
  width: 512,
  height: 512,
  bytes: 1,
  original_name: 'a.webp',
  alt: null,
  sort: 1,
  variants: null,
};
const client = (data: unknown) =>
  ({ from: () => ({ select: () => ({ maybeSingle: async () => ({ data }) }) }) }) as never;

describe('loadAdminBrand — 로고 · 파비콘 설정 한 줄(관리자 화면이 고치는 모양)', () => {
  it('묶음의 파일을 폼의 파일 칸으로, 없으면 빈 칸', async () => {
    const b = await loadAdminBrand(
      client({
        id: 'r',
        show_name: false,
        favicon_from: 'LOGO',
        created_at: 'c',
        created_by: null,
        updated_at: 'u',
        updated_by: 'p',
        logo: { files: [file] },
        favicon: null,
      })
    );
    expect(b).toMatchObject({
      id: 'r',
      showName: false,
      faviconFrom: 'LOGO',
      favicon: [],
      updatedAt: 'u',
      updatedBy: 'p',
    });
    expect(b?.logo).toEqual([
      expect.objectContaining({ path: 'brand/L/a.webp', originalName: 'a.webp' }),
    ]);
  });
  it('줄이 없으면 null', async () => {
    expect(await loadAdminBrand(client(null))).toBeNull();
  });
});
