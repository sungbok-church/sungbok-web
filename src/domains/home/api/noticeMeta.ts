// 홈 «주일 광고» 구역의 광고 영상 이름 · 날짜 · 길이 — 유튜브 제목(«20261129 주일 예배 광고 수정2») 을 그대로 보이지 않고
// 주일 날짜로 다시 쓴다(2026-12-15 사용자 — 올릴 때 붙는 «수정2» 같은 꼬리표가 홈에 보였다). 순수 함수.
import type { HomeVideo } from './homeVideoFeed';

type NoticeSource = Pick<HomeVideo, 'title' | 'publishedAt'>;
type Day = { y: number; m: number; d: number };

const valid = ({ m, d }: Day) => m >= 1 && m <= 12 && d >= 1 && d <= 31;

/** 올린 날의 서울 날짜 */
const seoulDay = (iso: string): Day => {
  const k = new Date(new Date(iso).getTime() + 9 * 3600_000);
  return { y: k.getUTCFullYear(), m: k.getUTCMonth() + 1, d: k.getUTCDate() };
};

/** 광고의 주일 날짜 — 제목 앞 «20261129» · «2026.11.29» · «2026년 11월 29일» · «11월 29일», 없거나 틀리면 올린 날(서울) */
export const noticeDay = (v: NoticeSource): Day => {
  const uploaded = seoulDay(v.publishedAt);
  const compact = v.title.match(/^\s*(\d{4})[.\-/ ]?(\d{2})[.\-/ ]?(\d{2})(?!\d)/);
  if (compact) {
    const day = { y: Number(compact[1]), m: Number(compact[2]), d: Number(compact[3]) };
    if (valid(day)) return day;
  }
  const korean = v.title.match(/(?:(\d{4})년\s*)?(\d{1,2})월\s*(\d{1,2})일/);
  if (korean) {
    const day = {
      y: korean[1] ? Number(korean[1]) : uploaded.y,
      m: Number(korean[2]),
      d: Number(korean[3]),
    };
    if (valid(day)) return day;
  }
  return uploaded;
};

/** «11월 29일» — 섹션 머리(«주일 광고») 아래 제목 */
export const noticeDayLabel = (v: NoticeSource) => {
  const { m, d } = noticeDay(v);
  return `${m}월 ${d}일`;
};

/** «11월 29일 주일 광고» — 단추 · 영상 이름(화면 낭독기) */
export const noticeLabel = (v: NoticeSource) => `${noticeDayLabel(v)} 주일 광고`;

const pad = (n: number) => String(n).padStart(2, '0');

/** «2026.11.29» — 설교 날짜(formatKoDate)와 같은 꼴 */
export const noticeDate = (v: NoticeSource) => {
  const { y, m, d } = noticeDay(v);
  return `${y}.${pad(m)}.${pad(d)}`;
};

/** 영상 길이 «1:53» · 한 시간이 넘으면 «1:02:07» */
export const clipLength = (sec: number) => {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = pad(Math.floor(sec % 60));
  return h ? `${h}:${pad(m)}:${s}` : `${m}:${s}`;
};
