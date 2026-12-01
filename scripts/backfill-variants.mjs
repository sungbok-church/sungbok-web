#!/usr/bin/env node
// 이미 올린 주보 · 앨범 그림에 폭별 파일(640 · 960 · 1280 · 1920 WebP)을 덧붙이는 일회 작업(2026-12-01 사용자).
// 2026-12-01 부터는 관리자 화면이 올릴 때 만든다 — 그 전에 올린 그림만 대상이다. 원본은 건드리지 않는다.
//
//   node scripts/backfill-variants.mjs                 # 로컬(pnpm db:start) — 돌려 보기만(몇 장 · 원본 용량)
//   node scripts/backfill-variants.mjs --apply         # 로컬에 만든다
//   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/backfill-variants.mjs --prod [--apply]
//                                                      # 운영 — 값은 환경변수로만 받는다(화면에 찍지 않는다)
//
// 하는 일: files 에서 대상(scripts/lib/backfillVariants.mjs 의 needsVariants)을 골라, 원본을 받아 sharp 로 줄이고(올릴 때와 같은
// 품질 0.85), 같은 묶음 폴더에 새 파일 id 로 올린 뒤 그 줄의 variants 에 [[폭, 경로], …] 를 적는다. 한 장씩 — 하나가 실패해도
// 나머지는 계속하고, 끝에 실패를 센다. 이미 variants 가 있는 줄은 건너뛰므로 여러 번 돌려도 같다(중간에 멈춰도 다시 돌리면 된다).
// 폭별 파일은 files.variants 가 가리키므로 저장소 정리 작업이 지우지 않는다(원본과 같이 산다).
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';

import {
  BACKFILL_MENUS,
  needsVariants,
  variantPath,
  variantTargets,
} from './lib/backfillVariants.mjs';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const prod = args.includes('--prod');
const QUALITY = 85; // 관리자 화면의 IMAGE_QUALITY(0.85)와 같다
const BUCKET = 'media';

// 주소 · 관리 키 — 운영은 환경변수, 로컬은 CLI(운영 값이 섞이지 않게 로컬은 환경변수를 보지 않는다)
let apiUrl;
let adminKey;
if (prod) {
  apiUrl = process.env.SUPABASE_URL;
  adminKey = process.env.SUPABASE_SECRET_KEY;
  if (!apiUrl || !adminKey) {
    console.error('운영은 SUPABASE_URL · SUPABASE_SECRET_KEY 환경변수가 있어야 합니다.');
    process.exit(1);
  }
} else {
  const status = execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'env'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const read = name => status.match(new RegExp(`^${name}="?([^"\\n]*)"?$`, 'm'))?.[1];
  apiUrl = read('API_URL');
  adminKey = read('SECRET_KEY') ?? read('SERVICE_ROLE_KEY');
  if (!apiUrl || !adminKey) {
    console.error('로컬 Supabase 가 켜져 있지 않습니다 — pnpm db:start');
    process.exit(1);
  }
  const { hostname } = new URL(apiUrl);
  if (hostname !== '127.0.0.1' && hostname !== 'localhost') {
    console.error(`로컬 주소가 아닙니다(${hostname}) — 운영은 --prod`);
    process.exit(1);
  }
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

// 대상 줄 — 메뉴 폴더로 고르고(주보 · 앨범), 나머지 조건은 needsVariants 가 본다. 나눠 읽는다
const rows = [];
for (const menu of BACKFILL_MENUS) {
  // 서버가 한 번에 주는 줄 수(max_rows)가 1000 보다 작아도 끝까지 — 받은 만큼 넘기고, 빈 쪽에서 멈춘다
  for (let from = 0; ;) {
    const { data, error } = await db
      .from('files')
      .select('id, path, kind, width, height, bytes, variants')
      .eq('bucket', BUCKET)
      .like('path', `${menu}/%`)
      .order('id')
      .range(from, from + 999);
    if (error) {
      console.error(`파일 목록을 읽지 못했습니다: ${error.message}`);
      process.exit(1);
    }
    if (data.length === 0) break;
    rows.push(...data);
    from += data.length;
  }
}
const targets = rows.filter(needsVariants);
const originalBytes = targets.reduce((n, r) => n + (r.bytes ?? 0), 0);
const mb = n => `${(n / 1024 / 1024).toFixed(1)}MB`;
console.log(
  `${prod ? '운영' : '로컬'} — 주보 · 앨범 그림 ${rows.length}장 중 폭별 파일이 없는 그림 ${targets.length}장(원본 ${mb(originalBytes)})`
);
if (!apply) {
  console.log('돌려 보기만 했습니다 — 만들려면 --apply');
  process.exit(0);
}

// 그 줄의 variants 에 적는다 — 그사이 다른 곳이 적었으면 덮지 않는다(비었을 때만: null 또는 []). 고친 줄이 없으면 실패
// (그 사이 지워진 묶음 등 — 올린 폭별 파일은 가리키는 줄이 없어 저장소 정리 작업이 8일 뒤 지운다)
const writeLadder = async (row, ladder) => {
  const { data, error } = await db
    .from('files')
    .update({ variants: ladder })
    .eq('id', row.id)
    .or('variants.is.null,variants.eq.[]')
    .select('id');
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) throw new Error('고칠 줄이 없습니다(그사이 바뀜)');
};

let done = 0;
let failed = 0;
let addedBytes = 0;
// 같은 원본(복제한 글 · 고친 글이 앞 묶음의 파일을 그대로 가리킨다)은 폭별 파일을 한 벌만 만들어 함께 쓴다
const made = new Map();
for (const row of targets) {
  try {
    const shared = made.get(row.path);
    if (shared) {
      await writeLadder(row, shared);
      done += 1;
      continue;
    }
    const { data: blob, error } = await db.storage.from(BUCKET).download(row.path);
    if (error || !blob) throw new Error(error?.message ?? '받지 못함');
    const original = Buffer.from(await blob.arrayBuffer());
    const ladder = [];
    for (const t of variantTargets(row.width, row.height)) {
      const body = await sharp(original)
        .rotate()
        .resize(t.width, t.height, { fit: 'fill' })
        .webp({ quality: QUALITY })
        .toBuffer();
      const path = variantPath(row.path, uuidV7());
      const up = await db.storage
        .from(BUCKET)
        .upload(path, body, { contentType: 'image/webp', upsert: false });
      if (up.error) throw new Error(up.error.message);
      ladder.push([t.width, path]);
      addedBytes += body.length;
    }
    made.set(row.path, ladder);
    await writeLadder(row, ladder);
    done += 1;
    if (done % 20 === 0) console.log(`… ${done}/${targets.length}`);
  } catch (e) {
    failed += 1;
    console.error(`실패: ${row.path} — ${e instanceof Error ? e.message : e}`);
  }
}
console.log(`끝 — 만든 그림 ${done}장 · 실패 ${failed}장 · 더한 용량 ${mb(addedBytes)}`);
process.exit(failed > 0 ? 1 : 0);
