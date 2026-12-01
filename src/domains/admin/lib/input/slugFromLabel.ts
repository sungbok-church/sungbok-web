// 분류 이름 → 공개 주소의 거르기 값(categories.slug — «?category=church-event»). 사람이 영문을 짓지 않게(2026-11-30 사용자)
// 저장할 때 이름을 로마자로 바꿔 한 번 정한다 — 이름을 바꿔도 주소는 그대로(퍼진 링크가 깨지지 않게, guard_categories).
// 국어의 로마자 표기의 기본 글자 대응 + 자주 나오는 두 규칙(받침 + ㅇ 은 이어 읽기 «죽음 → jugeum», ㄹㄹ 은 ll «설립 →
// seollip»)만 쓴다. 완벽한 발음 표기가 목적이 아니라 «읽을 수 있고 겹치지 않는 주소» 가 목적이다. 순수 함수.

// 첫소리 19 · 가운뎃소리 21 · 받침 28(0 은 없음) — 유니코드 한글 음절의 순서
const INITIAL = 'g,kk,n,d,tt,r,m,b,pp,s,ss,,j,jj,ch,k,t,p,h'.split(',');
const MEDIAL = 'a,ae,ya,yae,eo,e,yeo,ye,o,wa,wae,oe,yo,u,wo,we,wi,yu,eu,ui,i'.split(',');
// 받침(끝소리) — 0 은 없음
const FINAL = ',k,k,k,n,n,n,t,l,k,m,l,l,l,p,l,m,p,p,t,t,ng,t,t,k,t,p,t'.split(',');
// 받침이 뒤 ㅇ 으로 넘어가 첫소리가 될 때(이어 읽기) — 홑받침만. 겹받침 · ㅇ · ㅎ 은 그대로 둔다
const LIAISON: Record<number, string> = {
  1: 'g',
  2: 'kk',
  4: 'n',
  7: 'd',
  8: 'r',
  16: 'm',
  17: 'b',
  19: 's',
  20: 'ss',
  22: 'j',
  23: 'ch',
  24: 'k',
  25: 't',
  26: 'p',
};

const BASE = 0xac00;
const LAST = 0xd7a3;
const MAX = 50;

type Syllable = { i: number; m: number; f: number };
const decompose = (ch: string): Syllable | null => {
  const code = ch.codePointAt(0) ?? 0;
  if (code < BASE || code > LAST) return null;
  const n = code - BASE;
  return { i: Math.floor(n / 588), m: Math.floor((n % 588) / 28), f: n % 28 };
};

const romanizeWord = (word: string): string => {
  const chars = [...word];
  let out = '';
  chars.forEach((ch, k) => {
    const s = decompose(ch);
    if (!s) {
      out += /[a-z0-9]/i.test(ch) ? ch.toLowerCase() : '-';
      return;
    }
    const prev = k > 0 ? decompose(chars[k - 1]) : null;
    const next = k + 1 < chars.length ? decompose(chars[k + 1]) : null;
    // 첫소리: 앞 받침이 이 ㅇ 으로 넘어왔으면 그 소리, 앞 받침 ㄹ 뒤의 ㄹ 은 l
    let initial = INITIAL[s.i];
    if (s.i === 11 && prev && LIAISON[prev.f]) initial = LIAISON[prev.f];
    else if (s.i === 5 && prev?.f === 8) initial = 'l';
    // 받침: 뒤 ㅇ 으로 넘어가면 여기서는 쓰지 않는다
    const final = next && next.i === 11 && LIAISON[s.f] ? '' : FINAL[s.f];
    out += initial + MEDIAL[s.m] + final;
  });
  return out;
};

/** 이름 → 주소 값(소문자 · 숫자 · -, 소문자나 숫자로 시작, 50자 이하). 만들 수 없으면 빈 글자 */
export const slugFromLabel = (label: string): string =>
  label
    .trim()
    .split(/\s+/)
    .map(romanizeWord)
    .join('-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, MAX)
    .replace(/-+$/, '');

/** 같은 묶음에 이미 있는 값이면 -2, -3 … 중 비어 있는 가장 작은 번호. 바탕이 비면 «c» */
export const uniqueSlug = (base: string, taken: readonly string[]): string => {
  const root = base || 'c';
  const used = new Set(taken);
  if (!used.has(root)) return root;
  for (let n = 2; ; n += 1) {
    const suffix = `-${n}`;
    const candidate = `${root.slice(0, MAX - suffix.length).replace(/-+$/, '')}${suffix}`;
    if (!used.has(candidate)) return candidate;
  }
};
