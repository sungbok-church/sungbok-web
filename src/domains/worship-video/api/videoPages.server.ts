// 지금 있는 영상 페이지 — 서버 전용. 예배 분류는 관리자에서 더하고 지우므로(ADR 0034) 메뉴(캐시한 공개 메뉴)에서 읽는다.
// 홈 «최신 설교» · 자료실 «설교 영상 보기» 의 페이지 찾기(sermonLink.server)와 /api/worship-video 의 페이지 확인이 쓴다.
import 'server-only'; // 화면(클라이언트) 코드가 가져다 쓰면 빌드가 실패한다

import { loadSiteNav } from '@/shared/api/siteNavLoad.server';

import { isNewsVideoPage, isWorshipPage } from '../config/worshipPages';

/** 켜진 예배 분류(메뉴 순서) — 메뉴를 못 읽어도 코드의 주일예배(잠김)는 있다 */
export const worshipPages = async (): Promise<string[]> => {
  const pages = (await loadSiteNav()).find(s => s.slug === 'worship')?.children?.map(c => c.slug);
  return pages?.length ? pages : ['sunday'];
};

/** 있는 영상 페이지인지 — 켜진 예배 분류 또는 교회소식 영상 메뉴. 이름 모양이 아니면 메뉴도 읽지 않는다 */
export const isKnownVideoPage = async (page: unknown): Promise<boolean> =>
  isNewsVideoPage(page) || (isWorshipPage(page) && (await worshipPages()).includes(page));
