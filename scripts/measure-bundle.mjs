// pnpm measure:bundle — 운영 빌드(pnpm build) 뒤 대표 화면마다 브라우저가 처음 받는 JS · CSS 크기를 표로 찍는다.
// 최적화 전후 비교용(.md/specs/2026-12-02-optimize-refactor-plan.md). Next 16 빌드 출력은 크기를 보여 주지 않는다.
//
// 계산: 화면의 client-reference-manifest 에서 ① 공통 실행 파일(build-manifest 의 rootMainFiles)
//   ② 조상 레이아웃들의 entryJSFiles ③ 그 화면의 클라이언트 부품 청크(async 아닌 것)를 합친다.
//   공개 정적 페이지의 HTML <script> 목록과 똑같이 나오는 것을 확인했다(2026-12-02).
//   noModule 폴리필(옛 브라우저 전용)은 뺀다. 늦게 불러오는 청크(next/dynamic · import())는 들어가지 않는다.
// 옵션: --json 이면 표 대신 JSON.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { gzipSync } from 'node:zlib';

const NEXT = path.resolve('.next');
const APP = path.join(NEXT, 'server/app');

const ROUTES = [
  ['홈', '(site)'],
  ['소개 > 연혁', '(site)/about/history'],
  ['소개 > 담임목사', '(site)/about/pastor'],
  ['소개 > 섬기는 이들', '(site)/about/staff'],
  ['예배 > 주일예배', '(site)/worship/sunday'],
  ['예배 > 주일예배 한 편', '(site)/worship/sunday/[videoId]'],
  ['소식 > 주보', '(site)/news/bulletin'],
  ['소식 > 교회앨범', '(site)/news/album'],
  ['소식 > 앨범 한 편', '(site)/news/album/[id]'],
  ['다음세대 > 부서', '(site)/next-generation/elementary'],
  ['자료실 > 주일설교', '(site)/resources/sunday-sermon'],
  ['찾아오시는 길', '(site)/location'],
  ['관리자 로그인', 'admin/login'],
  ['관리자 대시보드', 'admin/(panel)'],
  ['관리자 주보 목록', 'admin/(panel)/bulletin'],
  ['관리자 주보 수정', 'admin/(panel)/bulletin/[id]/edit'],
  ['관리자 부서 수정', 'admin/(panel)/departments/[slug]/edit'],
  ['관리자 사용자 목록', 'admin/(panel)/users'],
];

if (!existsSync(path.join(NEXT, 'build-manifest.json'))) {
  console.error('운영 빌드가 없습니다 — pnpm build 먼저');
  process.exit(1);
}
const buildManifest = JSON.parse(readFileSync(path.join(NEXT, 'build-manifest.json'), 'utf8'));
const polyfills = new Set(buildManifest.polyfillFiles);

const sizeCache = new Map();
const sizeOf = rel => {
  if (!sizeCache.has(rel)) {
    const buf = readFileSync(path.join(NEXT, rel));
    sizeCache.set(rel, { raw: buf.length, gzip: gzipSync(buf).length });
  }
  return sizeCache.get(rel);
};
const sum = files =>
  [...files].reduce(
    (acc, f) => {
      const s = sizeOf(f);
      return { raw: acc.raw + s.raw, gzip: acc.gzip + s.gzip, count: acc.count + 1 };
    },
    { raw: 0, gzip: 0, count: 0 }
  );

const readManifest = dir => {
  const file = path.join(APP, dir, 'page_client-reference-manifest.js');
  if (!existsSync(file)) return null;
  const ctx = {};
  ctx.globalThis = ctx;
  vm.runInNewContext(readFileSync(file, 'utf8'), ctx);
  return Object.values(ctx.__RSC_MANIFEST)[0];
};

/** '' · 'admin' · 'admin/(panel)' … — 이 화면을 감싸는 레이아웃 폴더들 */
const ancestors = dir => {
  const segs = dir.split('/');
  return ['', ...segs.map((_, i) => segs.slice(0, i + 1).join('/'))];
};
const entryKey = (dir, kind) => `[project]/src/app/${dir ? `${dir}/` : ''}${kind}`;
const strip = p => p.replace(/^\/_next\//, '');

const measure = dir => {
  const m = readManifest(dir);
  if (!m) return null;
  const js = new Set(buildManifest.rootMainFiles);
  const css = new Set();
  for (const a of ancestors(dir)) {
    for (const f of m.entryJSFiles[entryKey(a, 'layout')] ?? []) js.add(f);
    for (const c of m.entryCSSFiles[entryKey(a, 'layout')] ?? []) css.add(c.path);
  }
  for (const c of m.entryCSSFiles[entryKey(dir, 'page')] ?? []) css.add(c.path);
  for (const mod of Object.values(m.clientModules))
    if (!mod.async) for (const ch of mod.chunks) js.add(strip(ch));
  for (const p of polyfills) js.delete(p);
  return { js: sum(js), css: sum(css) };
};

const rows = ROUTES.map(([label, dir]) => ({ label, dir, ...measure(dir) }));

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(rows, null, 2));
} else {
  const kb = n => `${(n / 1024).toFixed(0)}KB`.padStart(7);
  // 한글은 터미널에서 두 칸 — 칸을 맞추려고 폭을 세어 채운다
  const width = t => [...t].reduce((w, ch) => w + (/[\u1100-\uffdc]/.test(ch) ? 2 : 1), 0);
  const pad = (t, n) => t + ' '.repeat(Math.max(0, n - width(t)));
  console.log(pad('화면', 24), ' JS raw', '  JS gz', '청크', ' CSS gz');
  for (const r of rows) {
    if (!r.js) {
      console.log(pad(r.label, 24), '(빌드에 없음)', r.dir);
      continue;
    }
    console.log(
      pad(r.label, 24),
      kb(r.js.raw),
      kb(r.js.gzip),
      String(r.js.count).padStart(4),
      kb(r.css.gzip)
    );
  }
}
