#!/usr/bin/env node
// 예전 홈페이지(sungbok.or.kr)를 운영 DB 와 맞춘다 — 오픈(2027-01-01) 전까지 교회가 예전 홈페이지에 계속 올리므로 되풀이해 돌린다.
// 절차 · 판단 기준은 스킬 .claude/skills/old-site-sync/SKILL.md.
//
//   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/sync-old-site.mjs           # 돌려 보기만(무엇을 넣고 지울지)
//   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/sync-old-site.mjs --apply   # 넣고 · 휴지통으로 보낸다
//                                        [--only=news|resources|bulletins|trash]
//
// 하는 일
// - 주일광고 · 성복의 뜰: 예전에만 있는 글을 공개로 넣는다(글 위 유튜브 영상 · 본문은 설명란 · 예전 글번호 legacy_id).
//   영상이 아직 없거나 유튜브에서 볼 수 없으면 넣지 않고 «기다림» 으로 알린다(다음에 돌리면 다시 본다).
// - 설교 시트지: 예전에만 있는 글의 PDF 를 받아 원본 + 쪽 그림(긴 변 2600 · WebP 90% + 폭별 파일)으로 넣는다(slug = 예전 글번호).
//   분류(묶음)를 못 정하거나 PDF 가 아니면 넣지 않고 «관리자에서» 로 알린다.
// - 주보: 예전에만 있는 호를 scripts/import-missing-bulletins.mjs 로 넣는다(같은 방식 — 그 스크립트에 맡긴다).
// - 예전에서 지운 글(예전 글번호가 있는 운영 공개 글)은 휴지통으로(관리자에서 되살릴 수 있다). 주보는 글번호가 없어 알리기만.
// - 교회앨범은 알리기만(새 앨범은 관리자에서 — 드물다).
// - 운영의 공개 영상 중 유튜브에서 볼 수 없게 된 것도 알린다(지우지는 않는다).
// 관리자에서 새로 올린 글(예전 글번호 없음) · 이미 휴지통에 든 글은 건드리지 않는다. 같은 글을 두 번 넣지 않는다(글번호로 본다).
// 값은 환경변수로만 받고 화면에 찍지 않는다. 공개 화면은 캐시 때문에 홈 1분 · 영상 화면 10분 안에 바뀐다.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';

import { variantPath, variantTargets } from './lib/backfillVariants.mjs';
import { fetchAttachment, fetchText } from './lib/oldSiteFetch.mjs';
import {
  BOARDS,
  announcementDate,
  bulletinPlan,
  eventDateInTitle,
  gardenCategory,
  hasDateInTitle,
  listPosts,
  listTotal,
  planSync,
  postBody,
  postFiles,
  postTitle,
  postVideoId,
  sheetDate,
  sheetFields,
  sheetPassage,
} from './lib/oldSiteParse.mjs';
import { MAX_PAGES, openPdf, pageText, renderPage } from './lib/pdfPages.mjs';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const only = args.find(a => a.startsWith('--only='))?.slice('--only='.length);
if (only && !['news', 'resources', 'bulletins', 'trash'].includes(only)) {
  console.error('--only 는 news · resources · bulletins · trash 중 하나');
  process.exit(1);
}
const doing = part => !only || only === part;
const OLD_SITE = 'http://sungbok.or.kr';
const BUCKET = 'media';
const QUALITY = 90; // ZOOM_IMAGE_LIMITS.quality
const VARIANT_QUALITY = 85; // IMAGE_QUALITY
const MAX_DESCRIPTION = 5000; // news_videos.description 한도

const apiUrl = process.env.SUPABASE_URL;
const adminKey = process.env.SUPABASE_SECRET_KEY;
if (!apiUrl || !adminKey) {
  console.error('SUPABASE_URL · SUPABASE_SECRET_KEY 환경변수가 있어야 합니다.');
  process.exit(1);
}
const db = createClient(apiUrl, adminKey, { auth: { persistSession: false } });
console.log(
  `대상: ${new URL(apiUrl).host}${apply ? '' : ' (돌려 보기 — 쓰지 않는다. 쓰려면 --apply)'}`
);

