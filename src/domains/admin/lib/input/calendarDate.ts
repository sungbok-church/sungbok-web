// 날짜 칸(주보 주일 · 시트지 날짜 · 영상 날짜 · 목록 기간)의 «YYYY-MM-DD» 글자와 달력 부품(react-day-picker)의 Date 를
// 잇는다. 관리자는 날짜를 글자로 주고받고(DB 의 date 칸과 같은 모양), 달력에 넘길 때만 그 기기의 자정 Date 로 바꾼다 —
// 시간대가 끼면 하루가 밀린다. 표시는 Intl(ADR 0012 — date-fns · Temporal 없이, Safari 에서도 돈다).

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** «2026-11-29» → 그 기기의 2026-11-29 00:00. 비었거나 없는 날짜(2월 30일 등)면 undefined */
export const toCalendarDate = (iso: string): Date | undefined => {
  const m = ISO_DATE.exec(iso);
  if (!m) return undefined;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  // 넘치는 날짜(13월 · 2월 30일)는 Date 가 다음 달로 넘긴다 — 되읽어 같지 않으면 없는 날짜
  return date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d
    ? date
    : undefined;
};

/** 달력에서 고른 날 → «2026-11-29»(그 기기의 연 · 월 · 일 — 시각은 버린다) */
export const fromCalendarDate = (date: Date): string =>
  [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

const LABEL = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'short',
});

/** 날짜 단추에 보일 글자 — «2026년 11월 29일 (일)». 비었거나 없는 날짜면 빈 글자 */
export const calendarDateLabel = (iso: string): string => {
  const date = toCalendarDate(iso);
  if (!date) return '';
  const parts = LABEL.formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === type)?.value ?? '';
  return `${pick('year')}년 ${pick('month')} ${pick('day')}일 (${pick('weekday')})`;
};
