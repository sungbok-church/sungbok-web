// 예전 홈페이지(sungbok.or.kr, 작은 호스팅)에서 받기 — 일회 작업 스크립트들이 같이 쓴다(reimport-originals · import-missing-bulletins).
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
