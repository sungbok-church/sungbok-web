#!/usr/bin/env node
// 예전 홈페이지(sungbok.or.kr)에만 있는 주보를 운영으로 옮기는 일회 작업(2026-12-04 사용자 — 11/22 · 11/29, 교회가 아직
// 예전 홈페이지에 올리고 있다). 관리자 화면의 «새 주보» 와 같은 모양으로 넣는다 — 그림은 확대해서 읽는 그림의 한도(긴 변 3000 ·
// WebP 90%) + 폭별 파일(640 · 960 · 1280 · 1920, 85%), 새 묶음 → 파일 줄(순서 1 부터) → 주보 줄(공개).
//
//   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/import-missing-bulletins.mjs --dates=2026-11-22,2026-11-29          # 돌려 보기만
//   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/import-missing-bulletins.mjs --dates=2026-11-22,2026-11-29 --apply  # 넣는다
//   [--posts=107,108]  예전 글번호(scripts/sync-old-site.mjs 가 넘긴다) — 없으면 게시판 목록 첫 쪽(최근 글)에서 찾는다
//
// 이미 있는 날짜는 건너뛴다(다시 돌려도 같다). 한 호의 그림을 모두 올린 뒤에 줄을 넣고, 줄을 넣다 실패하면 그 호의 묶음을 지운다
// (올린 파일은 가리키는 줄이 없어 정리 작업이 8일 뒤 지운다).
import { randomBytes } from 'node:crypto';

import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';

import { variantTargets } from './lib/backfillVariants.mjs';
import { fetchBytes, fetchText } from './lib/oldSiteFetch.mjs';
import { dateForTitle, fitLongEdge, originalImages } from './lib/reimportOriginals.mjs';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const dates = (args.find(a => a.startsWith('--dates='))?.slice('--dates='.length) ?? '')
  .split(',')
  .filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d));
if (dates.length === 0) {
  console.error('--dates=YYYY-MM-DD[,…] 가 있어야 합니다.');
  process.exit(1);
}
const BUCKET = 'media';
const MAX_EDGE = 3000; // ZOOM_IMAGE_LIMITS.maxEdge
const QUALITY = 90; // ZOOM_IMAGE_LIMITS.quality
const VARIANT_QUALITY = 85; // IMAGE_QUALITY
const OLD_SITE = 'http://sungbok.or.kr';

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

// 이미 있는 날짜는 뺀다
const { data: existing, error: exErr } = await db
  .from('bulletins')
  .select('date')
  .in('date', dates)
  .is('deleted_at', null);
if (exErr) throw new Error(exErr.message);
const have = new Set(existing.map(r => r.date));
const todo = dates.filter(d => !have.has(d));
if (have.size) console.log(`이미 있음: ${[...have].join(' · ')}`);
if (todo.length === 0) process.exit(0);

// 예전 게시판의 글에서 제목 «M월 D일 주보» 로 찾는다 — 넘겨받은 글번호(--posts), 없으면 목록 첫 쪽(최근 글)
const posts = (args.find(a => a.startsWith('--posts='))?.slice('--posts='.length) ?? '')
  .split(',')
  .filter(n => /^\d+$/.test(n))
  .map(Number);
const ids = posts.length
  ? posts
  : [
      ...new Set(
        [
          ...(await fetchText(`${OLD_SITE}/bbs/board.php?bo_table=0402`)).matchAll(/wr_id=(\d+)/g),
        ].map(m => Number(m[1]))
      ),
    ];
const found = new Map();
for (const id of ids) {
  const html = await fetchText(`${OLD_SITE}/bbs/board.php?bo_table=0402&wr_id=${id}`).catch(
    () => ''
  );
  const title = /<title>([^<]*)/.exec(html)?.[1].split(' > ')[0].trim() ?? '';
  const date = dateForTitle(title, todo);
  if (!date) continue;
  if (found.has(date)) {
    console.error(
      `${date} 로 이어지는 글이 둘 이상입니다(#${found.get(date).id} · #${id}) — 멈춥니다`
    );
    process.exit(1);
  }
  found.set(date, { id, title, images: originalImages(html) });
}

