// 메뉴 페이지의 설명(검색 결과 · 링크 미리보기 문구) — 주소로 찾는다. 사실만 짧게(DESIGN.md §2 카피 톤).
// 여기 없는 주소(관리자에서 더한 예배 분류 등)는 menuDescription 의 기본 문장. 코드 메뉴를 더하면 여기도 더한다(테스트가 잠근다).

const DESCRIPTIONS: Record<string, string> = {
  '/about/pastor-emeritus': '성복교회 원로목사를 소개합니다.',
  '/about/pastor': '성복교회 담임목사를 소개합니다.',
  '/about/staff': '성복교회를 섬기는 교역자와 직원을 소개합니다.',
  '/about/training': '성복교회의 양육·훈련 과정을 안내합니다.',
  '/about/history': '성복교회가 걸어온 길, 연혁입니다.',
  '/worship/sunday': '성복교회 주일예배 설교 영상입니다.',
  '/next-generation/infant': '성복교회 다음세대 영아부를 안내합니다.',
  '/next-generation/kindergarten': '성복교회 다음세대 유치부를 안내합니다.',
  '/next-generation/lower-elementary': '성복교회 다음세대 유년부를 안내합니다.',
  '/next-generation/elementary': '성복교회 다음세대 초등부를 안내합니다.',
  '/next-generation/middle': '성복교회 다음세대 중등부를 안내합니다.',
  '/next-generation/high': '성복교회 다음세대 고등부를 안내합니다.',
  '/next-generation/young-adult': '성복교회 청년부를 안내합니다.',
  '/next-generation/english': '성복교회 영어예배부를 안내합니다.',
  '/news/announcements': '성복교회 주일광고 영상입니다.',
  '/news/bulletin': '성복교회 주보입니다. 주일마다 올라오는 주보를 읽을 수 있습니다.',
  '/news/garden': '성복교회 소식 영상, 성복의 뜰입니다.',
  '/news/album': '성복교회 행사와 모임 사진, 교회앨범입니다.',
  '/resources/sunday-sermon': '성복교회 주일 설교 시트지입니다. 미리 보고 내려받을 수 있습니다.',
  '/resources/series-sermon': '성복교회 시리즈 설교 시트지입니다. 미리 보고 내려받을 수 있습니다.',
  '/resources/seasonal-sermon':
    '성복교회 가정예배·명절·절기 설교 시트지입니다. 미리 보고 내려받을 수 있습니다.',
  '/location': '성복교회 주소와 지도, 주차와 대중교통, 전화번호, 예배 시간을 안내합니다.',
};

/**
 * 이 메뉴 페이지의 설명 — 정해 둔 문장. 없으면 관리자에서 더한 예배 분류(영상 목록)는 «성복교회 {이름} 영상입니다.»,
 * 그 밖에는 «성복교회 {메뉴 이름} 페이지입니다.»
 */
export const menuDescription = (path: string, label: string): string =>
  DESCRIPTIONS[path] ??
  (path.startsWith('/worship/')
    ? `성복교회 ${label} 영상입니다.`
    : `성복교회 ${label} 페이지입니다.`);
