// 연혁 한 해의 내용 칸(2026-12-17) — 관리자는 여러 줄 글 하나로 고친다: 한 줄에 «날짜 내용», 명단 같은 둘째 줄은 «-» 로 시작.
// 저장은 줄 목록(date · text · note). 화면 폼 · Server Action 이 같은 함수로 나눈다(aboutListsInput). 순수 함수.

export type HistoryEntryInput = { date: string; text: string; note: string };

/** 한 해의 줄 수 한도 — DB 크기 한도 안(aboutListsInput.test 가 잠근다) */
export const MAX_HISTORY_ENTRIES = 30;
const MAX_TEXT = 200;
const MAX_NOTE = 500;

/** «4.8» · «4.23~25» · «2.8~3.21» — 월 1 ~ 12, 일 1 ~ 31 */
const M = '(?:[1-9]|1[0-2])';
const D = '(?:[1-9]|[12][0-9]|3[01])';
const DATE = new RegExp(`^${M}\\.${D}(?:~(?:${M}\\.)?${D})?$`);

type Parsed = { ok: true; entries: HistoryEntryInput[] } | { ok: false; error: string };

/** 글 → 줄 목록. 틀린 줄이 있으면 몇 번째 줄인지 알리는 문구 */
export const parseHistoryText = (text: string): Parsed => {
  const entries: HistoryEntryInput[] = [];
  const lines = text.split('\n');
  for (const [i, raw] of lines.entries()) {
    const line = raw.trim();
    const no = i + 1;
    if (!line) continue;
    if (line.startsWith('-')) {
      const last = entries.at(-1);
      if (!last)
        return {
          ok: false,
          error: `${no}번째 줄: «-» 줄(둘째 줄)은 그 위에 내용 줄이 있어야 합니다.`,
        };
      const note = line.slice(1).trim();
      // 내용 없는 «-» 줄은 건너뛴다(미리보기와 같다 — 빈 줄이 공개 화면에 하나 더 보이지 않게)
      if (!note) continue;
      last.note = last.note ? `${last.note}\n${note}` : note;
      if (last.note.length > MAX_NOTE)
        return {
          ok: false,
          error: `${no}번째 줄(둘째 줄)은 ${MAX_NOTE}자까지입니다.`,
        };
      continue;
    }
    const [date, ...rest] = line.split(/\s+/);
    if (!DATE.test(date))
      return { ok: false, error: `${no}번째 줄은 날짜로 시작해 주세요(예: 4.8 창립 감사예배).` };
    const body = rest.join(' ');
    if (!body) return { ok: false, error: `${no}번째 줄에 날짜 뒤 내용을 넣어 주세요.` };
    if (body.length > MAX_TEXT)
      return { ok: false, error: `${no}번째 줄의 내용은 ${MAX_TEXT}자까지입니다.` };
    entries.push({ date, text: body, note: '' });
    if (entries.length > MAX_HISTORY_ENTRIES)
      return { ok: false, error: `한 해의 내용은 ${MAX_HISTORY_ENTRIES}줄까지입니다.` };
  }
  if (!entries.length) return { ok: false, error: '내용을 한 줄 이상 넣어 주세요.' };
  return { ok: true, entries };
};

/** 줄 목록 → 글(수정 화면의 처음 값). 나누면 같은 줄 목록이 된다 */
export const entriesToText = (entries: readonly HistoryEntryInput[]): string =>
  entries
    .flatMap(e => [`${e.date} ${e.text}`, ...(e.note ? e.note.split('\n').map(n => `- ${n}`) : [])])
    .join('\n');

/**
 * 미리보기용 — 맞는 줄만 줄 목록으로(치는 중인 줄 하나 때문에 그 해가 미리보기에서 통째로 사라지지 않게). 틀린 줄 밑의 «-» 줄은
 * 그 틀린 줄의 것이라 같이 뺀다. 저장은 parseHistoryText 가 막는다
 */
export const historyTextPreview = (text: string): HistoryEntryInput[] => {
  const entries: HistoryEntryInput[] = [];
  let last: HistoryEntryInput | null = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('-')) {
      const note = line.slice(1).trim();
      if (last && note) last.note = last.note ? `${last.note}\n${note}` : note;
      continue;
    }
    const r = parseHistoryText(line);
    last = r.ok ? r.entries[0] : null;
    if (last) entries.push(last);
  }
  return entries;
};
