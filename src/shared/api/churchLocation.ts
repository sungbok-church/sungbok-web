// 찾아오시는 길의 값(2026-12-07 — 관리자 «찾아오시는 길», DB church_location 한 줄): 주소 · 건물 · 주차 · 대중교통 · 전화 · 응대 시간 ·
// 팩스 · 이메일. 찾아오시는 길 페이지 · 꼬리말 · 홈 «처음 오신 분께» · 새가족 등록 창이 같은 값을 쓴다. 지도 검색어 · 전화 링크는 값에서
// 만든다. 순수 함수 · 데이터.

export type ChurchLocation = {
  address: string;
  /** 건물(«성복교회 예루살렘성전») — 없으면 null */
  addressDetail: string | null;
  phone: string;
  phoneHref: string;
  /** 응대 시간 — 줄마다 */
  phoneHours: string[];
  /** 팩스 — 없으면 null(«찾아오시는 길» 전화 카드에만) */
  fax: string | null;
  email: string | null;
  parking: string[];
  transit: string[];
  /** 지도 검색어(«성복교회 + 주소», 주소 인코딩) — 지도 임베드 · 네이버 · 카카오 지도 링크 */
  mapQuery: string;
  naverMap: string;
  kakaoMap: string;
};

/** 서버 캐시 태그 — 공개 읽기(cacheTag)와 관리자 저장(updateTag)이 같은 이름을 쓴다 */
export const CHURCH_LOCATION_TAG = 'church-location';

/** 여러 줄 칸 → 줄 목록(앞뒤 빈칸 · 빈 줄 없이). null 이면 빈 목록 */
export const lines = (text: string | null | undefined): string[] =>
  (text ?? '')
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean);

/** 관리자 폼의 글자(저장 전) · DB 값 → 화면 값 */
export const toChurchLocation = (v: {
  address: string;
  addressDetail: string | null;
  phone: string;
  phoneHours: string | null;
  fax: string | null;
  email: string | null;
  parking: string | null;
  transit: string | null;
}): ChurchLocation => {
  const mapQuery = encodeURIComponent(`성복교회 ${v.address.trim()}`);
  return {
    address: v.address.trim(),
    addressDetail: v.addressDetail?.trim() || null,
    phone: v.phone.trim(),
    phoneHref: `tel:${v.phone.replace(/[^0-9+]/g, '')}`,
    phoneHours: lines(v.phoneHours),
    fax: v.fax?.trim() || null,
    email: v.email?.trim() || null,
    parking: lines(v.parking),
    transit: lines(v.transit),
    mapQuery,
    naverMap: `https://map.naver.com/p/search/${mapQuery}`,
    kakaoMap: `https://map.kakao.com/?q=${mapQuery}`,
  };
};

export type ChurchLocationRow = {
  address: string;
  address_detail: string | null;
  phone: string;
  phone_hours: string | null;
  fax: string | null;
  email: string | null;
  parking: string | null;
  transit: string | null;
};

/** DB 행 → 화면 값 */
export const rowToChurchLocation = (row: ChurchLocationRow): ChurchLocation =>
  toChurchLocation({
    address: row.address,
    addressDetail: row.address_detail,
    phone: row.phone,
    phoneHours: row.phone_hours,
    fax: row.fax,
    email: row.email,
    parking: row.parking,
    transit: row.transit,
  });

/** DB 의 처음 값(표의 기본값)과 같다 — DB 를 한 번도 읽지 못했을 때(장애 대비 · 빌드) */
export const CHURCH_LOCATION_DEFAULTS: ChurchLocation = rowToChurchLocation({
  address: '서울특별시 동대문구 장안벚꽃로 139',
  address_detail: '성복교회 예루살렘성전',
  phone: '02-2245-5840',
  phone_hours: '평일 09:00 – 18:00\n주일 종일 응대',
  fax: '02-2246-7780',
  email: 'sungbok1979@naver.com',
  parking: '교회 주차장\n예배 시간 무료 이용',
  transit: '지하철 5호선 장한평역 도보 7분\n버스 장안초교 정류장 하차',
});
