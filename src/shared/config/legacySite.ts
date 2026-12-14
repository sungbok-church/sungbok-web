// 예전 홈페이지(sungbok.or.kr, 그누보드) 주소 → 새 페이지. 도메인을 새 사이트로 옮긴 뒤 검색 결과 · 즐겨찾기 · 카톡에 남은
// 예전 링크가 404 가 되지 않게, 그리고 검색엔진이 «옮겼다» 로 알아 순위를 넘기게 영구 이동(308)으로 보낸다(domain-cutover.md 0절).
// next.config 의 redirects 로 들어간다 — Vercel 이 서버 함수 · DB 없이 앞단에서 넘긴다(2026-12-14 사용자: 글 단위 대신 게시판 단위).
// 예전 주소는 `/bbs/board.php?bo_table=게시판&wr_id=글` 모양이다(첨부는 /bbs/download.php?bo_table=…). 글 번호와 상관없이 게시판의 새 메뉴로 보낸다.
// 예전 주소의 쿼리(bo_table · wr_id)는 Next 가 그대로 붙여 넘기지만 새 페이지는 읽지 않고, 대표 주소(canonical)가 깨끗한 주소다.

/** 게시판 번호 → 새 주소. 예전 첫 화면에 걸린 28개(2026-12-14 확인) + 첫 화면에 없던 0103(성복의 발자취) */
export const LEGACY_BOARDS: Readonly<Record<string, string>> = {
  '0101': '/about/pastor-emeritus', // 원로목사
  '0102': '/about/pastor', // 담임목사
  '0103': '/about/history', // 성복의 발자취
  '0104': '/about/staff', // 섬기는 이들
  '0105': '/location#worship-times', // 예배시간
  '0106': '/#first-visit', // 온라인 새가족등록 — 새 사이트는 홈의 «처음 오신 분께» 에서 등록
  '0107': '/location', // 찾아오시는 길
  '0109': '/about/training', // 양육/훈련
  '0111': '/#first-visit', // 새가족등록
  '0201': '/worship/sunday', // 주일예배
  '0202': '/worship/friday', // 금요생수의 강 및 월삭예배(관리자에서 더한 분류)
  '0203': '/worship/special', // 특별집회 및 행사(관리자에서 더한 분류)
  '0204': '/worship/weekday', // 수요/새벽/주일5부(관리자에서 더한 분류)
  '0301': '/next-generation/infant', // 영아부
  '0302': '/next-generation/kindergarten', // 유치부
  '0303': '/next-generation/lower-elementary', // 유년부
  '0304': '/next-generation/elementary', // 초등부
  '0305': '/next-generation/middle', // 중등부
  '0306': '/next-generation/high', // 고등부
  '0307': '/next-generation/young-adult', // 청년부
  '0308': '/', // 엘림가족부 — 새 사이트에 같은 메뉴가 없다
  '0309': '/next-generation/english', // 영어예배부
  '0401': '/news/announcements', // 주일광고
  '0402': '/news/bulletin', // 주보
  '0404': '/resources/sunday-sermon', // 주일 설교 시트지
  '0406': '/resources/seasonal-sermon', // 가정, 명절, 절기 설교 시트지
  '0407': '/news/garden', // 성복의 뜰
  '0408': '/news/album', // 사진첩
  '0409': '/resources/series-sermon', // 시리즈 설교 시트지
};

type BoardRule = {
  source: string;
  has: { type: 'query'; key: string; value: string }[];
  destination: string;
  permanent: true;
};
type PathRule = { source: string; destination: string; permanent: true };

/** 예전 주소 넘기기 — 게시판 줄을 먼저(먼저 맞는 줄이 쓰인다), 그 밖의 예전 주소는 홈으로 */
export const legacySiteRedirects = (): (BoardRule | PathRule)[] => [
  ...Object.entries(LEGACY_BOARDS).map(([board, destination]): BoardRule => ({
    // board.php 만이 아니라 /bbs/ 아래 어느 파일이든 — 카톡에 돌던 주보 · 시트지 첨부(download.php?bo_table=…)도 그 게시판으로
    source: '/bbs/:path*',
    has: [{ type: 'query', key: 'bo_table', value: board }],
    destination,
    permanent: true,
  })),
  // `/adm/:path*` 는 `/adm` 자체에도 맞는다(* 는 0개도 받는다). `/admin` 에는 맞지 않는다(테스트가 잠근다)
  ...['/bbs/:path*', '/adm/:path*', '/index.php'].map((source): PathRule => ({
    source,
    destination: '/',
    permanent: true,
  })),
];
