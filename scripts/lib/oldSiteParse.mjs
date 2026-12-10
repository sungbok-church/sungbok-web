// 예전 홈페이지(sungbok.or.kr — 그누보드)를 운영 DB 와 맞추는 작업(scripts/sync-old-site.mjs)의 판단 — 순수 함수.
// 게시판 목록 · 글 화면 HTML 을 읽고, 무엇을 넣고 무엇을 휴지통으로 보낼지 정한다. 받기 · 쓰기는 스크립트가 한다.

/** 맞추는 게시판 — 글번호는 «게시판-글번호»(0401-147)로 운영에 남아 있다(news_videos.legacy_id · resources.slug · albums.slug) */
export const BOARDS = {
  '0401': { kind: 'news', feed: 'ANNOUNCEMENTS', label: '주일광고' },
  '0407': { kind: 'news', feed: 'GARDEN', label: '성복의 뜰' },
  '0404': { kind: 'resource', section: 'SUNDAY', label: '주일 설교 시트지' },
  '0409': { kind: 'resource', section: 'SERIES', label: '시리즈 설교 시트지' },
  '0406': { kind: 'resource', section: 'SEASONAL', label: '가정·명절·절기 설교 시트지' },
  '0402': { kind: 'bulletin', label: '주보' },
  '0408': { kind: 'album', label: '교회앨범' },
};

/** 예전 홈페이지에 있어도 일부러 넣지 않는 글(2026-11-16 옮길 때 정함) — 영상이 고쳐지면 관리자에서 등록한다 */
export const KEEP_OUT = {
  '0401-78': '붙은 영상이 11월 16일 광고와 같은 영상(그 주 영상이 아님)',
  '0407-41': '유튜브에서 볼 수 없는 영상',
};

const ENTITIES = { nbsp: ' ', lt: '<', gt: '>', quot: '"', amp: '&', '#39': "'", '#039': "'" };
const decode = s => s.replace(/&(nbsp|lt|gt|quot|amp|#0?39);/g, (_, k) => ENTITIES[k]);
const squash = s => s.replace(/[\s ]+/g, ' ').trim();
const pad = n => String(n).padStart(2, '0');
const validDate = (y, m, d) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
    ? `${y}-${pad(m)}-${pad(d)}`
    : null;
};
const dayDiff = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

/**
 * 목록 화면 → [{ id, title, year }] — 글번호마다 가장 긴 링크 글(그림 링크는 빈 글). 처음 나온 순서(최근 글부터).
 * year 는 같은 목록 칸(<li>) 안의 분류 링크(sca=2026 — 이 사이트는 해로 분류한다), 없으면 null — 칸이 바뀌면 지운다
 * (맨 위 분류 묶음 · 앞 글의 해를 물려받지 않게).
 */
export const listPosts = (html, board) => {
  const re = new RegExp(
    `<li\\b|<a[^>]+bo_table=${board}(?:&amp;|&)(?:wr_id=(\\d+)|sca=(\\d{4})\\b)[^>]*>([\\s\\S]*?)</a>`,
    'g'
  );
  const posts = new Map();
  let year = null;
  for (const m of html.matchAll(re)) {
    if (m[0] === '<li') {
      year = null;
      continue;
    }
    if (m[2]) {
      year = Number(m[2]);
      continue;
    }
    const id = Number(m[1]);
    const title = squash(
      decode(m[3].replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' '))
    ).replace(/^-->\s*/, '');
    const before = posts.get(id);
    if (!before || title.length > before.title.length) posts.set(id, { id, title, year });
  }
  return [...posts.values()];
};

/** 목록의 전체 건수(«전체 93건» · «Total 91건») — 없으면 null */
export const listTotal = html => {
  const m = /(?:전체|Total)\s*([\d,]+)\s*건/.exec(html);
  return m ? Number(m[1].replaceAll(',', '')) : null;
};

