// 한글 조사 고르기 — 앞 낱말의 마지막 글자에 받침이 있는가로. 순수 함수.

/** 목적격 조사 «을 · 를» — 받침이 있으면 «을». 한글이 아니면 «를» */
export const objectJosa = (word: string): '을' | '를' => {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0 ? '을' : '를';
};
