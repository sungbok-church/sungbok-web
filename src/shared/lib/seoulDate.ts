// 서울 달력 날짜(«YYYY-MM-DD») — 공개 사이트 · 관리자가 함께 쓴다. DB 시각은 UTC(timestamptz)라 날짜는 서울로 바꿔 본다
// (ADR 0012 — 시간대는 명시). 한국은 서머타임이 없다. 화면(휴대폰 Safari 포함)에서도 도므로 Temporal 을 쓰지 않는다
// (Safari 정식판에 아직 없다). 시각까지 보이는 관리자 표시는 admin/lib/adminTime.

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;

const SEOUL_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** 달력 날짜(YYYY-MM-DD) → 그날 UTC 0시. 없는 날짜(2월 30일 등)나 다른 모양이면 null */
const toUtc = (date: string): Date | null => {
  const m = DATE.exec(date);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === date ? d : null;
};

/** 지금(밀리초 또는 Date) 서울의 날짜 YYYY-MM-DD */
export const seoulToday = (now: number | Date): string => SEOUL_DATE.format(now);

/**
 * DB 시각(ISO) → 서울 달력 날짜 YYYY-MM-DD. 서버(UTC)에서 그대로 자르면 토요일 밤(UTC)에 올린 주일 새벽(서울) 영상이
 * 하루 어긋난다. 비었거나 읽지 못하는 값은 undefined.
 */
export const seoulDate = (iso: string | null | undefined): string | undefined => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(t) ? undefined : SEOUL_DATE.format(t);
};

/** YYYY-MM-DD → YYYY.MM.DD(화면 표기) */
export const dotDate = (date: string): string => date.replaceAll('-', '.');

/** 그 주의 주일 — 일요일이면 그날, 아니면 다음 일요일. 새 주보의 날짜 기본값(칸에서 다른 날짜로 바꿀 수 있다 — 성탄절 등 평일 주보) */
export const upcomingSunday = (today: string): string => {
  const d = toUtc(today);
  if (!d) return today;
  return new Date(d.getTime() + ((7 - d.getUTCDay()) % 7) * DAY_MS).toISOString().slice(0, 10);
};

/** 있는 달력 날짜(YYYY-MM-DD)인가 — 2월 30일 같은 날은 아니다 */
export const isCalendarDate = (date: string): boolean => toUtc(date) !== null;

/** 며칠 뒤(앞)의 날짜. 날짜가 아니면 그대로 */
export const addDays = (date: string, days: number): string => {
  const d = toUtc(date);
  return d ? new Date(d.getTime() + days * DAY_MS).toISOString().slice(0, 10) : date;
};