// uuid v7 — 관리자 화면(fileUpload.uuidV7) · DB(private.uuid_v7)와 같은 모양
const uuidV7 = () => {
  const b = randomBytes(16);
  let t = Date.now();
  for (let i = 5; i >= 0; i--) {
    b[i] = t % 256;
    t = Math.floor(t / 256);
  }
  b[6] = (b[6] & 0x0f) | 0x70;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = b.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
const must = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};
const postUrl = (board, id) => `${OLD_SITE}/bbs/board.php?bo_table=${board}&wr_id=${id}`;
const seoulDay = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(t);
const today = seoulDay(new Date());

// 유튜브 — 볼 수 있는지, 큰 표지가 있는지, 올린 날. 15초에 끊는다(걸리면 작업 전체가 멈춘다)
const ytFetch = (url, init = {}) => fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
/** 'ok' | 'gone'(oEmbed 401 · 403 · 404 — 지웠거나 비공개) | 'unknown'(그 밖의 응답 · 끊김 — 다음에 다시 본다) */
const youtubeState = async id => {
  try {
    const r = await ytFetch(
      `https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${id}`
    );
    if (r.ok) return 'ok';
    return [401, 403, 404].includes(r.status) ? 'gone' : 'unknown';
  } catch {
    return 'unknown';
  }
};
const hasMaxres = async id =>
  (
    await ytFetch(`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`, { method: 'HEAD' }).catch(
      () => null
    )
  )?.ok ?? false;
const uploadDate = async id => {
  try {
    const r = await ytFetch(`https://www.youtube.com/watch?v=${id}`, {
      headers: { 'Accept-Language': 'ko' },
    });
    // 유튜브는 태평양 시각으로 적는다(«2026-09-30T00:12:00-07:00») — 서울 날짜로 바꾼다
    const at = /"(?:uploadDate|publishDate)":"([^"]+)"/.exec(await r.text())?.[1];
    if (!at) return null;
    const t = new Date(at);
    return Number.isNaN(t.getTime()) ? at.slice(0, 10) : seoulDay(t);
  } catch {
    return null;
  }
};
/** 글자 수(char_length 와 같게 — 이모지를 반으로 자르지 않는다)로 자르기 */
const cut = (text, max) => [...text].slice(0, max).join('');

// 1. 예전 게시판 목록 — 쪽을 넘기며 새 글번호가 없을 때까지. 받은 수가 목록의 전체 건수와 다르면(중간 쪽이 오류 화면 등)
// incomplete — 그 게시판은 넣기만 하고 휴지통 판단을 하지 않는다. 아예 못 받은 게시판은 빼고 알린다
const old = {};
const incomplete = [];
for (const board of Object.keys(BOARDS)) {
  try {
    const seen = new Map();
    let total = null;
    for (let page = 1; page <= 50; page++) {
      const html = await fetchText(`${OLD_SITE}/bbs/board.php?bo_table=${board}&page=${page}`);
      if (page === 1) total = listTotal(html);
      const fresh = listPosts(html, board).filter(p => !seen.has(p.id));
      if (fresh.length === 0) break;
      for (const p of fresh) seen.set(p.id, p);
    }
    old[board] = [...seen.values()];
    if (total !== seen.size) {
      incomplete.push(board);
      console.error(
        `예전 «${BOARDS[board].label}» 목록: 전체 ${total ?? '?'}건 중 ${seen.size}건만 받음 — 휴지통 판단은 건너뜀`
      );
    }
  } catch (e) {
    console.error(
      `예전 «${BOARDS[board].label}» 목록을 받지 못함 — 이 게시판은 건너뜀(${e instanceof Error ? e.message : e})`
    );
  }
}
console.log(
  `예전 홈페이지: ${Object.entries(old)
    .map(([b, p]) => `${BOARDS[b].label} ${p.length}`)
    .join(' · ')}`
);

