// 예전 HTML 이 지워진 CSS 를 불러 깨졌으면 한 번 새로고침하는 스크립트(shared/lib/staleStylesheetReload).
// 주소가 배포마다 바뀌지 않아야 한다 — 며칠 묵은 HTML 도 이 주소로 부른다(/_next/static 의 파일은 이름이 바뀌어 404).
// 인라인 스크립트로 싣지 않는 것은 dangerouslySetInnerHTML 을 막는 lint(react/no-danger · adminCsp 설명)를 지키려고.
import { staleStylesheetReloadScript } from '@/shared/lib/staleStylesheetReload';

export const GET = () =>
  new Response(staleStylesheetReloadScript, {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8' },
  });
