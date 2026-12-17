import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { loadAdminHistory, loadAdminStaff, loadAdminTraining } from './aboutLists.server';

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
/** 표마다 돌려줄 값 — codes 는 .eq().order().order() 뒤에 목록 */
const client = (data: unknown, codes: unknown[] = []) =>
  ({
    from: (table: string) => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        order: () => chain,
        maybeSingle: async () => ({ data }),
        then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: codes }).then(ok),
      };
      return table === 'codes'
        ? chain
        : { select: () => ({ maybeSingle: async () => ({ data }) }) };
    },
  }) as never;
const P = '0190a0b0-0000-7000-8000-0000000000c1';
const E = '0190a0b0-0000-7000-8000-0000000000c2';
const C = '0190a0b0-0000-7000-8000-0000000000c3';
const OLD = '0190a0b0-0000-7000-8000-0000000000c4';
const META = { created_at: 'c', created_by: null, updated_at: 'u', updated_by: 'p' };

describe('loadAdminStaff', () => {
  const codes = [
    { id: P, label: '목사', is_active: true },
    { id: E, label: '전도사', is_active: true },
    { id: C, label: '간사', is_active: true },
    { id: OLD, label: '옛 직분', is_active: false },
  ];

  it('명단을 폼의 줄로 — 담당은 줄바꿈 글자, 사진은 묶음 안의 그 파일, 줄마다 key(직분 id 가 들어간)', async () => {
    const got = await loadAdminStaff(
      client(
        {
          id: 'r',
          ...META,
          members: [
            {
              role_id: P,
              name: '이원효',
              duties: ['a', 'b'],
              photo: 'staff/L/a.webp',
              legacy: null,
            },
            { role_id: C, name: '심흥숙', duties: [], photo: null, legacy: 'shim-heungsook' },
            { role_id: '0190a0b0-0000-7000-8000-0000000000ff', name: '모르는 직분' },
            { role: 'PASTOR', name: '옛 모양' },
          ],
          photos: { files: [file] },
        },
        codes
      )
    );
    expect(got?.members).toEqual([
      {
        key: `${P}-0`,
        roleId: P,
        name: '이원효',
        duties: 'a\nb',
        photo: [expect.objectContaining({ path: 'staff/L/a.webp' })],
        legacy: null,
      },
      {
        key: `${C}-1`,
        roleId: C,
        name: '심흥숙',
        duties: '',
        photo: [],
        legacy: 'shim-heungsook',
      },
    ]);
    expect(got).toMatchObject({ id: 'r', updatedAt: 'u' });
    expect(await loadAdminStaff(client(null, codes))).toBeNull();
  });

  it('직분 탭 — 켜진 코드는 코드 순서대로, 꺼진 코드는 명단이 가리킬 때만(숨지 않게)', async () => {
    const page = (members: unknown[]) => ({ id: 'r', ...META, members, photos: null });
    expect(
      (await loadAdminStaff(client(page([]), codes)))?.roles.map(r => [r.label, r.active])
    ).toEqual([
      ['목사', true],
      ['전도사', true],
      ['간사', true],
    ]);
    expect(
      (
        await loadAdminStaff(client(page([{ role_id: OLD, name: '김옛', duties: [] }]), codes))
      )?.roles.map(r => r.id)
    ).toEqual([P, E, C, OLD]);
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

describe('loadAdminHistory', () => {
  const hfile = { ...file, path: 'history/L/a.webp' };

  it('쪽을 폼의 줄로 — 연도는 글자, 내용은 «날짜 내용» 여러 줄 글, 사진은 묶음 안의 그 파일, 줄마다 key', async () => {
    const got = await loadAdminHistory(
      client({
        id: 'r',
        ...META,
        pages: [
          {
            photo: 'history/L/a.webp',
            legacy: null,
            era: '1979 — 2000',
            alt: '설명',
            years: [
              {
                year: 1979,
                joined: false,
                entries: [{ date: '4.8', text: '창립', note: '창립자' }],
              },
              { year: 1980, joined: true, entries: [{ date: '4.12', text: '1주년' }] },
            ],
          },
          { photo: null, legacy: 'wall-2', alt: '', years: [] },
        ],
        photos: { files: [hfile] },
      })
    );
    expect(got?.updatedAt).toBe('u');
    expect(got?.pages).toEqual([
      {
        key: 'page-0',
        photo: [expect.objectContaining({ path: 'history/L/a.webp' })],
        legacy: null,
        era: '1979 — 2000',
        alt: '설명',
        years: [
          { key: 'year-0-0', year: '1979', joined: false, content: '4.8 창립\n- 창립자' },
          { key: 'year-0-1', year: '1980', joined: true, content: '4.12 1주년' },
        ],
      },
      { key: 'page-1', photo: [], legacy: 'wall-2', era: '', alt: '', years: [] },
    ]);
  });

  it('줄이 없으면 null', async () => {
    expect(await loadAdminHistory(client(null))).toBeNull();
  });
});
