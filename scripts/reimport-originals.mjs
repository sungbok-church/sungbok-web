#!/usr/bin/env node
// 이미 올라간 주보 · 교회앨범 그림을 예전 홈페이지(sungbok.or.kr) 원본으로 다시 받는 일회 작업(2026-12-03 화질 계획 B).
// 옮길 때(a86e8d2) 모두 1200 · 700px 로 줄였는데 원본은 최대 3144px 이다. 원본이 지금보다 15% 넘게 큰 그림만 바꾼다.
//
//   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/reimport-originals.mjs              # 돌려 보기만(무엇을 · 얼마나)
//   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/reimport-originals.mjs --apply      # 바꾼다
//                                       [--only=bulletin|album]
// 값은 환경변수로만 받는다(화면에 찍지 않는다).
//
// 하는 일(그림 한 장씩): 원본을 받아 sharp 로 긴 변 3000 이하 · WebP 90%(관리자 화면의 ZOOM_IMAGE_LIMITS) + 폭별 파일
// (640 · 960 · 1280 · 1920, 85%)을 만들어 같은 묶음 폴더에 새 파일 id 로 올리고, 그 files 줄의 경로 · 크기 · 용량 · 폭별 파일을 바꾼다.
// 바꾸기 전 줄과 지금 파일을 백업 폴더(~/sungbok-reimport-backup-<시각>)에 남긴다 — 예전 파일은 가리키는 줄이 없어지면 다음 03시
// 정리 작업이 지우므로(orphan_storage_objects — 8일 넘은 파일) 되돌릴 때는 백업에서 다시 올리고 줄을 되돌린다.
// 줄은 «지금 경로 그대로일 때만» 바꾼다(그사이 관리자에서 바꿨으면 건너뜀). 하나가 실패해도 나머지는 계속, 끝에 센다.
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';

import { variantPath, variantTargets } from './lib/backfillVariants.mjs';
import { fetchBytes, fetchText } from './lib/oldSiteFetch.mjs';
import {
  dateForTitle,
  fitLongEdge,
  originalImages,
  pairPosts,
  sameShape,
  worthReplacing,
} from './lib/reimportOriginals.mjs';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const only = args.find(a => a.startsWith('--only='))?.slice('--only='.length);
if (only && only !== 'bulletin' && only !== 'album') {
  console.error('--only 는 bulletin 또는 album');
  process.exit(1);
}
const BUCKET = 'media';
const MAX_EDGE = 3000; // ZOOM_IMAGE_LIMITS.maxEdge
const QUALITY = 90; // ZOOM_IMAGE_LIMITS.quality
const VARIANT_QUALITY = 85; // IMAGE_QUALITY — 관리자 화면이 폭별 파일을 만들 때와 같다
const OLD_SITE = 'http://sungbok.or.kr';
const BOARDS = { bulletin: '0402', album: '0408' };

const apiUrl = process.env.SUPABASE_URL;
const adminKey = process.env.SUPABASE_SECRET_KEY;
if (!apiUrl || !adminKey) {
  console.error('SUPABASE_URL · SUPABASE_SECRET_KEY 환경변수가 있어야 합니다.');
  process.exit(1);
}
const db = createClient(apiUrl, adminKey, { auth: { persistSession: false } });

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

/** 예전 게시판의 글 — 번호 · 제목 · 그림(원본 주소, 본문 순서). 세 번 받아도 실패한 번호는 unreadable 로 알린다 */
const readBoard = async (table, unreadable) => {
  const list = await fetchText(`${OLD_SITE}/bbs/board.php?bo_table=${table}`);
  const max = Math.max(...[...list.matchAll(/wr_id=(\d+)/g)].map(m => Number(m[1])));
  const posts = [];
  for (let id = 1; id <= max; id++) {
    if (id % 20 === 0) console.log(`… 예전 게시판 ${table} ${id}/${max}`);
    let html;
    try {
      html = await fetchText(`${OLD_SITE}/bbs/board.php?bo_table=${table}&wr_id=${id}`);
    } catch (e) {
      // 지운 글(번호 빈자리)은 4xx — 조용히 건너뛰고, 끊김 · 5xx 는 알린다
      if (!String(e?.message).includes('받지 못함(4')) unreadable.push(`${table} #${id}`);
      continue;
    }
    const title = /<title>([^<]*)/.exec(html)?.[1].split(' > ')[0].trim() ?? '';
    if (!title || title.includes('오류')) continue;
    posts.push({ id, title, images: originalImages(html) });
  }
  return posts;
};

