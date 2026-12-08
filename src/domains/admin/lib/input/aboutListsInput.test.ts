import { describe, expect, it } from 'vitest';

import { staffSaveSchema, staffToDb, trainingSaveSchema } from './aboutListsInput';

const LIST = '0190a0b0-0000-7000-8000-000000000001';
const img = (n: number) => ({
  path: `staff/${LIST}/0190a0b0-0000-7000-8000-00000000000${n}.webp`,
  kind: 'IMAGE',
  width: 800,
  height: 1000,
  bytes: 1,
  originalName: `${n}.webp`,
  alt: null,
});
const member = (over = {}) => ({
  key: 'a',
  role: 'PASTOR',
  name: ' 이원효 ',
  duties: '수석목사\n\n 4교구 ',
  photo: [],
  legacy: 'lee-wonhyo',
  ...over,
});

describe('staffSaveSchema', () => {
  it('이름 앞뒤 빈칸을 지우고, 담당은 줄마다(빈 줄 없이)', () => {
    expect(staffSaveSchema.parse({ members: [member()], updatedAt: 't' }).members[0]).toMatchObject(
      {
        name: '이원효',
        duties: ['수석목사', '4교구'],
      }
    );
  });

  it('이름은 꼭, 담당은 여섯 줄 · 한 줄 30자까지(그 사람의 «담당» 칸에)', () => {
    const r = staffSaveSchema.safeParse({
      members: [member({ name: '' }), member({ duties: 'a\nb\nc\nd\ne\nf\ng' })],
      updatedAt: 't',
    });
    expect(r.error?.issues.map(i => [i.path.join('.'), i.message])).toEqual([
      ['members.0.name', '이름을 넣어 주세요.'],
      ['members.1.duties', '담당은 여섯 줄까지입니다.'],
    ]);
  });

  it('비운 명단도 된다(모두 뺐을 때)', () => {
    expect(staffSaveSchema.parse({ members: [], updatedAt: 't' }).members).toEqual([]);
  });
});

describe('staffToDb', () => {
  it('사진은 한 묶음에 모으고 사람마다 그 경로를 — 올린 사진이 있으면 레포 사진(legacy)은 버린다', () => {
    const v = staffSaveSchema.parse({
      members: [
        member({ photo: [img(2)] }),
        member({ key: 'b', name: '최미정', role: 'EVANGELIST' }),
      ],
      updatedAt: 't',
    });
    expect(staffToDb(v.members)).toEqual({
      files: [expect.objectContaining({ path: img(2).path })],
      members: [
        {
          role: 'PASTOR',
          name: '이원효',
          duties: ['수석목사', '4교구'],
          photo: img(2).path,
          legacy: null,
        },
        {
          role: 'EVANGELIST',
          name: '최미정',
          duties: ['수석목사', '4교구'],
          photo: null,
          legacy: 'lee-wonhyo',
        },
      ],
    });
  });
});

describe('trainingSaveSchema', () => {
  const stage = (over = {}) => ({
    key: 's',
    title: '기초코스',
    courses: [{ key: 'c', name: '새가족 훈련', weeks: '5', description: '설명' }],
    ...over,
  });

  it('주는 숫자로, 화면의 줄 key 는 버린다', () => {
    expect(trainingSaveSchema.parse({ stages: [stage()], updatedAt: 't' }).stages).toEqual([
      { title: '기초코스', courses: [{ name: '새가족 훈련', weeks: 5, description: '설명' }] },
    ]);
  });

  it('코스 이름 · 과정 이름은 꼭, 주는 1 ~ 52, 코스마다 과정 하나 이상', () => {
    const r = trainingSaveSchema.safeParse({
      stages: [
        stage({ title: '' }),
        stage({ courses: [{ key: 'c', name: '', weeks: '0', description: '' }] }),
        stage({ courses: [] }),
      ],
      updatedAt: 't',
    });
    expect(r.error?.issues.map(i => [i.path.join('.'), i.message])).toEqual([
      ['stages.0.title', '코스 이름을 넣어 주세요.'],
      ['stages.1.courses.0.name', '과정 이름을 넣어 주세요.'],
      ['stages.1.courses.0.weeks', '주는 1 ~ 52 사이 숫자로 넣어 주세요.'],
      ['stages.2.courses', '과정을 하나 이상 넣어 주세요.'],
    ]);
  });
});
