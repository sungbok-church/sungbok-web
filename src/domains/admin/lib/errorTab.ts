// 탭으로 나눈 폼(다음세대 부서 · 설교 시트지 · 홈 히어로)에서 저장이 막혔을 때 열 탭 — 오류가 숨은 탭에만 있으면 화면에는
// 아무 오류도 보이지 않은 채 저장이 막힌다. 화면 검사 · 서버 결과 둘 다 같은 규칙. 순수.
import type { ActionResult } from './actionResult';

/** 칸 이름의 첫 마디 — 화면 «staff[0].name» · 서버 «pages.0.kind» */
const rootOf = (name: string) => name.split(/[.[]/)[0];

/**
 * 화면 검사에서 — 오류가 지금 탭에도, 늘 보이는 칸(tabOf 가 null — 이름 · 기간 등 탭 밖)에도 없으면 첫 오류의 탭. 아니면 null.
 * tabOf 는 칸의 첫 마디를 받는다.
 */
export const tabForErrors = <T>(
  names: readonly string[],
  current: T,
  tabOf: (root: string) => T | null
): T | null => {
  if (names.length === 0) return null;
  const visible = names.some(n => {
    const t = tabOf(rootOf(n));
    return t === null || t === current;
  });
  return visible ? null : tabOf(rootOf(names[0]));
};

/** 서버가 돌려준 칸 오류 — 첫 칸의 탭(칸 오류가 없거나 늘 보이는 칸이면 null) */
export const tabForServerError = <T>(
  result: Extract<ActionResult<unknown>, { ok: false }>,
  tabOf: (root: string) => T | null
): T | null => {
  const first = Object.keys(result.error.fields ?? {})[0];
  return first ? tabOf(rootOf(first)) : null;
};