/** 운영의 글 → 그 묶음의 그림 줄(순서대로) */
const readTargets = async menu => {
  const { data, error } =
    menu === 'bulletin'
      ? await db.from('bulletins').select('key:date, list:pages_list_id').is('deleted_at', null)
      : await db.from('albums').select('key:slug, list:images_list_id').is('deleted_at', null);
  if (error) throw new Error(error.message);
  const out = [];
  for (const row of data) {
    const files = await db
      .from('files')
      .select('id, path, kind, width, height, bytes, sort, variants')
      .eq('list_id', row.list)
      .eq('kind', 'IMAGE')
      .order('sort');
    if (files.error) throw new Error(files.error.message);
    out.push({ key: String(row.key), files: files.data });
  }
  return out;
};

const mb = n => `${(n / 1024 / 1024).toFixed(1)}MB`;
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupDir = join(homedir(), `sungbok-reimport-backup-${stamp}`);

const plan = []; // { menu, key, row, url }
const report = { unmatched: [], overlaps: [], unreadable: [], skipped: [], countMismatch: [] };
for (const menu of only ? [only] : ['bulletin', 'album']) {
  const targets = await readTargets(menu);
  const posts = await readBoard(BOARDS[menu], report.unreadable);
  const byKey = new Map(targets.map(t => [t.key, t]));
  const keys = targets.map(t => t.key);
  // 주보는 글 제목의 월 · 일로, 앨범은 글 번호(운영의 slug 가 예전 번호)로 잇는다. 두 글이 한 운영 글로 이어지면 둘 다 뺀다
  const { pairs, overlaps, unmatched } = pairPosts(posts, post =>
    menu === 'bulletin'
      ? dateForTitle(post.title, keys)
      : byKey.has(String(post.id))
        ? String(post.id)
        : null
  );
  report.overlaps.push(...overlaps.map(o => `${menu} ${o}`));
  report.unmatched.push(...unmatched.map(u => `${menu} ${u}`));
  console.log(`${menu}: 예전 글 ${posts.length} · 이은 글 ${pairs.length}`);
  for (const { key, post } of pairs) {
    const target = byKey.get(key);
    if (target.files.length !== post.images.length) {
      report.countMismatch.push(
        `${menu} ${key}: 운영 ${target.files.length}장 · 예전 ${post.images.length}장`
      );
      continue;
    }
    target.files.forEach((row, i) =>
      plan.push({ menu, key, post: `#${post.id} «${post.title}»`, row, url: post.images[i] })
    );
  }
}

// 원본을 받아 크기를 보고, 바꿀 만한 것만 만든다(돌려 보기에서도 만들어 용량을 잰다 — 올리지는 않는다)
const work = [];
let before = 0;
let after = 0;
console.log(`원본 받기 — ${plan.length}장`);
for (const [i, p] of plan.entries()) {
  if (i % 20 === 0) console.log(`… 원본 ${i}/${plan.length}`);
  try {
    const original = await fetchBytes(p.url);
    const meta = await sharp(original).rotate().metadata();
    const size = {
      width: meta.autoOrient?.width ?? meta.width,
      height: meta.autoOrient?.height ?? meta.height,
    };
    // 같은 그림인지(비율) — 관리자에서 순서를 바꿨으면 다른 사진이 그 줄에 들어가지 않게
    if (!sameShape(p.row, size)) {
      report.skipped.push(
        `${p.menu} ${p.key} ${p.row.sort}장: 모양이 다름(지금 ${p.row.width}×${p.row.height} · 원본 ${size.width}×${size.height})`
      );
      continue;
    }
    // 줄인 뒤 크기로 본다 — 다시 돌려도 이미 바꾼 그림을 또 바꾸지 않게
    const target = fitLongEdge(size.width, size.height, MAX_EDGE);
    if (!worthReplacing(p.row, target)) {
      report.skipped.push(
        `${p.menu} ${p.key} ${p.row.sort}장: 원본 ${size.width}px — 지금 ${p.row.width}px 와 비슷`
      );
      continue;
    }
    const body = await sharp(original)
      .rotate()
      .resize(target.width, target.height, { fit: 'fill' })
      .webp({ quality: QUALITY })
      .toBuffer();
    const variants = [];
    for (const t of variantTargets(target.width, target.height)) {
      variants.push({
        ...t,
        body: await sharp(original)
          .rotate()
          .resize(t.width, t.height, { fit: 'fill' })
          .webp({ quality: VARIANT_QUALITY })
          .toBuffer(),
      });
    }
    before += p.row.bytes ?? 0;
    after += body.length;
    work.push({ ...p, target, body, variants });
    console.log(
      `${p.menu} ${p.key} ${p.row.sort}장 ← ${p.post}: ${p.row.width}×${p.row.height} → ${target.width}×${target.height} (${mb(p.row.bytes ?? 0)} → ${mb(body.length)} + 폭별 ${variants.length})`
    );
  } catch (e) {
    report.skipped.push(
      `${p.menu} ${p.key} ${p.row.sort}장: ${e instanceof Error ? e.message : e}`
    );
  }
}