// 2. 운영 — 한 번에 1000줄까지만 오므로(max_rows) 순서를 정해 끝까지 나눠 받는다(말없이 잘리면 판단이 틀린다)
const readAll = async (make, what) => {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const page = must(await make().range(from, from + 999), what);
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
};
const prod = {
  news: await readAll(
    () =>
      db
        .from('news_videos')
        .select('id, legacy_id, feed, title, video_id, status, deleted_at')
        .order('id'),
    '주일광고 · 성복의 뜰'
  ),
  resources: await readAll(
    () =>
      db
        .from('resources')
        .select('id, slug, title, section, series_id, episode, deleted_at')
        .order('id'),
    '시트지'
  ),
  albums: await readAll(
    () => db.from('albums').select('id, slug, title, deleted_at').order('id'),
    '교회앨범'
  ),
  bulletins: await readAll(
    () => db.from('bulletins').select('date, deleted_at').order('id'),
    '주보'
  ),
};
// 관리자가 영구 삭제한 글(휴지통 30일 뒤 정리 포함) — 변경 이력의 지운 기록이 옛 행 전체를 2년 남긴다(ADR 0036).
// 이것도 «있음» 으로 봐야 예전 홈페이지에 남은 글을 다시 넣지 않는다
const purgedRows = await readAll(
  () =>
    db
      .from('audit_log')
      .select('table_name, legacy_id:changes->>legacy_id, slug:changes->>slug, date:changes->>date')
      .eq('action', 'DELETE')
      .in('table_name', ['news_videos', 'resources', 'albums', 'bulletins'])
      .order('id'),
  '지운 기록'
);
const purged = purgedRows
  .map(r =>
    r.table_name === 'news_videos'
      ? r.legacy_id
      : r.table_name === 'resources'
        ? r.slug
        : r.table_name === 'albums' && /^\d+$/.test(r.slug ?? '') && Number(r.slug) < 1000
          ? `0408-${r.slug}`
          : null
  )
  .filter(k => k && /^\d{4}-\d+$/.test(k));
const purgedDates = purgedRows.filter(r => r.table_name === 'bulletins' && r.date).map(r => r.date);
const videoLinks = await readAll(
  () =>
    db
      .from('resource_videos')
      .select('resource_id, video_id')
      .order('resource_id')
      .order('video_id'),
  '시트지 영상'
);
const categories = must(
  await db
    .from('categories')
    .select('id, group_key, label')
    .eq('is_active', true)
    .in('group_key', [
      'ANNOUNCEMENTS_CATEGORY',
      'GARDEN_CATEGORY',
      'RESOURCE_SUNDAY',
      'RESOURCE_SERIES',
      'RESOURCE_SEASONAL',
    ]),
  '분류'
);
const categoryId = (group, label) =>
  categories.find(c => c.group_key === group && c.label === label)?.id ?? null;
const SERIES_GROUP = {
  SUNDAY: 'RESOURCE_SUNDAY',
  SERIES: 'RESOURCE_SERIES',
  SEASONAL: 'RESOURCE_SEASONAL',
};

// 3. 계획
const plan = planSync(old, prod, incomplete, purged);
// 이번에 휴지통으로 보낼 글은 아래 «같은 영상 · 같은 회차 · 이어진 영상» 판단에서 뺀다 — 교회가 고쳐서 새 글로 다시 올리고
// 옛 글을 지웠으면 새 글이 옛 글을 대신한다(빼지 않으면 새 글은 «이미 있음» 으로 빠지고 옛 글만 지워져 통째로 사라진다)
const leaving = new Set(doing('trash') ? plan.trash.map(t => t.key) : []);
const staying = (key, row) => !row.deleted_at && !(key && leaving.has(key));
const sectionOf = new Map(
  prod.resources.filter(r => staying(r.slug, r)).map(r => [r.id, r.section])
);
// 이미 시트지에 이어진 설교 영상(분류별) — 새 시트지 본문에 남은 옛 링크(GrrcEOFRsPs 등)가 다른 회차에 붙지 않게.
// 가정예배 · 절기 시트지는 주일 · 시리즈 시트지와 같은 설교 영상을 함께 쓰므로 같은 분류(section) 안에서만 본다
const linkedVideos = new Set(
  videoLinks
    .filter(l => sectionOf.has(l.resource_id))
    .map(l => `${sectionOf.get(l.resource_id)}:${l.video_id}`)
);
const bulletins = old['0402'] ? bulletinPlan(old['0402'], prod.bulletins, purgedDates) : null;
const report = { news: [], resources: [], waiting: [], manual: [] };

