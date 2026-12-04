#!/usr/bin/env node
// 설교 시트지의 쪽 그림을 Storage 의 원본 PDF 로 다시 그리는 일회 작업(2026-12-04 사용자 — 화질 계획 B3).
// 지금 쪽 그림은 긴 변 1700(폭 1200)이라 «크게 보기» 에서 확대하면 글자가 흐리다. 관리자 화면이 이제 PDF 를 올릴 때 만드는
// 크기(PDF_PAGE_EDGE 2600 · WebP 90% + 폭별 파일 640 · 960 · 1280 · 1920)로 다시 만든다.
//
//   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/rerender-sheet-pages.mjs           # 돌려 보기만
//   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/rerender-sheet-pages.mjs --apply   # 바꾼다
//
// 대상: 원본이 PDF 인 시트지(휴지통 제외). 쪽 그림 수가 PDF 의 쪽 수(60 쪽까지)와 같을 때만 — 다르면 관리자가 쪽을 따로
// 골랐거나 옮긴 자료라 건너뛴다. 쪽마다 모양(비율)이 같고 새 그림이 15% 넘게 클 때만 바꾼다(다시 돌려도 또 바꾸지 않는다).
// 바꾸기 전 줄과 지금 파일(원본 + 폭별 파일)을 ~/sungbok-rerender-backup-<시각> 에 남기고, 줄은 «지금 경로 그대로일 때만»
// 바꾼다 — scripts/reimport-originals.mjs 와 같은 방식(.md/specs/2026-12-03-image-quality-plan.md B).
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';

import { variantPath, variantTargets } from './lib/backfillVariants.mjs';
import { sameShape, worthReplacing } from './lib/reimportOriginals.mjs';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const BUCKET = 'media';
const PAGE_EDGE = 2600; // PDF_PAGE_EDGE(관리자 화면)
const MAX_PAGES = 60; // 관리자 화면이 PDF 에서 만드는 쪽 수 한도(MAX_RESOURCE_PAGES)
const QUALITY = 90; // ZOOM_IMAGE_LIMITS.quality
const VARIANT_QUALITY = 85; // IMAGE_QUALITY

const apiUrl = process.env.SUPABASE_URL;
const adminKey = process.env.SUPABASE_SECRET_KEY;
if (!apiUrl || !adminKey) {
  console.error('SUPABASE_URL · SUPABASE_SECRET_KEY 환경변수가 있어야 합니다.');
  process.exit(1);
}
const db = createClient(apiUrl, adminKey, { auth: { persistSession: false } });

// PDF.js(Node 판) — 한글 CMap · 기본 글꼴은 라이브러리 폴더의 것(없으면 한글이 빠진다), 그리기는 PDF.js 가 쓰는 @napi-rs/canvas
const require = createRequire(import.meta.url);
const pdfjsDir = dirname(require.resolve('pdfjs-dist/package.json'));
const pdfjs = await import(pathToFileURL(join(pdfjsDir, 'legacy/build/pdf.mjs')).href);
const { createCanvas } = await import(
  pathToFileURL(require.resolve('@napi-rs/canvas', { paths: [pdfjsDir] })).href
);
// 여는 일(loading task) — 다 쓰면 task.destroy() 로 닫는다(6.x 의 문서에는 destroy 가 없다)
const openPdf = bytes =>
  pdfjs.getDocument({
    data: new Uint8Array(bytes),
    cMapUrl: `${join(pdfjsDir, 'cmaps')}/`,
    cMapPacked: true,
    standardFontDataUrl: `${join(pdfjsDir, 'standard_fonts')}/`,
    wasmUrl: `${join(pdfjsDir, 'wasm')}/`,
  });

/** 한 쪽을 긴 변 PAGE_EDGE 로 — 흰 바탕(투명한 곳이 검게 되지 않게), PNG 로 */
const renderPage = async (doc, n) => {
  const page = await doc.getPage(n);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: PAGE_EDGE / Math.max(base.width, base.height) });
  const canvas = createCanvas(Math.round(viewport.width), Math.round(viewport.height));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, canvas, viewport }).promise;
  page.cleanup();
  return { width: canvas.width, height: canvas.height, png: canvas.toBuffer('image/png') };
};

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
const mb = n => `${(n / 1024 / 1024).toFixed(1)}MB`;

// 대상 — 원본(PDF)과 쪽 그림 줄
const { data: resources, error } = await db
  .from('resources')
  .select(
    'slug, title, file:file_lists!resources_file_list_id_fkey(files(path, kind, sort)), pages:file_lists!resources_pages_list_id_fkey(files(id, path, kind, width, height, bytes, sort, variants))'
  )
  .is('deleted_at', null)
  .order('slug');
