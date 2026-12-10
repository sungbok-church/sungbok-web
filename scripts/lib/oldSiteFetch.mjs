// 예전 홈페이지(sungbok.or.kr, 작은 호스팅)에서 받기 — 스크립트들이 같이 쓴다(sync-old-site · import-missing-bulletins · reimport-originals).
// 연달아 받으면 연결을 끊으므로 요청 사이를 띄우고, 끊김 · 5xx 는 기다렸다 세 번까지 다시 받는다. 4xx 는 다시 받아도 같다.

const UA = { 'User-Agent': 'Mozilla/5.0 (sungbok-web reimport)' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

export const fetchOk = async url => {
  for (let attempt = 1; ; attempt++) {
    await sleep(200);
    let r;
    try {
      // 응답 없이 걸리면 30초에 끊는다(시간 제한이 없으면 작업 전체가 멈춘다)
      r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30_000) });
    } catch (e) {
      if (attempt >= 3) throw e;
      await sleep(2000 * attempt);
      continue;
    }
    if (r.ok) return r;
    if (r.status < 500 || attempt >= 3) throw new Error(`받지 못함(${r.status})`);
    await sleep(2000 * attempt);
  }
};
export const fetchText = async url => (await fetchOk(url)).text();
export const fetchBytes = async url => Buffer.from(await (await fetchOk(url)).arrayBuffer());

/**
 * 첨부 파일 받기 — 그누보드는 글 화면을 연 세션(쿠키)으로만 내어 준다(없으면 «잘못된 접근입니다» HTML).
 * 글 화면을 열어 쿠키를 받은 뒤 그 쿠키 · 글 주소(Referer)로 받는다. HTML 이 오면 받지 못한 것으로 본다.
 */
export const fetchAttachment = async (postUrl, fileUrl) => {
  const view = await fetchOk(postUrl);
  const cookie = view.headers
    .getSetCookie()
    .map(c => c.split(';')[0])
    .join('; ');
  await view.arrayBuffer();
  await sleep(200);
  const r = await fetch(fileUrl, {
    headers: { ...UA, Cookie: cookie, Referer: postUrl },
    signal: AbortSignal.timeout(60_000),
  });
  if (!r.ok) throw new Error(`첨부를 받지 못함(${r.status})`);
  const bytes = Buffer.from(await r.arrayBuffer());
  if (/text\/html/.test(r.headers.get('content-type') ?? ''))
    throw new Error('첨부 대신 오류 화면이 옴');
  return bytes;
};
