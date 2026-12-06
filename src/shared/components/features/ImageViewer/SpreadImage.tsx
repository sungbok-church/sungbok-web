import { pickVariant, placeholderOf, type VariantLadder } from '@/shared/lib/photoVariant';
import { cn } from '@/shared/lib/utils';
import Image from 'next/image';
import type { CSSProperties } from 'react';

/** 뷰어가 받는 그림 한 장 — 주소와 원본 크기(주보·앨범의 그림, 시트지의 미리보기 쪽이 모두 이 모양이다) */
export type ViewerImage = {
  src: string;
  width: number;
  height: number;
  /** 폭별 파일(좁은 것부터) — 페이지 안의 그림이 쓴다. «크게 보기» 는 늘 원본 */
  variants?: VariantLadder;
};

export type SpreadSide = 'left' | 'right';
/** half: 한 면, spread: 양면, auto: 고르기 전 — 휴대폰은 한 면, 태블릿부터 양면(CSS 로 가른다) */
export type SpreadView = 'half' | 'spread' | 'auto';

interface Props {
  image: ViewerImage;
  alt: string;
  view: SpreadView;
  side: SpreadSide;
  /** 첫 화면에 보이는 큰 그림이면 먼저 받는다 */
  preload?: boolean;
  /**
   * 화면에 그려질 그림 폭(next/image sizes) — 주면 그 폭에 맞는 폭별 파일을 받는다(페이지 안의 주보).
   * 주지 않으면 원본(«크게 보기» — 확대해서 읽는다)
   */
  sizes?: string;
  /** 원본을 받는 동안 페이지가 받아 둔 폭별 파일을 아래에 깔아 둔다(«크게 보기» — 빈 종이 대신 흐린 그림 → 선명한 그림) */
  placeholder?: boolean;
  className?: string;
}

/**
 * 주보 그림 한 장 — 그림 하나가 펼친 두 면(왼쪽·오른쪽)이다. «한 면» 은 그림을 틀의 두 배 폭으로 놓고 반쪽만 보인다.
 * 고르기 전(auto)의 모양은 CSS 가 가른다 — 화면 폭을 스크립트로 읽어 정하면 휴대폰에서 양면으로 한 번 그려졌다가 바뀐다.
 * 서버가 줄이지 않는다(ADR 0013) — 페이지 안이면 폭별 파일(sizes), «크게 보기» 면 원본을 그대로 싣는다.
 */
export const SpreadImage = ({
  image,
  alt,
  view,
  side,
  preload,
  sizes,
  placeholder,
  className,
}: Props) => {
  const ladder = sizes && image.variants?.length ? image.variants : null;
  const under = placeholder && !ladder ? placeholderOf(image.variants) : null;
  const position = cn(
    'absolute top-0 h-full max-w-none',
    side === 'left' ? 'left-0' : 'right-0',
    view === 'half' && 'w-[200%]',
    view === 'spread' && 'w-full',
    view === 'auto' && 'w-[200%] md:w-full'
  );
  return (
    <span
      style={
        {
          '--half': `${image.width / 2} / ${image.height}`,
          '--full': `${image.width} / ${image.height}`,
        } as CSSProperties
      }
      className={cn(
        'bg-b1-surface relative block overflow-hidden',
        view === 'half' && 'aspect-(--half)',
        view === 'spread' && 'aspect-(--full)',
        view === 'auto' && 'aspect-(--half) md:aspect-(--full)',
        className
      )}
    >
      {under && (
        // 깔개 — 원본(위)이 오면 덮인다. 읽는 그림이 아니라 낭독기에서 뺀다
        // eslint-disable-next-line @next/next/no-img-element
        <img src={under} alt="" aria-hidden draggable={false} className={position} />
      )}
      <Image
        src={image.src}
        width={image.width}
        height={image.height}
        alt={alt}
        {...(ladder
          ? {
              sizes,
              loader: ({ src, width }: { src: string; width: number }) =>
                pickVariant(ladder, src, width),
            }
          : { unoptimized: true })}
        preload={preload}
        loading={preload ? undefined : 'eager'}
        className={position}
      />
    </span>
  );
};
