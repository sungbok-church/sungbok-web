'use client';

import { brandAssetPath } from '@/shared/api/brand';
import { useBrand } from '@/shared/components/features/BrandProvider';
import Link from 'next/link';

// 홈페이지 머리의 교회 표시 — 관리자 «로고 · 파비콘» 에서 올린 로고가 있으면 그 그림(+ «성복교회» 글자는 설정대로),
// 없으면 지금처럼 파란 점 + «성복교회».
const LOGO_HEIGHT = 32;
const LOGO_MAX_WIDTH = 128;

export const HomeLogo = () => {
  const brand = useBrand();
  const showName = !brand.logoUrl || brand.showName;
  const logoWidth = brand.logoSize
    ? Math.min(
        LOGO_MAX_WIDTH,
        Math.round((LOGO_HEIGHT * brand.logoSize.width) / brand.logoSize.height)
      )
    : LOGO_HEIGHT;
  return (
    <Link
      href="/"
      aria-label={showName ? undefined : '성복교회'}
      className="text-b1-text inline-flex min-h-11 items-center gap-2 no-underline transition-opacity hover:opacity-80"
    >
      {brand.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- 이 사이트가 만든 작은 PNG(app/brand)를 그대로 보인다
        <img
          src={brandAssetPath('logo', 96, brand.version)}
          alt=""
          // 크기를 미리 적는다 — 높이 32 에 원본 비율의 가로(최대 128). 그림이 오기 전에도 자리를 잡아 글자가 밀리지 않는다
          width={logoWidth}
          height={LOGO_HEIGHT}
          className="h-8 w-auto max-w-32 object-contain"
        />
      ) : (
        <span aria-hidden className="b1-pulse-dot bg-b1-accent inline-block h-2 w-2 rounded-full" />
      )}
      {showName && <span className="text-body font-extrabold tracking-[-0.02em]">성복교회</span>}
    </Link>
  );
};
