import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const nav = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock('@/shared/api/siteNavLoad.server', () => ({ loadSiteNav: nav.load }));
const connection = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('next/server', async importOriginal => ({
  ...(await importOriginal<typeof import('next/server')>()),
  connection,
}));

import { GET } from './route';

// 예약 작업이 직접 여는 요청(공개 페이지)
const open = vi.spyOn(globalThis, 'fetch');

const call = (auth?: string) =>
  GET(new Request('https://x/api/cron/warm', auth ? { headers: { authorization: auth } } : {}));

beforeEach(() => {
  vi.stubEnv('CRON_SECRET', 's3cret-value');
  vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', '');
  nav.load.mockResolvedValue([
    { label: '교회소개', slug: 'about', children: [{ label: '인사말', slug: 'greeting' }] },
    {
      label: '예배',
      slug: 'worship',
      children: [
        { label: '주일예배', slug: 'sunday' },
        { label: '수요 · 새벽', slug: 'weekday' },
      ],
    },
  ]);
  open.mockImplementation(async () => new Response('ok'));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'info').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('GET /api/cron/warm', () => {
  it('비밀 값이 맞을 때만 돈다', async () => {
    expect((await call()).status).toBe(401);
    expect((await call('Bearer wrong')).status).toBe(401);
    expect(open).not.toHaveBeenCalled();
  });

  it('켜진 예배 분류의 목록 페이지를 하나씩 연다 — 새벽 작업이 지운 페이지를 그날 첫 방문자 대신 다시 그려 둔다', async () => {
    const r = await call('Bearer s3cret-value');
    expect(r.status).toBe(200);
    expect(open.mock.calls.map(([u]) => String(u)).sort()).toEqual([
      'https://x/worship/sunday',
      'https://x/worship/weekday',
    ]);
    expect(await r.json()).toEqual({ ok: true, pages: { sunday: 200, weekday: 200 } });
  });

  it('운영에서는 운영 도메인으로 연다 — 배포마다 붙는 주소는 배포 보호에 막힌다(401)', async () => {
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'sungbok-web.vercel.app');
    await call('Bearer s3cret-value');
    expect(open.mock.calls.map(([u]) => String(u)).sort()).toEqual([
      'https://sungbok-web.vercel.app/worship/sunday',
      'https://sungbok-web.vercel.app/worship/weekday',
    ]);
  });

  it('본문까지 다 받는다 — 머리만 받고 끊으면 그리기가 끝나 캐시에 들어갔는지 알 수 없다', async () => {
    const read = vi.fn(async () => new ArrayBuffer(0));
    open.mockImplementation(async () => Object.assign(new Response('ok'), { arrayBuffer: read }));
    await call('Bearer s3cret-value');
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('한 페이지가 실패해도 나머지는 연다 — 실패가 있으면 500(예약 작업 기록에 남는다)', async () => {
    open.mockImplementation(async u =>
      String(u).endsWith('/sunday')
        ? Promise.reject(new Error('timeout'))
        : new Response('', { status: 503 })
    );
    const r = await call('Bearer s3cret-value');
    expect(r.status).toBe(500);
    expect(await r.json()).toEqual({ ok: false, pages: { sunday: 'failed', weekday: 503 } });
    expect(console.error).toHaveBeenCalled();
  });

  it('메뉴를 못 읽으면 500', async () => {
    nav.load.mockRejectedValue(new Error('db down'));
    expect((await call('Bearer s3cret-value')).status).toBe(500);
    expect(open).not.toHaveBeenCalled();
  });
});
