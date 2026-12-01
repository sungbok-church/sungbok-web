'use client';

import { type Brand, BRAND_DEFAULT, brandAssetPath } from '@/shared/api/brand';
import { cn } from '@/shared/lib/utils';
import { ChurchIcon } from 'lucide-react';
import { createContext, type PropsWithChildren, useContext } from 'react';

// 로고 · 파비콘 설정(2026-12-01) — 공개 사이트 · 관리자 레이아웃이 서버에서 한 번 읽어 넘기고, 홈페이지 머리 · 관리자 왼쪽 위 ·
// 로그인 화면이 같은 값을 쓴다. 바깥(시험 · 미리보기)에서는 지금 모습(BRAND_DEFAULT).
const BrandContext = createContext<Brand>(BRAND_DEFAULT);

export const BrandProvider = ({ brand, children }: PropsWithChildren<{ brand: Brand }>) => (
  <BrandContext value={brand}>{children}</BrandContext>
);

export const useBrand = () => useContext(BrandContext);

/**
 * «성복교회» 글자(관리자 왼쪽 메뉴 머리 · 로그인) — 올린 로고가 있으면 로고가 이름을 대신해 화면에는 숨기고 낭독기에만 읽힌다
 * (2026-12-01 사용자 — «교회 이름 보이기» 설정은 없앴다. 로고에 이름이 들어 있으면 두 번 보이므로).
 */
export const BrandName = ({ className }: { className: string }) => {
  const brand = useBrand();
  return <span className={brand.logoUrl ? 'sr-only' : className}>성복교회</span>;
};

/**
 * 관리자 쪽 교회 표시(왼쪽 메뉴 머리 · 로그인 화면) — 올린 로고가 있으면 그 그림을 높이에 맞추고 가로는 비율대로(가로로 긴
 * 로고가 정사각형 칸에 갇혀 작아지지 않게), 없으면 지금의 교회 아이콘 타일. 로고는 작은 PNG 주소(app/brand)로 받는다.
 */
export const AdminBrandMark = ({
  tileClassName,
  logoClassName,
  iconClassName,
}: {
  /** 로고가 없을 때의 아이콘 타일 크기 · 모서리 */
  tileClassName: string;
  /** 로고 그림의 높이 · 최대 가로 */
  logoClassName: string;
  /** 교회 아이콘 크기 — 부품(사이드바 단추) 안에서는 주지 않는다(부품이 정한다) */
  iconClassName?: string;
}) => {
  const brand = useBrand();
  return brand.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- 이 사이트가 만든 작은 PNG(app/brand)를 그대로 보인다
    <img
      src={brandAssetPath('logo', 96, brand.version)}
      alt=""
      width={brand.logoSize ? Math.round((96 * brand.logoSize.width) / brand.logoSize.height) : 96}
      height={96}
      className={cn('w-auto object-contain', logoClassName)}
    />
  ) : (
    <ChurchTile className={tileClassName} iconClassName={iconClassName} />
  );
};

const ChurchTile = ({
  className,
  iconClassName,
}: {
  className: string;
  iconClassName?: string;
}) => (
  <span
    className={cn(
      'bg-sidebar-primary text-sidebar-primary-foreground flex items-center justify-center',
      className
    )}
  >
    <ChurchIcon aria-hidden className={iconClassName} />
  </span>
);

/**
 * 정사각형 자리(접은 왼쪽 메뉴)의 교회 표시 — 파비콘(정사각형 그림)이 있으면 그것, 없으면 교회 아이콘 타일. 가로로 긴 로고는
 * 이 자리에서 너무 작아지므로 쓰지 않는다.
 */
export const AdminBrandIcon = ({ className }: { className: string }) => {
  const brand = useBrand();
  return brand.faviconUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- 이 사이트가 만든 작은 PNG(app/brand)를 그대로 보인다
    <img
      src={brandAssetPath('icon', 180, brand.version)}
      alt=""
      width={180}
      height={180}
      className={cn('object-contain', className)}
    />
  ) : (
    <ChurchTile className={className} />
  );
};