// 3-1. 새 주일광고 · 성복의 뜰 — 글을 열어 영상 · 날짜 · 본문
const liveVideos = new Set(
  prod.news.filter(r => r.video_id && staying(r.legacy_id, r)).map(r => `${r.feed}:${r.video_id}`)
);
for (const item of doing('news') ? plan.add.filter(a => BOARDS[a.board].kind === 'news') : []) {
  const { feed, label } = BOARDS[item.board];
  try {
    const html = await fetchText(postUrl(item.board, item.id));
    const title = postTitle(html) || item.title;
    const videoId = postVideoId(html);
    if (!videoId) {
      report.waiting.push(`${label} ${item.key} «${title}» — 영상이 아직 없음`);
      continue;
    }
    const state = await youtubeState(videoId);
    if (state !== 'ok') {
      report.waiting.push(
        `${label} ${item.key} «${title}» — ${state === 'gone' ? '유튜브에서 볼 수 없는 영상' : '유튜브 확인 실패'}(${videoId})`
      );
      continue;
    }
    if (liveVideos.has(`${feed}:${videoId}`)) {
      report.manual.push(
        `${label} ${item.key} «${title}» — 같은 영상(${videoId})이 이미 운영에 있음(관리자에서 확인)`
      );
      continue;
    }
    let date =
      feed === 'ANNOUNCEMENTS' ? announcementDate(title, today) : eventDateInTitle(title, today);
    let dateFrom = 'EVENT';
    // 제목에 날짜가 있는데 못 정했으면(60일 넘게 떨어짐) 관리자에서 — 유튜브 올린 날은 제목에 날짜가 없을 때만
    if (!date && feed === 'GARDEN' && !hasDateInTitle(title)) {
      date = await uploadDate(videoId);
      dateFrom = 'UPLOAD';
    }
    if (!date) {
      report.manual.push(
        `${label} ${item.key} «${title}» — 날짜를 못 정함 · 오늘에서 60일 넘게 떨어짐(관리자에서)`
      );
      continue;
    }
    const category = categoryId(
      feed === 'ANNOUNCEMENTS' ? 'ANNOUNCEMENTS_CATEGORY' : 'GARDEN_CATEGORY',
      feed === 'ANNOUNCEMENTS' ? '주일광고' : gardenCategory(title)
    );
    if (!category) {
      report.manual.push(`${label} ${item.key} «${title}» — 분류가 운영에 없음(관리자에서)`);
      continue;
    }
    const description = cut(postBody(html), MAX_DESCRIPTION) || null;
    liveVideos.add(`${feed}:${videoId}`); // 이번에 넣을 글끼리도 같은 영상은 하나
    report.news.push({
      key: item.key,
      label,
      row: {
        legacy_id: item.key,
        feed,
        title,
        category_id: category,
        date,
        date_from: dateFrom,
        video_id: videoId,
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        poster: `https://i.ytimg.com/vi/${videoId}/${(await hasMaxres(videoId)) ? 'maxresdefault' : 'hqdefault'}.jpg`,
        description,
        status: 'PUBLISHED',
      },
    });
  } catch (e) {
    report.manual.push(
      `${label} ${item.key} — 글을 읽지 못함(${e instanceof Error ? e.message : e})`
    );
  }
}