/** 글 화면의 제목 — <title> 의 마지막 « > 게시판 | 성복교회» 앞(제목 안의 «>» 는 남긴다) */
export const postTitle = html => {
  const raw = decode(/<title>([^<]*)/.exec(html)?.[1] ?? '');
  const cut = raw.lastIndexOf(' > ');
  return squash(cut >= 0 ? raw.slice(0, cut) : raw);
};

const YOUTUBE_ID =
  /(?:youtu\.be\/|youtube\.com\/(?:embed\/|watch\?v=|live\/|shorts\/))([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/;

/** 본문(id="bo_v_con") HTML — 끝 표시가 없는 게시판은 첨부 · 공유 · 이전글 칸에서 끊는다 */
const bodyHtml = html => {
  const start = html.indexOf('id="bo_v_con"');
  if (start < 0) return '';
  const s = html.slice(html.indexOf('>', start) + 1);
  const marks = [
    '본문 내용 끝',
    'id="bo_v_file"',
    'id="bo_v_share"',
    'class="bo_v_nb"',
    'id="bo_vc"',
  ]
    .map(k => s.indexOf(k))
    .filter(i => i >= 0);
  // 끝 표시를 품은 주석(<!-- } 본문 내용 끝 -->) · 태그(<section id="bo_v_file">)의 «<» 부터 버린다
  return marks.length ? s.slice(0, s.lastIndexOf('<', Math.min(...marks))) : s;
};

/** 글의 유튜브 영상 — 글 위 유튜브 칸(class="youtube_video")이 정본, 비어 있으면 본문의 첫 유튜브 링크 */
export const postVideoId = html => {
  const at = html.indexOf('class="youtube_video"');
  const boxHtml = at >= 0 ? html.slice(at, html.indexOf('</div>', at)) : '';
  const box = /<iframe[^>]+src="([^"]*)"/.exec(boxHtml)?.[1];
  const fromBox = box && YOUTUBE_ID.exec(box)?.[1];
  return fromBox || YOUTUBE_ID.exec(bodyHtml(html))?.[1] || null;
};

/** 첨부 파일 — [{ name, url }] (받기는 글 화면을 연 세션으로 — oldSiteFetch.fetchAttachment) */
export const postFiles = html => {
  const at = html.indexOf('id="bo_v_file"');
  if (at < 0) return [];
  const section = html.slice(at, html.indexOf('</section>', at) + 1 || undefined);
  return [
    ...section.matchAll(
      /<a[^>]+href="([^"]*download\.php[^"]*)"[\s\S]*?<strong>([^<]+)<\/strong>/g
    ),
  ].map(m => ({ name: squash(decode(m[2])), url: decode(m[1]) }));
};

/**
 * 본문을 글로 — 문단 · <br> 은 줄, 빈 문단은 빈 줄 하나, 표는 줄마다 칸을 « · » 로. 한글 문서에서 붙인 숨은 자료(data-hwpjson —
 * 닫히지 않은 것도) · 주석 · 보이지 않는 글자는 뺀다. 공백으로 들여 맞춘 줄(한글 문서의 줄 넘김)은 앞 줄에 잇는다.
 * 글자 · 숫자가 하나도 없으면 빈 글(«.» 만 있는 글).
 */
