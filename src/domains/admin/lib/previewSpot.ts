// 수정 화면의 칸 → 미리보기의 자리(2026-12-13 사용자 — 시안 A «테두리 + 이름표»). 포커스가 들어간 곳에서 칸의 id 를 찾아 화면이 준
// 짝(resolve)으로 바꾼다. 안쪽 단추(파일 칸의 [파일 고르기] 등)는 id 가 없어 그 칸(Field)의 라벨이 가리키는 id, 그 위로 id 를 가진 상자 순.
import type { PreviewSpot } from './preview';

/** 칸의 id 후보 — 가까운 것부터(포커스된 것 · 그 칸의 라벨이 가리키는 id · id 를 가진 바깥 상자), 패널 안에서만(떠 있는 창은 빈 목록) */
export const focusFieldIds = (target: Element, root: Element): string[] => {
  if (!root.contains(target)) return [];
  const ids: string[] = [];
  if (target.id) ids.push(target.id);
  const label = target.closest('[data-slot="field"]')?.querySelector('label[for]');
  const fieldFor = label?.getAttribute('for');
  if (fieldFor && root.contains(label!)) ids.push(fieldFor);
  for (let el = target.parentElement; el && el !== root; el = el.parentElement)
    if (el.id) ids.push(el.id);
  return ids;
};

/** 후보 id 중 짝이 있는 첫 자리. 없으면 null(탭의 자리로 돌아간다) — 칸이 그대로여도 줄 순서는 바뀌니 그릴 때마다 다시 부른다 */
export const firstSpot = (
  ids: readonly string[],
  resolve: (fieldId: string) => PreviewSpot | null
): PreviewSpot | null => {
  for (const id of ids) {
    const spot = resolve(id);
    if (spot) return spot;
  }
  return null;
};

/** 칸 id → 자리 표(화면마다 정해 둔 짝) — 표에 있는 id 만 */
export const spotTable =
  (table: Readonly<Record<string, PreviewSpot>>) =>
  (fieldId: string): PreviewSpot | null =>
    Object.hasOwn(table, fieldId) ? table[fieldId] : null;

/** 양육·훈련 폼의 주(글자) → 공개 변환에 넘기는 값 — 비었으면 NaN(그 과정은 빠진다). 미리보기 화면과 폼이 같이 쓴다 */
export const trainingWeeks = (weeks: string) => (weeks.trim() ? Number(weeks) : NaN);

/** 공개 화면이 그리는 과정인지(trainingStages 와 같은 조건) — 폼이 자리 번호를 셀 때 빠진 과정을 건너 센다 */
export const trainingCourseShown = (c: { name: string; weeks: string }) =>
  !!c.name && Number.isInteger(trainingWeeks(c.weeks));

/** 공개 화면이 그리는 사람인지(staffMembers 와 같은 조건 — 직분은 탭이라 늘 맞다) */
export const staffMemberShown = (m: { name: string }) => !!m.name;
