import { describe, expect, it } from 'vitest';

import {
  MAX_WORSHIP_ROWS,
  toWorshipRpc,
  worshipRowErrors,
  worshipRowSchema,
  worshipSaveSchema,
} from './worshipInput';

const ID = '0190a0b0-0000-7000-8000-000000000001';
const row = {
  id: ID,
  day: 'SUNDAY',
  name: ' 주일 1부 ',
  startsAt: '07:00',
  place: '예루살렘성전 3F',
  note: '',
};

describe('worshipRowSchema — 예배 한 줄', () => {
  it('앞뒤 빈칸을 지운다 · 안내는 비어도 된다', () => {
    expect(worshipRowSchema.parse(row)).toMatchObject({ name: '주일 1부', note: '' });
  });
  it('요일은 넷 중 하나', () => {
    expect(worshipRowSchema.safeParse({ ...row, day: 'MONDAY' }).success).toBe(false);
  });
  it.each([
    ['', '시각을 넣어 주세요.'],
    ['7:00', '시각을 넣어 주세요.'],
    ['24:00', '시각을 넣어 주세요.'],
    ['12:60', '시각을 넣어 주세요.'],
  ])('시각은 «HH:MM»(24시) — %s', (startsAt, message) => {
    const r = worshipRowSchema.safeParse({ ...row, startsAt });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe(message);
  });
  it('이름 · 장소는 꼭, DB 와 같은 길이 제한', () => {
    const msg = (v: object) =>
      worshipRowSchema.safeParse({ ...row, ...v }).error?.issues[0].message;
    expect(msg({ name: ' ' })).toBe('예배 이름을 넣어 주세요.');
    expect(msg({ name: '가'.repeat(31) })).toBe('예배 이름은 30자까지입니다.');
    expect(msg({ place: '' })).toBe('장소를 넣어 주세요.');
    expect(msg({ place: '가'.repeat(51) })).toBe('장소는 50자까지입니다.');
    expect(msg({ note: '가'.repeat(31) })).toBe('비고는 30자까지입니다.');
  });
});

describe('worshipSaveSchema — 무리 하나 저장', () => {
  const valid = { department: null, seen: [{ id: ID, updatedAt: 't1' }], rows: [row] };
  it('장년(부서 없음) · 부서 무리', () => {
    expect(worshipSaveSchema.parse(valid).department).toBeNull();
    expect(worshipSaveSchema.parse({ ...valid, department: 'young-adult' }).department).toBe(
      'young-adult'
    );
    expect(worshipSaveSchema.safeParse({ ...valid, department: 'nope' }).success).toBe(false);
  });
  it('빈 무리도 저장한다(모두 지우기)', () => {
    expect(worshipSaveSchema.safeParse({ ...valid, rows: [] }).success).toBe(true);
  });
  it(`줄은 ${MAX_WORSHIP_ROWS}개까지 · 같은 줄이 두 번 오면 막는다`, () => {
    const many = Array.from({ length: MAX_WORSHIP_ROWS + 1 }, () => ({ ...row, id: null }));
    expect(worshipSaveSchema.safeParse({ ...valid, rows: many }).success).toBe(false);
    expect(worshipSaveSchema.safeParse({ ...valid, rows: [row, row] }).success).toBe(false);
  });
});

describe('toWorshipRpc — DB 함수에 넘길 모양', () => {
  it('줄 · 연 때의 목록을 DB 칸 이름으로', () => {
    const d = worshipSaveSchema.parse({
      department: 'young-adult',
      seen: [{ id: ID, updatedAt: 't1' }],
      rows: [row, { ...row, id: null, note: '월~금' }],
    });
    expect(toWorshipRpc(d.rows, d.seen)).toEqual({
      rows: [
        {
          id: ID,
          day: 'SUNDAY',
          name: '주일 1부',
          starts_at: '07:00',
          place: '예루살렘성전 3F',
          note: '',
        },
        {
          id: null,
          day: 'SUNDAY',
          name: '주일 1부',
          starts_at: '07:00',
          place: '예루살렘성전 3F',
          note: '월~금',
        },
      ],
      seen: [{ id: ID, updated_at: 't1' }],
    });
  });
});

describe('worshipRowErrors — 줄 하나의 칸별 오류(화면이 칸 아래에 단다)', () => {
  it('틀린 칸마다 첫 문장, 맞으면 빈 묶음', () => {
    expect(worshipRowErrors(row)).toEqual({});
    expect(worshipRowErrors({ ...row, name: '', startsAt: '', place: '' })).toEqual({
      name: '예배 이름을 넣어 주세요.',
      startsAt: '시각을 넣어 주세요.',
      place: '장소를 넣어 주세요.',
    });
  });
});