export const postBody = html => {
  let s = bodyHtml(html)
    .replace(/<!--\[data-hwpjson\][\s\S]*?(?:-->|$)/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/>[ \t]*\r?\n\s*</g, '><'); // 태그 사이의 줄바꿈은 원문의 줄 나눔이 아니다
  s = s.replace(
    /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi,
    (_, cell) =>
      squash(decode(cell.replace(/<(br|\/p|\/div)[^>]*>/gi, ' ').replace(/<[^>]+>/g, ''))) +
      '\u0001'
  );
  s = s
    .replace(/<tr[^>]*>/gi, '\n\u0002')
    .replace(/<\/table>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h\d)>/gi, '\n');
  s = decode(s.replace(/<[^>]+>/g, '')).replace(/[​﻿]/g, '');
  const lines = [];
  for (const raw of s.split('\n')) {
    const row = raw.startsWith('\u0002');
    const text = raw.replace('\u0002', '');
    const line = row
      ? text
          .split('\u0001')
          .map(c => c.trim())
          .filter(Boolean)
          // 칸이 «·» 로 시작하면(한글 표의 글머리) « · » 를 겹치지 않는다
          .reduce((line, c) => (line ? `${line}${/^[·•]/.test(c) ? ' ' : ' · '}${c}` : c), '')
      : squash(text);
    if (row) {
      if (!line) continue;
      while (lines.length && lines.at(-1) === '') lines.pop();
    } else if (/^[\s ]{8,}\S/.test(text) && line && lines.at(-1)) {
      lines[lines.length - 1] += ` ${line}`;
      continue;
    }
    lines.push(line);
  }
  const out = lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return /[\p{L}\p{N}]/u.test(out) ? out : '';
};

/** 월 · 일 → 기준 날짜에 가장 가까운 해의 날짜 */
export const dateNear = (month, day, near) => {
  const y = Number(near.slice(0, 4));
  const options = [y - 1, y, y + 1].map(year => validDate(year, month, day)).filter(Boolean);
  return options.sort((a, b) => dayDiff(a, near) - dayDiff(b, near))[0] ?? null;
};

/** 기준 날짜(실행일)에서 이만큼 넘게 떨어진 날짜는 믿지 않는다(관리자에서) — 새 글은 최근 글이다 */
const NEAR_DAYS = 60;
const nearOrNull = (month, day, today) => {
  const date = dateNear(month, day, today);
  return date && dayDiff(date, today) <= NEAR_DAYS ? date : null;
};

/**
 * 주일광고 날짜 — 제목 «M월 D일 주일 광고», 해는 실행일(today)에 가까운 쪽. 작성일은 쓰지 않는다(옛 글을 고쳐 올리면 작성일이
 * 옛날 그대로다 — 0404-43 은 25-04-17).
 */
export const announcementDate = (title, today) => {
  const m = /(\d{1,2})월\s*(\d{1,2})일\s*주일\s*광고/.exec(title);
  return m ? nearOrNull(Number(m[1]), Number(m[2]), today) : null;
};

/**
 * 성복의 뜰 행사 날짜 — 제목의 «M월 D일» · «(M월D일)» · «M.DD». 제목에 해(2025 …)가 있으면 그 해, 없으면 실행일에 가까운 쪽
 * (없으면 null — 유튜브에 올린 날로).
 */
const TITLE_DATE = [/(\d{1,2})월\s*(\d{1,2})일/, /(?:^|\s)(\d{1,2})\.(\d{1,2})(?:\s|$)/];

/** 제목에 행사 날짜(«M월 D일» · «M.DD»)가 있는지 — 있는데 날짜를 못 정하면 유튜브 올린 날로 넘기지 않는다 */
export const hasDateInTitle = title => TITLE_DATE.some(re => re.test(title));

export const eventDateInTitle = (title, today) => {
  const m = TITLE_DATE[0].exec(title) ?? TITLE_DATE[1].exec(title);
  if (!m) return null;
  // 제목의 해는 실행 해 ±1 만(«2000명» 같은 다른 숫자를 해로 읽지 않게)
  const year = [...title.matchAll(/(?:^|\D)(20\d{2})(?!\d)/g)]
    .map(y => Number(y[1]))
    .find(y => Math.abs(y - Number(today.slice(0, 4))) <= 1);
  return year
    ? validDate(year, Number(m[1]), Number(m[2]))
    : nearOrNull(Number(m[1]), Number(m[2]), today);
};

/** 성복의 뜰 분류(2026-11-16 옮길 때와 같다) */
export const gardenCategory = title => (/부흥집회|REVIVAL/i.test(title) ? '부흥집회' : '교회소식');

