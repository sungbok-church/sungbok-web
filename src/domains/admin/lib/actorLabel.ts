// 상세 아래 기록 줄(RecordMeta)의 사람 이름 — 등록 · 수정한 사람 id 를 이름 표(rowActorNameMap · actorNameMap)로. 순수.

/** id 가 없으면(예약 작업 · DB 가 한 일) «시스템», 이름 표에 없으면 undefined(이름 없이 시각만 보인다) */
export const actorLabel = (
  names: Readonly<Record<string, string>>,
  id: string | null
): string | undefined => (id ? names[id] : '시스템');