// 3-2. 새 설교 시트지 — PDF 를 받아 쪽 수 · 날짜 · 본문 구절
for (const item of doing('resources')
  ? plan.add.filter(a => BOARDS[a.board].kind === 'resource')
  : []) {
  const { section, label } = BOARDS[item.board];
  try {
    const html = await fetchText(postUrl(item.board, item.id));
    const raw = postTitle(html) || item.title;
    const fields = sheetFields(section, raw);
    const series = fields.series && categoryId(SERIES_GROUP[section], fields.series);
    if (!series) {
      report.manual.push(
        `${label} ${item.key} «${raw}» — 분류${fields.series ? ` «${fields.series}» 가 운영에 없음` : '를 못 정함'}(관리자에서 분류를 만들고 다시 돌리거나 직접 등록)`
      );
      continue;
    }
    const same =
      fields.episode &&
      prod.resources.find(
        r =>
          staying(r.slug, r) &&
          r.section === section &&
          r.series_id === series &&
          r.episode === fields.episode
      );
    if (same) {
      report.manual.push(
        `${label} ${item.key} «${raw}» — 같은 회차가 이미 있음(${same.slug} «${same.title}» — 다시 올린 글이면 관리자에서 바꿈)`
      );
      continue;
    }
    const pdf = postFiles(html).find(f => /\.pdf$/i.test(f.name));
    if (!pdf) {
      report.manual.push(
        `${label} ${item.key} «${raw}» — PDF 가 없음(한글 · 그림 자료 — 관리자에서)`
      );
      continue;
    }
    const bytes = await fetchAttachment(postUrl(item.board, item.id), pdf.url);
    const task = openPdf(bytes);
    let text;
    let pages;
    try {
      const doc = await task.promise;
      text = await pageText(doc, 1);
      pages = Math.min(doc.numPages, MAX_PAGES);
    } finally {
      await task.destroy();
    }
    const date = sheetDate(pdf.name, text);
    const found = postVideoId(html);
    const linked = found && linkedVideos.has(`${section}:${found}`);
    const videoId = found && !linked && (await youtubeState(found)) === 'ok' ? found : null;
    if (videoId) linkedVideos.add(`${section}:${videoId}`);
    report.resources.push({
      key: item.key,
      label,
      pdf: { name: pdf.name, bytes },
      pages,
      videoId,
      videoNote: linked
        ? `영상 ${found} 은 이미 다른 시트지에 이어져 잇지 않음 — 설교 링크가 아직 없는 글일 수 있다`
        : found && !videoId
          ? `영상 ${found} 은 유튜브에서 확인되지 않아 잇지 않음`
          : null,
      row: {
        slug: item.key,
        section,
        series_id: series,
        episode: fields.episode,
        title: fields.title,
        date,
        year: date ? null : Number(today.slice(0, 4)),
        passage: sheetPassage(text),
        status: 'PUBLISHED',
      },
    });
  } catch (e) {
    report.manual.push(`${label} ${item.key} — 읽지 못함(${e instanceof Error ? e.message : e})`);
  }
}

// 3-3. 운영의 공개 영상 중 유튜브에서 볼 수 없게 된 것(알리기만)
const gone = [];
let unchecked = 0;
for (const r of prod.news.filter(r => r.video_id && r.status === 'PUBLISHED' && !r.deleted_at)) {
  await new Promise(res => setTimeout(res, 100));
  const state = await youtubeState(r.video_id);
  if (state === 'gone') gone.push(`${r.legacy_id ?? '(관리자 등록)'} «${r.title}» ${r.video_id}`);
  else if (state === 'unknown') unchecked += 1;
}
if (unchecked)
  gone.push(`(유튜브가 답하지 않아 확인 못 한 영상 ${unchecked}편 — 다음에 다시 본다)`);

// 4. 보고
const section = (title, lines) => {
  console.log(`\n■ ${title} ${lines.length}`);
  for (const l of lines) console.log(`  ${l}`);
};
section(
  '넣을 주일광고 · 성복의 뜰',
  report.news.map(
    n =>
      `${n.label} ${n.key} ${n.row.date}${n.row.date_from === 'UPLOAD' ? '(유튜브 올린 날)' : ''} «${n.row.title}» 영상 ${n.row.video_id}` +
      `\n      설명: ${n.row.description ? `${n.row.description.split('\n').slice(0, 3).join(' ⏎ ').slice(0, 120)}…(${n.row.description.length}자)` : '없음'}`
  )
);
section(
  '넣을 설교 시트지',
  report.resources.map(
    r =>
      `${r.label} ${r.key} ${r.row.date ?? `날짜 모름(${r.row.year}년)`} «${r.row.title}» 회차 ${r.row.episode ?? '-'} · 본문 ${r.row.passage ?? '모름'} · ${r.pages}쪽 · 영상 ${r.videoId ?? '없음'}` +
      (r.videoNote ? ` (${r.videoNote})` : '')
  )
);
if (doing('bulletins') && bulletins) {
  section(
    '넣을 주보',
    bulletins.add.map(a => a.date)
  );
  if (bulletins.onlyProd.length) section('운영에만 있는 주보(알리기만)', bulletins.onlyProd);
  if (bulletins.unsure.length)
    section('해를 모르거나 주일이 아니라 넣지 않은 주보(관리자에서)', bulletins.unsure);
}
if (doing('trash'))
  section(
    '휴지통으로 보낼 글(예전에서 지움)',
    plan.trash.map(t => `${t.key} «${t.title}»`)
  );