const SEASONAL_SERIES = [
  [/가정\s*예배/, '가정예배'],
  [/설날|설 명절|추석|명절/, '명절'],
  [/추수감사|성찬|세례|부활|성탄|대림|사순|고난|맥추|종려|신년|송구영신|오순절|성령강림/, '절기'],
];

/**
 * 시트지 제목 → { series(분류 이름 | null — 관리자에서 고르게), episode, title }.
 * 주일 강해 · 시리즈: «묶음 회차 | 제목». 절기(가정 · 명절 · 절기): «[이름] 제목» — 운영 제목은 대괄호 뒤를 붙인다.
 */
export const sheetFields = (section, raw) => {
  const title = squash(raw);
  if (section === 'SEASONAL') {
    const tag = /^\[([^\]]+)\]\s*/.exec(title);
    const series = tag ? (SEASONAL_SERIES.find(([re]) => re.test(tag[1]))?.[1] ?? null) : null;
    return {
      series,
      episode: null,
      title: tag ? `[${tag[1]}]${title.slice(tag[0].length)}` : title,
    };
  }
  const m = /^(.+?)\s*(\d+)\s*\|\s*(.+)$/.exec(title);
  return m
    ? { series: m[1].trim(), episode: Number(m[2]), title: m[3].trim() }
    : { series: null, episode: null, title };
};

/** 시트지 날짜 — 파일 이름 앞 YYYYMMDD(절기 게시판) · YYMMDD, 없으면 첫 쪽 글의 YYYY.MM.DD */
export const sheetDate = (fileName, pdfText) => {
  const a = /^(20\d{2}|\d{2})(\d{2})(\d{2})(?!\d)/.exec(fileName);
  if (a) return validDate(Number(a[1].padStart(4, '20')), Number(a[2]), Number(a[3]));
  const b = /(20\d{2})\.\s*(\d{1,2})\.\s*(\d{1,2})/.exec(pdfText);
  return b ? validDate(Number(b[1]), Number(b[2]), Number(b[3])) : null;
};

/** 시트지 본문 구절 — 첫 쪽 글의 첫 «(책 장:절[-절])» */
export const sheetPassage = pdfText =>
  /\(\s*([가-힣]+\s*\d+:\d+(?:\s*[-~]\s*\d+(?::\d+)?)?)\s*\)/
    .exec(pdfText)?.[1]
    .replace(/\s*([-~])\s*/, '$1') ?? null;

/**
 * 주보 — 예전 글(제목 «M월 D일 주보» + 목록의 해)을 운영의 호와 날짜로 맞춘다. 휴지통에 든 호와 영구 삭제한 호(purgedDates —
 * 변경 이력의 지운 기록)도 «있음»(관리자가 지운 것을 되살리지 않는다).
 * add: 운영에 없는 호 [{ date, id(예전 글번호) }], unsure: 해를 모르거나 주일이 아니라 넣지 않은 글(분류를 잘못 골랐을 수 있다),
 * onlyProd: 운영에만 있는 공개 호(알리기만).
 */
export const bulletinPlan = (posts, prodRows, purgedDates = []) => {
  const have = new Set([...prodRows.map(r => r.date), ...purgedDates]);
  const onOld = new Set();
  const add = [];
  const unsure = [];
  for (const p of posts) {
    const m = /(\d{1,2})월\s*(\d{1,2})일\s*주보/.exec(p.title);
    if (!m) continue;
    const date = p.year ? validDate(p.year, Number(m[1]), Number(m[2])) : null;
    if (!date || new Date(`${date}T00:00:00Z`).getUTCDay() !== 0) {
      unsure.push(p.title);
      continue;
    }
    onOld.add(date);
    if (!have.has(date) && !add.some(a => a.date === date)) add.push({ date, id: p.id });
  }
  const onlyProd = prodRows.filter(r => !r.deleted_at && !onOld.has(r.date)).map(r => r.date);
  return {
    add: add.sort((a, b) => a.date.localeCompare(b.date)),
    unsure,
    onlyProd: onlyProd.sort(),
  };
};

