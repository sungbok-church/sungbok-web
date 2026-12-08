import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  MAX_COURSES,
  MAX_STAFF,
  staffSaveSchema,
  staffToDb,
  trainingSaveSchema,
} from './aboutListsInput';

const LIST = '0190a0b0-0000-7000-8000-000000000001';
/** 직분(공통코드 STAFF_ROLE) id */
const PASTOR = '0190a0b0-0000-7000-8000-0000000000c1';
const EVANGELIST = '0190a0b0-0000-7000-8000-0000000000c2';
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
  roleId: PASTOR,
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

  it('직분은 공통코드 id(uuid) — 옛 코드 값(«PASTOR»)이나 빈 값은 막는다', () => {
    const r = staffSaveSchema.safeParse({
      members: [member({ roleId: 'PASTOR' }), member({ roleId: '' })],
      updatedAt: 't',
    });
    expect(r.error?.issues.map(i => [i.path.join('.'), i.message])).toEqual([
      ['members.0.roleId', '직분을 골라 주세요.'],
      ['members.1.roleId', '직분을 골라 주세요.'],
    ]);
  });

  it('비운 명단도 된다(모두 뺐을 때)', () => {
    expect(staffSaveSchema.parse({ members: [], updatedAt: 't' }).members).toEqual([]);
  });
});

describe('staffToDb', () => {
  it('직분은 role_id 로 적고, 사진은 한 묶음에 모으고 사람마다 그 경로를 — 올린 사진이 있으면 레포 사진(legacy)은 버린다', () => {
    const v = staffSaveSchema.parse({
      members: [
        member({ photo: [img(2)] }),
        member({ key: 'b', name: '최미정', roleId: EVANGELIST }),
      ],
      updatedAt: 't',
    });
    expect(staffToDb(v.members)).toEqual({
      files: [expect.objectContaining({ path: img(2).path })],
      members: [
        {
          role_id: PASTOR,
          name: '이원효',
          duties: ['수석목사', '4교구'],
          photo: img(2).path,
          legacy: null,
        },
        {
          role_id: EVANGELIST,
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

// DB 는 크기만 본다(octet_length(칸::text) <= N) — 화면이 받는 가장 긴 입력이 그 안에 들어야 저장이 영어 제약 오류로 막히지 않는다
describe('DB 크기 한도(schema.sql)', () => {
  /** jsonb::text 와 같은 모양(«: » · «, » 띄어쓰기)의 바이트 수 */
  const jsonbTextBytes = (v: unknown): number => {
    const text = (x: unknown): string =>
      Array.isArray(x)
        ? `[${x.map(text).join(', ')}]`
        : x !== null && typeof x === 'object'
          ? `{${Object.entries(x)
              .map(([k, e]) => `${JSON.stringify(k)}: ${text(e)}`)
              .join(', ')}}`
          : JSON.stringify(x);
    return new TextEncoder().encode(text(v)).length;
  };
  const dbLimit = (table: string, column: string) => {
    const sql = readFileSync(join(process.cwd(), 'supabase/schemas/schema.sql'), 'utf8');
    const body = sql.slice(sql.indexOf(`create table public.${table} (`));
    const m = body.match(new RegExp(`octet_length\\(${column}::text\\) <= (\\d+)`));
    if (!m) throw new Error(`${table}.${column} 크기 한도를 찾지 못했습니다`);
    return Number(m[1]);
  };
  // 한글 한 글자 = 3바이트 — 글자 수 한도 안에서 가장 무거운 글자
  const fill = (n: number) => '가'.repeat(n);

  it('양육·훈련 — 코스 · 과정 · 설명을 한도까지 채워도', () => {
    const course = { name: fill(30), weeks: '52', description: fill(500) };
    const stage = { title: fill(20), courses: Array.from({ length: MAX_COURSES }, () => course) };
    const parsed = trainingSaveSchema.parse({
      stages: Array.from({ length: 6 }, () => stage),
      updatedAt: 't',
    });
    expect(jsonbTextBytes(parsed.stages)).toBeLessThanOrEqual(dbLimit('training_page', 'stages'));
  });

  it('섬기는 이들 — 명단을 한도까지 채워도', () => {
    const one = {
      roleId: PASTOR,
      name: fill(20),
      duties: Array.from({ length: 6 }, () => fill(30)).join('\n'),
      photo: [img(1)],
      legacy: null,
    };
    const parsed = staffSaveSchema.parse({
      members: Array.from({ length: MAX_STAFF }, () => one),
      updatedAt: 't',
    });
    expect(jsonbTextBytes(staffToDb(parsed.members).members)).toBeLessThanOrEqual(
      dbLimit('staff_page', 'members')
    );
  });
});
