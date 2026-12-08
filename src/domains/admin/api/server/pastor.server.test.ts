import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { loadAdminPastor } from './pastor.server';

const file = {
  path: 'pastors/L/a.webp',
  kind: 'IMAGE',
  width: 800,
  height: 1000,
  bytes: 1,
  original_name: 'a.webp',
  alt: null,
  sort: 1,
  variants: null,
};
const calls: unknown[][] = [];
const client = (data: unknown) =>
  ({
    from: () => ({
      select: () => ({
        eq: (...args: unknown[]) => {
          calls.push(args);
          return { maybeSingle: async () => ({ data }) };
        },
      }),
    }),
  }) as never;
const ROW = {
  id: 'r',
  role: 'LEAD',
  name: '이요셉',
  salutation: '할렐루야!',
  headline: '환영합니다.',
  greeting: '인사',
  created_at: 'c',
  created_by: null,
  updated_at: 'u',
  updated_by: 'p',
  photo: { files: [file] },
  sign: null,
};

describe('loadAdminPastor — 직분 하나(관리자 화면이 고치는 모양)', () => {
  it('그 직분의 줄을 읽어 사진 · 서명 묶음을 폼의 파일 칸으로', async () => {
    const p = await loadAdminPastor(client(ROW), 'LEAD');
    expect(calls.at(-1)).toEqual(['role', 'LEAD']);
    expect(p).toMatchObject({
      id: 'r',
      role: 'LEAD',
      values: {
        name: '이요셉',
        salutation: '할렐루야!',
        headline: '환영합니다.',
        greeting: '인사',
      },
      updatedAt: 'u',
    });
    expect(p?.values.photo).toEqual([expect.objectContaining({ path: 'pastors/L/a.webp' })]);
    expect(p?.values.sign).toEqual([]);
  });

  it('줄이 없으면 null', async () => {
    expect(await loadAdminPastor(client(null), 'EMERITUS')).toBeNull();
  });
});
