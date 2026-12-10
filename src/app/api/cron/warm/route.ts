import { sermonPath } from '@/domains/worship-video/config/worshipPages';
import { cronAuthorized } from '@/shared/api/cronAuth.server';
import { loadSiteNav } from '@/shared/api/siteNavLoad.server';
import { connection } from 'next/server';

// 하루 한 번 «페이지 미리 열기» — vercel.json 의 crons 가 매일 05:00(한국, Hobby 는 그 시간 안 어느 때)에 부른다.
// 03시대의 /api/cron/daily 가 영상을 다시 받고 예배 분류 페이지의 캐시를 지우면(expire 0), 지운 페이지는 다음 요청이 다 그릴 때까지
// 기다린다 — 그날 그 분류를 처음 여는 방문자가 유튜브 확인 · 다시 받기(새벽예배는 50편씩 여러 번) · 그리기를 기다렸다
// (2026-12-10 운영 «칩을 처음 누르면 느림»). 그 기다림을 이 작업이 대신 한다. 목록 페이지만 — 설교 한 편 페이지는 그대로.
// daily 안에서 열지 않는 까닭: Route Handler 의 캐시 지우기는 응답을 보낸 뒤 뒤에서 처리돼(Next — pendingWaitUntil)
// 같은 요청에서 열면 지우기 전 페이지를 받을 수 있다. 04시대가 아니라 05시대인 까닭: 두 작업 모두 그 시간 안 어느 때나 돌아
// 03:59 · 04:00 처럼 붙을 수 있다 — 한 시간을 비워 순서를 확실히 한다.
// 지워지지 않은 페이지는 CDN 이 바로 답한다 — 여는 비용은 거의 없다.

const OPEN_TIMEOUT_MS = 60_000;

const openPage = async (origin: string, page: string): Promise<number | 'failed'> => {
  try {
    const r = await fetch(new URL(sermonPath(page), origin), {
      cache: 'no-store',
      signal: AbortSignal.timeout(OPEN_TIMEOUT_MS),
    });
    // 본문까지 받는다 — 머리만 받고 끊으면 그리기가 끝까지 가 캐시에 들어갔는지 알 수 없다(시간 제한도 본문까지 걸린다)
    await r.arrayBuffer();
    if (!r.ok) console.error('[cron warm]', page, r.status);
    return r.status;
  } catch (e) {
    console.error('[cron warm]', page, e);
    return 'failed';
  }
};

export async function GET(request: Request) {
  await connection();
  if (!cronAuthorized(request.headers.get('authorization'))) {
    return Response.json({ ok: false }, { status: 401 });
  }
  let slugs: string[];
  try {
    const nav = await loadSiteNav();
    slugs = (nav.find(s => s.slug === 'worship')?.children ?? []).map(c => c.slug);
  } catch (e) {
    console.error('[cron warm] 메뉴', e);
    return Response.json({ ok: false }, { status: 500 });
  }
  // 운영 도메인으로 연다 — 배포마다 붙는 *.vercel.app 주소는 배포 보호(prod_deployment_urls_and_all_previews)에 막힌다.
  // Vercel 이 넣어 주는 값이 없으면(로컬) 부른 주소로
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const origin = prod ? `https://${prod}` : new URL(request.url).origin;
  const pages = Object.fromEntries(
    await Promise.all(slugs.map(async page => [page, await openPage(origin, page)] as const))
  );
  const ok = Object.values(pages).every(s => s === 200);
  console.info('[cron warm]', origin, JSON.stringify(pages));
  return Response.json({ ok, pages }, { status: ok ? 200 : 500 });
}
