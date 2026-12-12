import { describe, expect, it, vi } from 'vitest';

import {
  RELOAD_KEY,
  RELOAD_WINDOW_MS,
  reloadOnStaleStylesheet,
  staleStylesheetReloadScript,
} from './staleStylesheetReload';

const NOW = 1_800_000_000_000;

/**
 * rules: 받은 규칙 수. 404 여도 Chrome · WebKit 은 sheet 를 만들고 규칙을 0 으로 둔다(2026-12-12 두 브라우저로 확인).
 * 'loading' — Firefox 는 아직 받는 중인 sheet 의 cssRules 를 읽으면 던진다(InvalidAccessError).
 */
type FakeLink = { href: string; rules: number | null | 'loading' };

const sheetOf = (rules: FakeLink['rules']) => {
  if (rules === null) return null;
  if (rules === 'loading')
    return {
      get cssRules(): { length: number } {
        throw new DOMException(
          'A parameter or an operation is not supported',
          'InvalidAccessError'
        );
      },
    };
  return { cssRules: { length: rules } };
};

const fakeWindow = ({
  links,
  status = {},
  stored = null,
  storageThrows = false,
}: {
  links: FakeLink[];
  /** 주소별 HEAD 응답 상태 — 없으면 200. 'offline' 이면 요청 자체가 실패 */
  status?: Record<string, number | 'offline'>;
  stored?: string | null;
  storageThrows?: boolean;
}) => {
  const store = new Map<string, string>();
  if (stored !== null) store.set(RELOAD_KEY, stored);
  const reload = vi.fn();
  const fetch = vi.fn((href: string, init: RequestInit) => {
    void init;
    const s = status[href] ?? 200;
    return s === 'offline'
      ? Promise.reject(new TypeError('Failed to fetch'))
      : Promise.resolve({ ok: s >= 200 && s < 300 });
  });
  const win = {
    document: {
      querySelectorAll: () =>
        links.map(link => ({
          getAttribute: () => link.href,
          sheet: sheetOf(link.rules),
        })),
    },
    sessionStorage: {
      getItem: (key: string) => {
        if (storageThrows) throw new Error('SecurityError');
        return store.get(key) ?? null;
      },
      setItem: (key: string, value: string) => {
        if (storageThrows) throw new Error('SecurityError');
        store.set(key, value);
      },
    },
    location: { reload },
    fetch,
  };
  return { win, reload, fetch, store };
};

const run = (win: ReturnType<typeof fakeWindow>['win']) =>
  reloadOnStaleStylesheet(win, NOW, RELOAD_KEY, RELOAD_WINDOW_MS);

const OLD = '/_next/static/chunks/old.css';
const loaded = (href = '/_next/static/chunks/a.css'): FakeLink => ({ href, rules: 96 });
const empty = (href = OLD): FakeLink => ({ href, rules: 0 });

describe('reloadOnStaleStylesheet — 예전 HTML 이 지워진 CSS 를 불러 글자만 남았으면 한 번 새로고침', () => {
  it('CSS 가 모두 받아졌으면 서버에 묻지도 않고 그대로 둔다', async () => {
    const { win, reload, fetch } = fakeWindow({
      links: [loaded(), loaded('/_next/static/chunks/b.css')],
    });
    await run(win);
    expect(fetch).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it('규칙이 없는 사이트 CSS 가 서버에 없으면(404) 새로고침하고 시각을 남긴다', async () => {
    const { win, reload, fetch, store } = fakeWindow({
      links: [loaded(), empty()],
      status: { [OLD]: 404 },
    });
    await run(win);
    expect(fetch).toHaveBeenCalledWith(OLD, expect.objectContaining({ method: 'HEAD' }));
    expect(reload).toHaveBeenCalledOnce();
    expect(store.get(RELOAD_KEY)).toBe(String(NOW));
  });

  it('sheet 자체가 없어도(브라우저마다 다름) 같은 실패로 본다', async () => {
    const { win, reload } = fakeWindow({
      links: [{ href: OLD, rules: null }],
      status: { [OLD]: 404 },
    });
    await run(win);
    expect(reload).toHaveBeenCalledOnce();
  });

  it('아직 받는 중이라 규칙을 못 읽는 CSS(Firefox 는 던진다)가 있어도 멈추지 않고 나머지를 확인한다', async () => {
    const { win, reload, fetch } = fakeWindow({
      links: [{ href: '/_next/static/chunks/late.css', rules: 'loading' }, empty()],
      status: { [OLD]: 404 },
    });
    await run(win);
    expect(fetch).toHaveBeenCalledWith('/_next/static/chunks/late.css', expect.anything());
    expect(reload).toHaveBeenCalledOnce();
  });

  it('받는 중인 CSS 가 서버에 있으면 새로고침하지 않는다', async () => {
    const { win, reload } = fakeWindow({
      links: [loaded(), { href: '/_next/static/chunks/late.css', rules: 'loading' }],
    });
    await run(win);
    expect(reload).not.toHaveBeenCalled();
  });

  it('규칙이 없어도 서버에 있으면(내용이 빈 CSS) 새로고침하지 않는다', async () => {
    const { win, reload } = fakeWindow({ links: [empty()] });
    await run(win);
    expect(reload).not.toHaveBeenCalled();
  });

  it('인터넷이 끊겨 확인하지 못하면 새로고침해도 소용없으니 하지 않는다', async () => {
    const { win, reload } = fakeWindow({ links: [empty()], status: { [OLD]: 'offline' } });
    await run(win);
    expect(reload).not.toHaveBeenCalled();
  });

  it('사이트 밖 CSS 는 새로고침으로 고쳐지지 않으니 묻지도 않는다', async () => {
    const { win, reload, fetch } = fakeWindow({
      links: [loaded(), empty('https://cdn.example.com/x.css'), empty('/brand/x.css')],
      status: { 'https://cdn.example.com/x.css': 404, '/brand/x.css': 404 },
    });
    await run(win);
    expect(fetch).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it('방금 새로고침했는데도 실패하면 다시 하지 않는다 — 배포 자체가 깨진 때 무한 새로고침을 막는다', async () => {
    const { win, reload } = fakeWindow({
      links: [empty()],
      status: { [OLD]: 404 },
      stored: String(NOW - RELOAD_WINDOW_MS + 1),
    });
    await run(win);
    expect(reload).not.toHaveBeenCalled();
  });

  it('지난 새로고침이 충분히 오래전이면 다시 한다 — 같은 탭을 며칠 뒤 또 되살린 때', async () => {
    const { win, reload } = fakeWindow({
      links: [empty()],
      status: { [OLD]: 404 },
      stored: String(NOW - RELOAD_WINDOW_MS),
    });
    await run(win);
    expect(reload).toHaveBeenCalledOnce();
  });

  it('sessionStorage 를 못 쓰면(사생활 보호 설정 등) 횟수를 막을 수 없으니 새로고침하지 않는다', async () => {
    const { win, reload } = fakeWindow({
      links: [empty()],
      status: { [OLD]: 404 },
      storageThrows: true,
    });
    await run(win);
    expect(reload).not.toHaveBeenCalled();
  });
});

describe('staleStylesheetReloadScript — 브라우저에 그대로 싣는 스크립트', () => {
  it('바깥 이름에 기대지 않고 혼자 돈다(window · Date 만 쓴다)', async () => {
    const { win, reload } = fakeWindow({ links: [empty()], status: { [OLD]: 404 } });
    await new Function('window', 'Date', `return ${staleStylesheetReloadScript}`)(win, {
      now: () => NOW,
    });
    expect(reload).toHaveBeenCalledOnce();
  });
});