section('기다림(다음에 다시 봄)', report.waiting);
section('관리자에서 할 것', [
  ...report.manual,
  ...plan.albumsNew.map(a => `교회앨범 ${a.key} «${a.title}» — 새 앨범(관리자에서 올림)`),
]);
section(
  '일부러 넣지 않는 글',
  plan.keptOut.map(k => `${k.key} «${k.title}» — ${k.why}`)
);
section('운영 공개 글 중 유튜브에서 볼 수 없는 영상(알리기만)', gone);
if (plan.untrusted.length)
  section(
    '목록이 이상해 휴지통 판단을 건너뛴 게시판',
    plan.untrusted.map(b => BOARDS[b].label)
  );

if (!apply) {
  if (doing('bulletins') && bulletins?.add.length) {
    console.log('\n주보 돌려 보기(import-missing-bulletins):');
    runBulletins(bulletins.add, false);
  }
  console.log('\n돌려 보기만 했습니다 — 쓰려면 --apply');
  process.exit(0);
}

// 5. 쓰기 — 하나가 실패해도 나머지는 계속, 끝에 센다
let failed = 0;
const fail = (what, e) => {
  failed += 1;
  console.error(`  ✗ ${what} — ${e instanceof Error ? e.message : e}`);
};

if (doing('trash')) {
  const at = new Date().toISOString();
  for (const t of plan.trash) {
    try {
      const q = db.from(t.table).update({ deleted_at: at }).is('deleted_at', null);
      const keyed =
        t.table === 'news_videos'
          ? q.eq('legacy_id', t.key)
          : q.eq('slug', t.table === 'albums' ? t.key.split('-')[1] : t.key);
      const rows = must(await keyed.select('id'), '휴지통');
      console.log(
        `  🗑 ${t.key} «${t.title}» ${rows.length ? '휴지통으로' : '이미 휴지통(그대로)'}`
      );
    } catch (e) {
      fail(`휴지통 ${t.key}`, e);
    }
  }
}

// 오래된 글부터 id 를 매긴다(uuid v7 의 시각 순서가 등록 순서가 되게)
for (const n of [...report.news].sort((a, b) => a.row.date.localeCompare(b.row.date))) {
  try {
    must(await db.from('news_videos').insert({ id: uuidV7(), ...n.row }), '넣기');
    console.log(`  ＋ ${n.label} ${n.key} «${n.row.title}»`);
  } catch (e) {
    fail(`${n.label} ${n.key}`, e);
  }
}