/**
 * 운영 행의 예전 글번호 → 게시판. 시트지 · 앨범은 slug 가 글번호다(앨범은 숫자만 — 1000 부터는 관리자에서 새로 올린 것).
 * 글번호가 없는 행(관리자에서 새로 올린 글)은 null — 건드리지 않는다.
 */
const prodKeys = prod => [
  ...prod.news
    .filter(r => r.legacy_id)
    .map(r => ({ table: 'news_videos', key: r.legacy_id, row: r })),
  ...prod.resources
    .filter(r => /^\d{4}-\d+$/.test(r.slug))
    .map(r => ({ table: 'resources', key: r.slug, row: r })),
  ...prod.albums
    .filter(r => /^\d+$/.test(r.slug) && Number(r.slug) < 1000)
    .map(r => ({ table: 'albums', key: `0408-${r.slug}`, row: r })),
];

/**
 * 무엇을 할까 — old: { 게시판: [{ id, title }] } (받은 게시판만), prod: { news, resources, albums }.
 * - add: 예전에 있고 운영에 없는 글(휴지통에 든 글도 «있음» — 관리자가 지운 것을 되살리지 않는다). 앨범은 넣지 않고 알리기만(add 에 없음 → albumsNew).
 * - trash: 운영에서 휴지통에 들지 않은(공개 · 임시저장) 글인데 예전에서 지운 글.
 * - keptOut: 일부러 뺀 글(KEEP_OUT)과 관리자가 영구 삭제한 글(purged — 변경 이력의 지운 기록에 남은 글번호).
 * - untrusted: 휴지통 판단을 하지 않은 게시판 — 목록을 다 받지 못했거나(incomplete — 전체 건수와 다름), 한 번에 많이
 *   사라짐(5편 넘고 공개 글의 20% 넘게 — 받기가 중간에 끊긴 것으로 본다). 넣기는 그대로 한다.
 */
export const planSync = (old, prod, incomplete = [], purged = []) => {
  const keys = prodKeys(prod);
  const known = new Set(keys.map(k => k.key));
  /** @typedef {{ board: string, key: string, id: number, title: string }} NewPost */
  /** @type {{ add: NewPost[], albumsNew: NewPost[], trash: { table: string, key: string, title: string }[], keptOut: { key: string, title: string, why: string }[], untrusted: string[] }} */
  const plan = { add: [], albumsNew: [], trash: [], keptOut: [], untrusted: [] };
  for (const [board, posts] of Object.entries(old)) {
    const kind = BOARDS[board]?.kind;
    if (!kind || kind === 'bulletin') continue;
    const onOld = new Set(posts.map(p => `${board}-${p.id}`));
    for (const p of posts) {
      const key = `${board}-${p.id}`;
      if (known.has(key)) continue;
      if (purged.includes(key))
        plan.keptOut.push({
          key,
          title: p.title,
          why: '관리자가 영구 삭제함(다시 넣으려면 관리자에서)',
        });
      else if (KEEP_OUT[key]) plan.keptOut.push({ key, title: p.title, why: KEEP_OUT[key] });
      else if (kind === 'album') plan.albumsNew.push({ board, key, id: p.id, title: p.title });
      else plan.add.push({ board, key, id: p.id, title: p.title });
    }
    const gone = keys.filter(
      k => k.key.startsWith(`${board}-`) && !k.row.deleted_at && !onOld.has(k.key)
    );
    const live = keys.filter(k => k.key.startsWith(`${board}-`) && !k.row.deleted_at).length;
    if (gone.length && (incomplete.includes(board) || gone.length > Math.max(5, live * 0.2))) {
      plan.untrusted.push(board);
      continue;
    }
    for (const k of gone) plan.trash.push({ table: k.table, key: k.key, title: k.row.title });
  }
  return plan;
};
