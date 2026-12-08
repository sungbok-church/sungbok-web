import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { loadAdminStaff, loadAdminTraining } from './aboutLists.server';

const file = {
  path: 'staff/L/a.webp',
  kind: 'IMAGE',
  width: 800,
  height: 1000,
  bytes: 1,
  original_name: 'a.webp',
  alt: null,
  sort: 1,
  variants: null,
};
const client = (data: unknown) =>
  ({ from: () => ({ select: () => ({ maybeSingle: async () => ({ data }) }) }) }) as never;
const META = { created_at: 'c', created_by: null, updated_at: 'u', updated_by: 'p' };

describe('loadAdminStaff', () => {
  it('명단을 폼의 줄로 — 담당은 줄바꿈 글자, 사진은 묶음 안의 그 파일, 줄마다 key', async () => {
    const got = await loadAdminStaff(
      client({
        id: 'r',
        ...META,
        members: [
          {
            role: 'PASTOR',
            name: '이원효',
            duties: ['a', 'b'],
            photo: 'staff/L/a.webp',
            legacy: null,
          },
          {
            role: 'COORDINATOR',
            name: '심흥숙',
            duties: [],
            photo: null,
            legacy: 'shim-heungsook',
          },
          { role: 'X', name: '모르는 직함' },
        ],
        photos: { files: [file] },
      })
    );
    expect(got?.members).toEqual([
      {
        key: 'PASTOR-0',
        role: 'PASTOR',
        name: '이원효',
        duties: 'a\nb',
        photo: [expect.objectContaining({ path: 'staff/L/a.webp' })],
        legacy: null,
      },
      {
        key: 'COORDINATOR-1',
        role: 'COORDINATOR',
        name: '심흥숙',
        duties: '',
        photo: [],
        legacy: 'shim-heungsook',
      },
    ]);
    expect(got).toMatchObject({ id: 'r', updatedAt: 'u' });
    expect(await loadAdminStaff(client(null))).toBeNull();
  });
});

describe('loadAdminTraining', () => {
  it('코스 › 과정을 폼의 줄로(주는 글자), 줄마다 key', async () => {
    const got = await loadAdminTraining(
      client({
        id: 't',
        ...META,
        stages: [
          { title: '기초코스', courses: [{ name: '새가족 훈련', weeks: 5, description: '설명' }] },
        ],
      })
    );
    expect(got?.stages).toEqual([
      {
        key: 'stage-0',
        title: '기초코스',
        courses: [{ key: 'course-0-0', name: '새가족 훈련', weeks: '5', description: '설명' }],
      },
    ]);
    expect(await loadAdminTraining(client(null))).toBeNull();
  });
});
