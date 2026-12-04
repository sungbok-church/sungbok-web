// 이미 올라간 주보 · 교회앨범 그림을 예전 홈페이지(sungbok.or.kr) 원본으로 다시 받는 일회 작업(scripts/reimport-originals.mjs)의
// 판단 — 순수 함수. 옮길 때(a86e8d2) 모두 1200 · 700px 로 줄였는데 원본은 최대 3144px 이다(.md/specs/2026-12-03-image-quality-plan.md B).

/** 글 제목 «M월 D일 주보» → 운영의 호(YYYY-MM-DD). 주일이라 해가 달라도 같은 월 · 일이 없다 — 둘 이상이면 고르지 않는다 */
export const dateForTitle = (title, dates) => {
  const m = /^\s*(\d{1,2})월\s*(\d{1,2})일\s*주보/.exec(title);
  if (!m) return null;
  const md = `-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  const hits = dates.filter(d => d.endsWith(md));
  return hits.length === 1 ? hits[0] : null;
};

/** 게시판이 보여 주는 줄인 그림(thumb-<이름>_<가로>x<세로>.<확장자>) → 원본 주소 */
export const originalUrl = src => src.replace(/\/thumb-([^/]+)_\d+x\d+(\.\w+)$/, '/$1$2');

/** 원본이 지금보다 15% 넘게 클 때만 바꾼다(긴 변 기준) — 거의 같으면 다시 만들어 화질만 한 번 더 잃는다 */
export const worthReplacing = (current, original) =>
  Math.max(original.width, original.height) > Math.max(current.width, current.height) * 1.15;

/** 긴 변이 maxEdge 를 넘으면 비율대로 줄인 크기(반올림) */
export const fitLongEdge = (width, height, maxEdge) => {
  const long = Math.max(width, height);
  if (long <= maxEdge) return { width, height };
  const r = maxEdge / long;
  return { width: Math.round(width * r), height: Math.round(height * r) };
};

const SITE = 'http://sungbok.or.kr';

/**
 * 글 본문(id="bo_v_con" 부터)의 그림 원본 주소 — 본문 순서대로, 겹치면 한 번. 그림을 감싼 «크게 보기» 링크
 * (view_image.php?fn=<원본 경로>)가 정본이다 — 줄인 그림과 확장자가 다를 수 있다(.jpg ↔ .jpeg). 링크가 없으면 줄인 그림 주소에서
 */
export const originalImages = html => {
  const content = html.slice(Math.max(0, html.indexOf('id="bo_v_con"')));
  const out = [];
  const re =
    /<a[^>]+href="[^"]*view_image\.php\?fn=([^"&]+)[^"]*"[^>]*>\s*<img[^>]+src="[^"]+"|<img[^>]+src="(http:\/\/(?:www\.)?sungbok\.or\.kr\/data\/(?:editor|file)\/[^"]+)"/g;
  for (const m of content.matchAll(re)) {
    // fn 은 사이트 안 경로(/data/…)이거나, 예전 글은 주소 전체다(www · 예전 제작사 sbch.barunagency.com — 지금은 응답이 없다).
    // 파일은 모두 이 사이트의 같은 /data/ 경로에 있어 경로만 쓴다
    const fn = m[1] ? decodeURIComponent(m[1]).replace(/^https?:\/\/[^/]+/, '') : null;
    const url = fn ? `${SITE}${fn}` : originalUrl(m[2]).replace(/^https?:\/\/[^/]+/, SITE);
    if (!out.includes(url)) out.push(url);
  }
  return out;
};

/** 같은 그림인지 — 가로세로 비율이 2% 안(관리자에서 순서를 바꿨으면 다른 사진이 그 줄에 들어가지 않게) */
export const sameShape = (a, b) => Math.abs(a.width / a.height / (b.width / b.height) - 1) <= 0.02;

/**
 * 예전 글 → 운영 글(key). 두 글이 같은 운영 글로 이어지면(다른 해의 같은 날 주보 · 다시 올린 글) 어느 쪽인지 모르므로
 * 둘 다 빼고 겹침으로 알린다. 이어지지 않는 글은 unmatched
 */
export const pairPosts = (posts, keyOf) => {
  const label = p => `#${p.id} «${p.title}»`;
  const byKey = new Map();
  const unmatched = [];
  for (const post of posts) {
    const key = keyOf(post);
    if (!key) unmatched.push(label(post));
    else byKey.set(key, [...(byKey.get(key) ?? []), post]);
  }
  const pairs = [];
  const overlaps = [];
  for (const [key, list] of byKey) {
    if (list.length === 1) pairs.push({ key, post: list[0] });
    else overlaps.push(`${key} ← ${list.map(label).join(' · ')}`);
  }
  return { pairs, overlaps, unmatched };
};