if (report.resources.length) {
  const menu = must(
    await db.from('menus').select('id').eq('area', 'ADMIN').eq('key', 'resources').single(),
    '시트지 메뉴'
  );
  const upload = async (path, body, contentType) => {
    const r = await db.storage.from(BUCKET).upload(path, body, { contentType, upsert: false });
    if (r.error) throw new Error(`올리기: ${r.error.message}`);
  };
  for (const r of [...report.resources].sort((a, b) =>
    (a.row.date ?? '').localeCompare(b.row.date ?? '')
  )) {
    const lists = [];
    try {
      // 원본 PDF 묶음
      const fileList = uuidV7();
      must(await db.from('file_lists').insert({ id: fileList, menu_id: menu.id }), '원본 묶음');
      lists.push(fileList);
      const pdfPath = `resources/${fileList}/${uuidV7()}.pdf`;
      await upload(pdfPath, r.pdf.bytes, 'application/pdf');
      must(
        await db.from('files').insert({
          list_id: fileList,
          sort: 1,
          bucket: BUCKET,
          path: pdfPath,
          kind: 'PDF',
          bytes: r.pdf.bytes.length,
          original_name: r.pdf.name,
        }),
        '원본 줄'
      );
      // 쪽 그림 묶음 — 관리자 화면이 PDF 에서 만드는 크기
      const pagesList = uuidV7();
      must(await db.from('file_lists').insert({ id: pagesList, menu_id: menu.id }), '쪽 묶음');
      lists.push(pagesList);
      const task = openPdf(r.pdf.bytes);
      const rows = [];
      try {
        const doc = await task.promise;
        for (let n = 1; n <= r.pages; n++) {
          const page = await renderPage(doc, n);
          const body = await sharp(page.png).webp({ quality: QUALITY }).toBuffer();
          const path = `resources/${pagesList}/${uuidV7()}.webp`;
          await upload(path, body, 'image/webp');
          const ladder = [];
          for (const t of variantTargets(page.width, page.height)) {
            const vp = variantPath(path, uuidV7());
            await upload(
              vp,
              await sharp(page.png)
                .resize(t.width, t.height, { fit: 'fill' })
                .webp({ quality: VARIANT_QUALITY })
                .toBuffer(),
              'image/webp'
            );
            ladder.push([t.width, vp]);
          }
          rows.push({
            list_id: pagesList,
            sort: n,
            bucket: BUCKET,
            path,
            kind: 'IMAGE',
            width: page.width,
            height: page.height,
            bytes: body.length,
            // 관리자 화면과 같은 이름(pageFileName — «원본 PDF 이름-쪽.webp»)
            original_name: `${r.pdf.name.replace(/\.[^./]+$/, '')}-${n}.webp`,
            variants: ladder,
          });
        }
      } finally {
        await task.destroy();
      }
      must(await db.from('files').insert(rows), '쪽 줄');
      const id = uuidV7();
      must(
        await db
          .from('resources')
          .insert({ id, ...r.row, file_list_id: fileList, pages_list_id: pagesList }),
        '시트지 줄'
      );
      console.log(`  ＋ ${r.label} ${r.key} «${r.row.title}» ${r.pages}쪽`);
      // 시트지는 들어갔다 — 영상 연결만 실패하면 묶음을 지우지 않고 따로 알린다(다시 돌려도 이 글은 «있음» 이라 잇지 않는다)
      if (r.videoId) {
        const link = await db
          .from('resource_videos')
          .insert({ resource_id: id, video_id: r.videoId });
        if (link.error) {
          failed += 1;
          console.error(
            `  ✗ ${r.key} 영상 ${r.videoId} 연결 실패(${link.error.message}) — 관리자 «설교 시트지» 에서 영상을 이으세요`
          );
        }
      }
    } catch (e) {
      fail(`${r.label} ${r.key}`, e);
      // 시트지 줄이 없으면 묶음을 지운다(파일 줄은 따라 지워진다). 올린 파일은 가리키는 줄이 없어 정리 작업이 8일 뒤 지운다.
      // 시트지 줄이 이미 가리키면 외래키가 막아 그대로 남는다 — 관리자에서 그 시트지를 확인한다
      for (const l of lists) await db.from('file_lists').delete().eq('id', l);
    }
  }
}

if (doing('bulletins') && bulletins?.add.length) {
  console.log('\n주보(import-missing-bulletins):');
  if (!runBulletins(bulletins.add, true)) failed += 1;
}

console.log(
  `\n끝 — 실패 ${failed}. 공개 화면은 캐시 때문에 홈 1분 · 영상 화면 10분 안에 바뀝니다.`
);
process.exit(failed > 0 ? 1 : 0);

/** 주보는 import-missing-bulletins.mjs 에 맡긴다(같은 환경변수 · 예전 글번호) — 성공하면 true */
function runBulletins(items, write) {
  try {
    execFileSync(
      process.execPath,
      [
        fileURLToPath(new URL('./import-missing-bulletins.mjs', import.meta.url)),
        `--dates=${items.map(a => a.date).join(',')}`,
        // 예전 글번호도 넘긴다 — 그 스크립트는 넘겨받지 않으면 목록 첫 쪽(최근 15호)에서만 찾는다
        `--posts=${items.map(a => a.id).join(',')}`,
        ...(write ? ['--apply'] : []),
      ],
      { stdio: 'inherit', env: process.env }
    );
    return true;
  } catch {
    return false;
  }
}
