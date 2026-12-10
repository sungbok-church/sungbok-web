import 'server-only';
import { timingSafeEqual } from 'node:crypto';

/**
 * 예약 작업(vercel.json 의 crons)을 부른 것이 Vercel 인지 — Vercel 이 환경변수 CRON_SECRET 을 `Authorization: Bearer …` 로
 * 붙여 부른다. 값이 없으면 아무도 통과하지 못한다. 길이가 같으면 고정 시간으로 비교한다.
 */
export const cronAuthorized = (header: string | null): boolean => {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || !header) return false;
  const a = Buffer.from(header.trim());
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
};
