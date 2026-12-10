// PDF 쪽 그림 만들기(Node) — 관리자 화면이 시트지 PDF 를 올릴 때 만드는 크기와 같다(PDF_PAGE_EDGE 2600).
// 스크립트들이 같이 쓴다(sync-old-site · rerender-sheet-pages).
// PDF.js(Node 판) — 한글 CMap · 기본 글꼴은 라이브러리 폴더의 것(없으면 한글이 빠진다), 그리기는 PDF.js 가 쓰는 @napi-rs/canvas.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const PAGE_EDGE = 2600; // PDF_PAGE_EDGE(관리자 화면)
export const MAX_PAGES = 60; // 관리자 화면이 PDF 에서 만드는 쪽 수 한도(MAX_RESOURCE_PAGES)

const require = createRequire(import.meta.url);
const pdfjsDir = dirname(require.resolve('pdfjs-dist/package.json'));
const pdfjs = await import(pathToFileURL(join(pdfjsDir, 'legacy/build/pdf.mjs')).href);
const { createCanvas } = await import(
  pathToFileURL(require.resolve('@napi-rs/canvas', { paths: [pdfjsDir] })).href
);

/** 여는 일(loading task) — 다 쓰면 task.destroy() 로 닫는다(6.x 의 문서에는 destroy 가 없다) */
export const openPdf = bytes =>
  pdfjs.getDocument({
    data: new Uint8Array(bytes),
    cMapUrl: `${join(pdfjsDir, 'cmaps')}/`,
    cMapPacked: true,
    standardFontDataUrl: `${join(pdfjsDir, 'standard_fonts')}/`,
    wasmUrl: `${join(pdfjsDir, 'wasm')}/`,
  });

/** 한 쪽을 긴 변 PAGE_EDGE 로 — 흰 바탕(투명한 곳이 검게 되지 않게), PNG 로 */
export const renderPage = async (doc, n) => {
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

/** 한 쪽의 글(조각을 «|» 로 이음) — 날짜 · 본문 구절 찾기용 */
export const pageText = async (doc, n) => {
  const page = await doc.getPage(n);
  const content = await page.getTextContent();
  page.cleanup();
  return content.items.map(i => i.str).join('|');
};
