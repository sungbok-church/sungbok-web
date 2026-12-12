/**
 * 예전 HTML 이 지워진 CSS 를 불러 글자만 세로로 늘어선 화면을 한 번 새로고침해 되살린다.
 *
 * 왜: CSS 파일 이름은 배포마다 바뀌고(내용 해시), 운영 주소는 마지막 배포의 파일만 준다. 휴대폰 브라우저가 며칠 묵은 탭을
 * 되살리거나 뒤로 가기를 할 때 서버에 묻지 않고 저장해 둔 예전 HTML 을 쓰면, 그 HTML 이 부르는 예전 CSS 가 404 다
 * (2026-12-12 피드백 — 새로고침하면 정상). Next 는 링크 이동 때만 배포가 다른지 보고 새로 받으며, 처음 열 때 CSS 가
 * 실패한 것은 처리하지 않는다. Vercel 의 Skew Protection 은 Pro 요금제 이상이고 예전 파일을 12시간만 준다.
 *
 * 어떻게: 버전을 비교하지 않고 «사이트 CSS 를 못 받았다» 는 사실만 본다 — 새로고침은 서버에 다시 물어 지금 배포의 HTML 을
 * 받는다. 이 함수는 defer 스크립트로 돈다(/stale-css-reload.js). defer 스크립트는 앞선 <head> 의 스타일시트가 끝날
 * (받거나 실패할) 때까지 기다린다. 404 여도 Chrome · WebKit 은 sheet 를 만들고 규칙만 0 으로 둔다(2026-12-12 두 브라우저로
 * 확인) — 그래서 규칙이 없는 것을 찾고, 그 주소를 서버에 한 번 물어(HEAD) 정말 없을 때만 새로고침한다(내용이 빈 CSS 를
 * 실패로 보지 않게 · 인터넷이 끊긴 때는 새로고침이 소용없으니 두고 본다). 같은 탭에서 windowMs 안에 두 번은 하지 않는다 —
 * 배포 자체가 깨졌을 때 무한 새로고침을 막는다. 기록할 곳(sessionStorage)이 없으면 막을 수 없으니 하지 않는다.
 *
 * 브라우저에 글자로 실리므로(staleStylesheetReloadScript) 함수 안에서 바깥 이름을 쓰지 않는다 — 필요한 값은 인자로 받는다.
 */
export function reloadOnStaleStylesheet(
  win: {
    document: { querySelectorAll: (selector: string) => ArrayLike<StylesheetLink> };
    sessionStorage: Pick<Storage, 'getItem' | 'setItem'>;
    location: { reload: () => void };
    fetch: (href: string, init: RequestInit) => Promise<{ ok: boolean }>;
  },
  now: number,
  key: string,
  windowMs: number
): Promise<void> {
  const empty: string[] = [];
  Array.from(win.document.querySelectorAll('link[rel="stylesheet"]')).forEach(link => {
    const href = link.getAttribute('href') ?? '';
    if (!href.startsWith('/_next/static/')) return;
    // Firefox 는 아직 받는 중인 sheet 의 cssRules 를 읽으면 던진다 — 규칙을 모르는 것으로 보고 서버 확인(HEAD)에 맡긴다
    let rules = 0;
    try {
      rules = link.sheet ? link.sheet.cssRules.length : 0;
    } catch {
      rules = 0;
    }
    if (rules === 0) empty.push(href);
  });
  if (empty.length === 0) return Promise.resolve();
  return Promise.all(
    empty.map(href =>
      win.fetch(href, { method: 'HEAD', cache: 'no-store' }).then(
        res => !res.ok,
        () => false
      )
    )
  ).then(missing => {
    if (!missing.includes(true)) return;
    try {
      const last = Number(win.sessionStorage.getItem(key));
      if (last && now - last < windowMs) return;
      win.sessionStorage.setItem(key, String(now));
    } catch {
      return;
    }
    win.location.reload();
  });
}

type StylesheetLink = {
  getAttribute: (name: string) => string | null;
  sheet: { cssRules: { length: number } } | null;
};

export const RELOAD_KEY = 'stale-css-reload-at';
/** 같은 탭에서 다시 새로고침하기까지 — 방금 한 새로고침에도 실패하면(배포가 깨짐) 이 안에서는 두고 본다 */
export const RELOAD_WINDOW_MS = 60_000;

/** /stale-css-reload.js 가 그대로 내보내는 스크립트 */
export const staleStylesheetReloadScript = `(${reloadOnStaleStylesheet.toString()})(window, Date.now(), ${JSON.stringify(RELOAD_KEY)}, ${RELOAD_WINDOW_MS});`;