const { data: menu, error: menuErr } = await db
  .from('menus')
  .select('id')
  .eq('key', 'bulletin')
  .eq('area', 'ADMIN')
  .single();
if (menuErr) throw new Error(menuErr.message);

let failed = 0;
for (const date of todo) {
  const post = found.get(date);
  if (!post || post.images.length === 0) {
    console.error(`${date}: 예전 홈페이지에서 글 · 그림을 찾지 못함`);
    failed += 1;
    continue;
  }
  // 그림을 받아 만든다 — 받다 끊기면 이 호만 실패로 두고 다음 호로(다시 돌리면 넣은 호는 건너뛴다)
  const pages = [];
  try {
    for (const url of post.images) {
      const original = await fetchBytes(url);
      const meta = await sharp(original).rotate().metadata();
      const size = fitLongEdge(
        meta.autoOrient?.width ?? meta.width,
        meta.autoOrient?.height ?? meta.height,
        MAX_EDGE
      );
      const make = (w, h, q) =>
        sharp(original).rotate().resize(w, h, { fit: 'fill' }).webp({ quality: q }).toBuffer();
      const body = await make(size.width, size.height, QUALITY);
      const variants = [];
      for (const t of variantTargets(size.width, size.height))
        variants.push({ ...t, body: await make(t.width, t.height, VARIANT_QUALITY) });
      pages.push({ name: decodeURIComponent(url.split('/').pop()), size, body, variants });
    }
  } catch (e) {
    failed += 1;
    console.error(`${date}: 그림을 받지 못함 — ${e instanceof Error ? e.message : e}`);
    continue;
  }
  console.log(
    `${date} ← #${post.id} «${post.title}»: ${pages.length}장 (${pages.map(p => `${p.size.width}×${p.size.height}`).join(', ')})`
  );
  if (!apply) continue;

  const listId = uuidV7();
  try {
    const up = await db.from('file_lists').insert({ id: listId, menu_id: menu.id });
    if (up.error) throw new Error(up.error.message);
    const rows = [];
    for (const [i, p] of pages.entries()) {
      const put = async body => {
        const path = `bulletin/${listId}/${uuidV7()}.webp`;
        const r = await db.storage
          .from(BUCKET)
          .upload(path, body, { contentType: 'image/webp', upsert: false });
        if (r.error) throw new Error(r.error.message);
        return path;
      };
      const path = await put(p.body);
      const ladder = [];
      for (const v of p.variants) ladder.push([v.width, await put(v.body)]);
      rows.push({
        list_id: listId,
        sort: i + 1,
        bucket: BUCKET,
        path,
        kind: 'IMAGE',
        width: p.size.width,
        height: p.size.height,
        bytes: p.body.length,
        original_name: p.name,
        alt: null,
        variants: ladder,
      });
    }
    const f = await db.from('files').insert(rows);
    if (f.error) throw new Error(f.error.message);
    const b = await db
      .from('bulletins')
      .insert({ id: uuidV7(), date, pages_list_id: listId, status: 'PUBLISHED' });
    if (b.error) throw new Error(b.error.message);
    console.log(`${date}: 넣었습니다(공개)`);
  } catch (e) {
    failed += 1;
    console.error(`${date}: 실패 — ${e instanceof Error ? e.message : e}`);
    // 묶음만 지운다(파일 줄은 따라 지워진다 — on delete cascade). 주보 줄이 이미 이 묶음을 가리키면(넣기는 됐는데 응답이
    // 끊김) 외래키가 지우기를 막아 그대로 남는다 — 빈 공개 주보가 생기지 않게 파일 줄을 따로 지우지 않는다
    const del = await db.from('file_lists').delete().eq('id', listId);
    console.error(
      del.error
        ? `${date}: 묶음을 지우지 못함(${del.error.message}) — 관리자에서 그 호를 확인하세요`
        : `${date}: 묶음을 지웠습니다`
    );
  }
}
if (!apply) console.log('\n돌려 보기만 했습니다 — 넣으려면 --apply');
process.exit(failed > 0 ? 1 : 0);
