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
    { id: P, code: 'PASTOR', label: '목사', is_active: true },
    { id: E, code: 'EVANGELIST', label: '전도사', is_active: true },
    { id: C, code: 'COORDINATOR', label: '간사', is_active: true },
    { id: OLD, code: 'OLD', label: '옛 직분', is_active: false },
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
            { role: 'ELDER', name: '모르는 옛 직분' },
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

describe('loadAdminStaff — 옛 모양', () => {
  it('role(코드 값)만 있는 줄도 그 코드의 직분 줄로 읽는다(DB 를 먼저 옮긴 뒤 옛 코드가 저장한 줄)', async () => {
    const got = await loadAdminStaff(
      client(
        {
          id: 'r',
          ...META,
          members: [{ role: 'EVANGELIST', name: '최미정', duties: [] }],
          photos: null,
        },
        [
          { id: P, code: 'PASTOR', label: '목사', is_active: true },
          { id: E, code: 'EVANGELIST', label: '전도사', is_active: true },
        ]
      )
    );
    expect(got?.members.map(m => [m.name, m.roleId])).toEqual([['최미정', E]]);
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
