import { type NextRequest } from 'next/server';

import { fetchSermonLibrary } from '@/domains/worship-video/api/worshipVideo.server';
import { isKnownVideoPage } from '@/domains/worship-video/api/videoPages.server';
import { isVideoPage } from '@/domains/worship-video/config/worshipPages';
import { errorResponse, okResponse } from '@/shared/api/result';
import { upstreamErrorResponse } from '@/shared/api/upstreamStatus.server';

// 예배 페이지의 설교 목록 — 서버가 미리 싣지 못했을 때(빌드 중 실패 등) 화면이 직접 받는다.
// 목록은 서버 캐시(받아 둔 DB 사본 — 묶음 E)에서 오므로 방문자 수만큼 유튜브를 부르지 않는다.
// page 는 영상 페이지 이름 모양만(config/worshipPages) — 없는 분류는 유튜브를 부르지 않고 빈 목록(worshipVideo.server).
export async function GET(req: NextRequest) {
  const page = req.nextUrl.searchParams.get('page');
  if (!isVideoPage(page))
    return errorResponse('INVALID_INPUT', { fields: { page: ['없는 페이지입니다.'] } });
  // 모양은 맞아도 없는 분류(지웠거나 지어낸 이름) — 서버 캐시 · DB 를 부르지 않는다
  if (!(await isKnownVideoPage(page))) return errorResponse('NOT_FOUND');

  try {
    return okResponse(await fetchSermonLibrary(page));
  } catch (e) {
    // 쿼터 소진 429 / 유튜브 일시 장애 503 / 그 밖 502 — 화면은 503 만 다시 시도한다
    return upstreamErrorResponse(e);
  }
}
