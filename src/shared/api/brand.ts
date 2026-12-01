// 로고 · 파비콘(2026-12-01 사용자) — 설정 한 줄(site_brand)을 화면이 쓰는 모양으로. 로고는 홈페이지 머리 · 관리자 왼쪽 위 ·
// 관리자 로그인, 파비콘은 브라우저 탭 · 휴대폰 바로가기 아이콘. 비어 있으면 지금 모습(파란 점 · 교회 아이콘 · 레포의 자주색
// 파비콘)을 그린다. 순수 함수.
import { storagePublicUrl } from '@/shared/lib/storageUrl';

/** 저장하면 지우는 서버 캐시 태그 */
export const BRAND_TAG = 'brand';

const BUCKET = 'media';

export type Brand = {
  /** 로고 원본의 공개 주소 — 없으면 null(파란 점 · 교회 아이콘) */
  logoUrl: string | null;
  /** 로고 원본의 가로 · 세로 — 화면이 크기를 미리 적어 그림이 뜰 때 글자가 밀리지 않게 */
  logoSize: { width: number; height: number } | null;
  /** 홈페이지 머리에서 로고 옆에 «성복교회» 글자 */
  showName: boolean;
  /** 파비콘 원본의 공개 주소 — null 이면 레포 기본(자주색 «성복교회») */
  faviconUrl: string | null;
  /** 설정의 수정 시각 — 파비콘 · 로고 주소에 실어 바뀌면 브라우저가 새로 받게 한다 */
  version: string;
};

type ListRow = {
  files: { path: string; sort: number; width?: number | null; height?: number | null }[];
} | null;
export type BrandRow = {
  show_name: boolean;
  favicon_from: string;
  updated_at: string;
  logo: ListRow;
  favicon: ListRow;
};

export const BRAND_DEFAULT: Brand = {
  logoUrl: null,
  logoSize: null,
  showName: true,
  faviconUrl: null,
  version: '0',
};

const firstFile = (list: ListRow) => [...(list?.files ?? [])].sort((a, b) => a.sort - b.sort)[0];
const firstUrl = (baseUrl: string, list: ListRow) => {
  const file = firstFile(list);
  return file ? storagePublicUrl(baseUrl, BUCKET, file.path) : null;
};

export const rowToBrand = (baseUrl: string, row: BrandRow): Brand => {
  const logoUrl = firstUrl(baseUrl, row.logo);
  const logo = firstFile(row.logo);
  return {
    logoUrl,
    logoSize: logo?.width && logo.height ? { width: logo.width, height: logo.height } : null,
    showName: row.show_name,
    faviconUrl: row.favicon_from === 'LOGO' ? logoUrl : firstUrl(baseUrl, row.favicon),
    version: row.updated_at,
  };
};

/** 판 — 수정 시각의 숫자(시간대는 빼고 마이크로초까지 — 같은 초에 두 번 저장해도 다르다) */
export const brandVersionTag = (version: string): string =>
  version.replace(/(Z|[+-]\d\d:?\d\d)$/, '').replace(/\D/g, '') || '0';

/** 파비콘(icon, 한 변) · 로고(logo, 높이)를 그 크기의 PNG 로 주는 주소(app/brand) */
export const brandAssetPath = (kind: 'icon' | 'logo', size: number, version: string): string =>
  `/brand/${kind}/${size}?v=${brandVersionTag(version)}`;
