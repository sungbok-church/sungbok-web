import { describe, expect, it } from 'vitest';

import { calendarDateLabel, fromCalendarDate, toCalendarDate } from './calendarDate';

describe('calendarDate — 날짜 칸의 «YYYY-MM-DD» 글자와 달력 부품의 Date 를 잇는다(ADR 0012 — date-fns 없이)', () => {
  it('글자를 그 날짜(그 기기의 자정)로 바꾼다 — 시간대가 끼어 하루 밀리지 않게', () => {
    const d = toCalendarDate('2026-11-29');
    expect(d?.getFullYear()).toBe(2026);
    expect(d?.getMonth()).toBe(10);
    expect(d?.getDate()).toBe(29);
    expect(d?.getHours()).toBe(0);
  });

  it('비었거나 없는 날짜면 undefined', () => {
    expect(toCalendarDate('')).toBeUndefined();
    expect(toCalendarDate('2026-13-01')).toBeUndefined();
    expect(toCalendarDate('2026-02-30')).toBeUndefined();
    expect(toCalendarDate('2026-1-5')).toBeUndefined();
  });

  it('달력에서 고른 날을 글자로 — 한 자리 달 · 날은 0 을 붙인다', () => {
    expect(fromCalendarDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(fromCalendarDate(new Date(2026, 10, 29, 23, 59))).toBe('2026-11-29');
  });

  it('주고받아도 같은 글자', () => {
    expect(fromCalendarDate(toCalendarDate('2024-02-29') as Date)).toBe('2024-02-29');
  });

  it('단추에 보일 글자 — «2026년 11월 29일 (일)», 비었으면 빈 글자', () => {
    expect(calendarDateLabel('2026-11-29')).toBe('2026년 11월 29일 (일)');
    expect(calendarDateLabel('')).toBe('');
  });
});