if (error) throw new Error(error.message);

const work = [];
const report = { skipped: [], countMismatch: [], failed: [] };
let before = 0;
let after = 0;
for (const r of resources) {
  const pdf = (r.file?.files ?? []).sort((a, b) => a.sort - b.sort)[0];
  if (pdf?.kind !== 'PDF') continue;
  const rows = (r.pages?.files ?? [])
    .filter(f => f.kind === 'IMAGE')
    .sort((a, b) => a.sort - b.sort);
  try {
    const { data: blob, error: dlErr } = await db.storage.from(BUCKET).download(pdf.path);
    if (dlErr || !blob) throw new Error(dlErr?.message ?? 'PDF 를 받지 못함');
    const task = openPdf(await blob.arrayBuffer());
    const doc = await task.promise;
    const expected = Math.min(doc.numPages, MAX_PAGES);
    if (rows.length !== expected) {
      report.countMismatch.push(`${r.slug}: 쪽 그림 ${rows.length}장 · PDF ${doc.numPages}쪽`);
      await task.destroy();
      continue;
    }
    for (const [i, row] of rows.entries()) {
      const page = await renderPage(doc, i + 1);
      if (!sameShape(row, page)) {
        report.skipped.push(
          `${r.slug} ${i + 1}쪽: 모양이 다름(지금 ${row.width}×${row.height} · PDF ${page.width}×${page.height})`
        );
        continue;
      }
      if (!worthReplacing(row, page)) {
        report.skipped.push(`${r.slug} ${i + 1}쪽: 지금 ${row.width}px 와 비슷`);
        continue;
      }
      const body = await sharp(page.png).webp({ quality: QUALITY }).toBuffer();
      const variants = [];
      for (const t of variantTargets(page.width, page.height))
        variants.push({
          ...t,
          body: await sharp(page.png)
            .resize(t.width, t.height, { fit: 'fill' })
            .webp({ quality: VARIANT_QUALITY })
            .toBuffer(),
        });
      before += row.bytes ?? 0;
      after += body.length;
      work.push({
        slug: r.slug,
        n: i + 1,
        row,
        target: { width: page.width, height: page.height },
        body,
        variants,
      });
      console.log(
        `${r.slug} ${i + 1}쪽 «${r.title}»: ${row.width}×${row.height} → ${page.width}×${page.height} (${mb(row.bytes ?? 0)} → ${mb(body.length)} + 폭별 ${variants.length})`
      );
    }
    await task.destroy();
  } catch (e) {
    report.failed.push(`${r.slug}: ${e instanceof Error ? e.message : e}`);
  }
}

console.log(
  `\n바꿀 쪽 그림 ${work.length}장(합계 ${mb(before)} → ${mb(after)}) · 건너뜀 ${report.skipped.length}장`
);
for (const [label, list] of [
  ['쪽 수가 다른 자료', report.countMismatch],
  ['건너뛴 쪽', report.skipped],
  ['읽지 못한 자료', report.failed],
]) {
  if (list.length) console.log(`${label} ${list.length}: ${list.join(' · ')}`);
}
if (!apply) {
  console.log('\n돌려 보기만 했습니다 — 바꾸려면 --apply');
  process.exit(0);
}

// 백업 — 바꿀 줄과 지금 파일(원본 + 폭별 파일 — 줄이 새 경로를 가리키면 예전 파일은 정리 작업이 지운다).
// 되돌리기: files 의 각 파일을 같은 경로로 다시 올리고(이름의 __ 는 /) rows.json 의 path · width · height · bytes · variants 로 줄을 되돌린다
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupDir = join(homedir(), `sungbok-rerender-backup-${stamp}`);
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
  const { data, error: e } = await db.storage.from(BUCKET).download(path);
  if (e || !data) {
    console.error(`백업 실패: ${path} — ${e?.message} · 멈춥니다(아무것도 바꾸지 않았다)`);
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
    const { data, error: e } = await db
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
    if (e) throw new Error(e.message);
    if (!data?.length) throw new Error('그사이 바뀌어 건너뜀');
    done += 1;
    if (done % 20 === 0) console.log(`… ${done}/${work.length}`);
  } catch (e) {
    failed += 1;
    console.error(`실패: ${w.slug} ${w.n}쪽 — ${e instanceof Error ? e.message : e}`);
  }
}
console.log(`끝 — 바꾼 쪽 그림 ${done}장 · 실패 ${failed}장 · 백업 ${backupDir}`);
process.exit(failed > 0 ? 1 : 0);
