import { describe, expect, it } from 'vitest';

import { clipLength, noticeDate, noticeDay, noticeDayLabel, noticeLabel } from './noticeMeta';

const v = (title: string, publishedAt = '2026-11-28T21:20:06Z') => ({ title, publishedAt });

describe('noticeDay — 광고 영상의 주일 날짜', () => {
  it('제목 앞의 «20261129» 를 읽는다(업로드 꼬리표 «수정2» 는 상관없다)', () => {
    expect(noticeDay(v('20261129 주일 예배 광고'))).toEqual({ y: 2026, m: 11, d: 29 });
    expect(noticeDay(v('20261018 주일 예배 광고 수정2'))).toEqual({ y: 2026, m: 10, d: 18 });
  });

  it('«2026.11.29» · «2026-11-29» 처럼 끊어 써도 읽는다', () => {
    expect(noticeDay(v('2026.11.29 주일 광고'))).toEqual({ y: 2026, m: 11, d: 29 });
    expect(noticeDay(v('2026-11-29 광고'))).toEqual({ y: 2026, m: 11, d: 29 });
  });

  it('«2026년 11월 29일» · 연도 없는 «11월 29일» 도 읽는다(연도가 없으면 올린 해)', () => {
    expect(noticeDay(v('2026년 11월 29일 주일 광고'))).toEqual({ y: 2026, m: 11, d: 29 });
    expect(noticeDay(v('11월 29일 광고'))).toEqual({ y: 2026, m: 11, d: 29 });
  });

  it('제목에 날짜가 없으면 올린 날(서울 날짜)', () => {
    // 2026-11-28 21:20 UTC = 서울 11월 29일 06:20
    expect(noticeDay(v('주일 광고'))).toEqual({ y: 2026, m: 11, d: 29 });
  });

  it('있을 수 없는 날짜(13월 등)면 올린 날로', () => {
    expect(noticeDay(v('20261345 광고'))).toEqual({ y: 2026, m: 11, d: 29 });
  });
});

describe('noticeLabel · noticeDate', () => {
  it('«11월 29일 주일 광고» · «2026.11.29»', () => {
    expect(noticeLabel(v('20261129 주일 예배 광고 수정2'))).toBe('11월 29일 주일 광고');
    expect(noticeDate(v('20261108 주일 예배 광고'))).toBe('2026.11.08');
  });
});

describe('noticeDayLabel — 섹션 머리(«주일 광고») 아래 제목은 날짜만', () => {
  it('«11월 29일»', () => {
    expect(noticeDayLabel(v('20261129 주일 예배 광고 수정2'))).toBe('11월 29일');
  });
});

describe('clipLength — 영상 길이', () => {
  it('분:초, 한 시간이 넘으면 시:분:초', () => {
    expect(clipLength(113)).toBe('1:53');
    expect(clipLength(55)).toBe('0:55');
    expect(clipLength(3727)).toBe('1:02:07');
  });
});
