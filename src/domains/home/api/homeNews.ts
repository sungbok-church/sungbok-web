// 홈 «교회 소식» 의 화면 값 — 성복의 뜰 · 교회앨범의 최신 공개 글을 날짜순으로 섞어 헤드라인 1 + 카드 4(2026-12-07,
// 설계 2026-12-07-admin-site-content-design 3.3). 주일광고는 홈 «광고 영상» 과 겹쳐 넣지 않는다. 순수 함수.
import type { UploadedPhoto } from '@/shared/lib/photoVariant';
import { dotDate } from '@/shared/lib/seoulDate';

/** 앨범 표지(올린 사진) 또는 유튜브 썸네일 주소 */
export type HomeNewsImage =
  { type: 'photo'; photo: UploadedPhoto } | { type: 'youtube'; src: string };

/** 글 하나 — date 는 섞기 전 YYYY-MM-DD(성복의 뜰: 글의 날짜, 교회앨범: 등록일의 서울 날짜), 화면 값(HomeNewsData)에서는 YYYY.MM.DD */
export type HomeNewsItem = {
  title: string;
  /** 분류 이름(성복의 뜰 «부흥집회», 앨범 «교회행사» 등) */
  category: string;
  date: string;
  image: HomeNewsImage;
  href: string;
};

export type HomeNewsData = {
  /** 가장 최근 글 — date 는 화면 표기 YYYY.MM.DD */
  headline: HomeNewsItem;
  /** 다음 4개 */
  cards: HomeNewsItem[];
};

/** 헤드라인 1 + 카드 4 */
const SHOWN = 5;

/** 글이 없으면 null — 구역을 그리지 않는다 */
export const toHomeNews = (items: readonly HomeNewsItem[]): HomeNewsData | null => {
  // 날짜가 같으면 받은 순서(앞이 먼저) — sort 는 안정 정렬
  const [headline, ...cards] = [...items]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, SHOWN)
    .map(p => ({ ...p, date: dotDate(p.date) }));
  return headline ? { headline, cards } : null;
};