console.log(
  `\n바꿀 그림 ${work.length}장(원본 합계 ${mb(before)} → ${mb(after)}) · 건너뜀 ${report.skipped.length}장`
);
for (const [label, list] of [
  ['운영에 없는 글', report.unmatched],
  ['겹친 글(둘 다 뺌)', report.overlaps],
  ['받지 못한 글', report.unreadable],
  ['장수가 다른 글', report.countMismatch],
  ['건너뛴 그림', report.skipped],
]) {
  if (list.length) console.log(`${label} ${list.length}: ${list.join(' · ')}`);
}
if (!apply) {
  console.log('\n돌려 보기만 했습니다 — 바꾸려면 --apply');
  process.exit(0);
}

// 백업 — 바꿀 줄과 지금 파일(원본 + 폭별 파일 — 줄이 새 경로를 가리키면 예전 파일은 정리 작업이 지운다).
// 되돌리기: files 의 각 파일을 같은 경로로 다시 올리고(이름의 __ 는 /) rows.json 의 path · width · height · bytes · variants 로 줄을 되돌린다
mkdirSync(join(backupDir, 'files'), { recursive: true });
writeFileSync(
  join(backupDir, 'rows.json'),
  JSON.stringify(
    work.map(w => w.row),
    null,
    2
  )
);
const backupPaths = new Set(
  work.flatMap(w => [
    w.row.path,
    ...(Array.isArray(w.row.variants) ? w.row.variants.map(([, path]) => path) : []),
  ])
);
for (const path of backupPaths) {
  const { data, error } = await db.storage.from(BUCKET).download(path);
  if (error || !data) {
    console.error(`백업 실패: ${path} — ${error?.message} · 멈춥니다(아무것도 바꾸지 않았다)`);
    process.exit(1);
  }
  writeFileSync(
    join(backupDir, 'files', path.replaceAll('/', '__')),
    Buffer.from(await data.arrayBuffer())
  );
}
console.log(`백업: ${backupDir}`);

let done = 0;
let failed = 0;
for (const w of work) {
  try {
    const upload = async (path, body) => {
      const up = await db.storage
        .from(BUCKET)
        .upload(path, body, { contentType: 'image/webp', upsert: false });
      if (up.error) throw new Error(up.error.message);
    };
    const path = variantPath(w.row.path, uuidV7());
    await upload(path, w.body);
    const ladder = [];
    for (const v of w.variants) {
      const vp = variantPath(w.row.path, uuidV7());
      await upload(vp, v.body);
      ladder.push([v.width, vp]);
    }
    // 지금 경로 그대로일 때만 — 그사이 관리자에서 바꿨으면 건너뛴다(올린 새 파일은 가리키는 줄이 없어 정리 작업이 지운다)
    const { data, error } = await db
      .from('files')
      .update({
        path,
        width: w.target.width,
        height: w.target.height,
        bytes: w.body.length,
        variants: ladder,
      })
      .eq('id', w.row.id)
      .eq('path', w.row.path)
      .select('id');
    if (error) throw new Error(error.message);
    if (!data?.length) throw new Error('그사이 바뀌어 건너뜀');
    done += 1;
    if (done % 20 === 0) console.log(`… ${done}/${work.length}`);
  } catch (e) {
    failed += 1;
    console.error(
      `실패: ${w.menu} ${w.key} ${w.row.sort}장 — ${e instanceof Error ? e.message : e}`
    );
  }
}
console.log(`끝 — 바꾼 그림 ${done}장 · 실패 ${failed}장 · 백업 ${backupDir}`);
process.exit(failed > 0 ? 1 : 0);
