'use client';

import type { ResourcePage } from '@/domains/resources/api/resource.types';
import { previewCaption } from '@/domains/resources/api/resourceViewer';
import { ImageViewer } from '@/shared/components/features/ImageViewer';
import { Photo } from '@/shared/components/features/Photo';
import { PageStepper } from '@/shared/components/features/ViewerControls';
import { FOCUS, OUTLINE_BTN } from '@/shared/components/ui/controlStyles';
import { useDragPan } from '@/shared/lib/hooks/useDragPan';
import { pickVariant } from '@/shared/lib/photoVariant';
import { cn } from '@/shared/lib/utils';
import { Maximize2 } from 'lucide-react';
import { getImageProps } from 'next/image';
import { useOnHide } from '@/shared/lib/hooks/useOnHide';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

interface Props {
  title: string;
  pages: readonly ResourcePage[];
  /** 보고 있는 쪽(0 부터) — 부르는 쪽이 들고 있다(«이미지 저장» 이 보고 있는 쪽을 저장한다) */
  page: number;
  onPage: (page: number) => void;
  /** 원본 파일이 있는 자료인지 — 없으면 설명 줄에 «이미지로 제공되는 자료» 임을 덧붙인다 */
  hasFile: boolean;
  /** «크게 보기» 에서 쪽 그림을 저장할 때의 이름(확장자 없이). 원본 파일이 있는 자료는 주지 않는다 — 저장은 «내려받기» 하나로 */
  saveName?: (page: number) => string;
}

// 문서 칸에 종이가 그려지는 폭(next/image sizes) — 넓은 화면은 본문 상자(1050px)에서 테두리 · 여백을 뺀 1010px 안팎
const READER_SIZES = '(min-width: 1200px) 1010px, 90vw';

/**
 * 문서 열람기 — 쪽 넘김 · «크게 보기» · 스크롤되는 종이 창 · 설명 줄. 주보·교회앨범과 조작이 같다:
 * 페이지 안에서는 창 폭에 맞춘 크기로만 보여 주고, 확대(100~300%)는 «크게 보기»(공용 ImageViewer)에서 한다.
 * 종이를 눌러도 «크게 보기» 가 열린다. 뷰어에서 넘긴 쪽은 닫은 뒤에도 그대로다(쪽 번호를 부르는 쪽이 들고 있다).
 * 문서 칸은 칸 폭에 맞는 폭별 파일을, «크게 보기» 는 원본을 받는다(2026-12-03 화질 계획 — 원본이 커져도 페이지는 가볍게).
 */
export const ResourceReader = ({ title, pages, page, onPage, hasFile, saveName }: Props) => {
  const [viewerOpen, setViewerOpen] = useState(false);
  // 다른 화면으로 가면(Next 가 이 화면을 숨겨 둔다) 닫는다 — 돌아왔을 때 크게 보기가 열린 채 화면을 덮지 않게(2026-12-12)
  const round = useOnHide(() => setViewerOpen(false));
  const windowRef = useRef<HTMLDivElement>(null);
  // 종이가 창보다 길면 마우스로 끌어 옮긴다(«크게 보기» 와 같은 손맛). 끌어 옮긴 누름은 종이 누름(크게 보기)이 아니다
  const { dragging, canPan, handlers: dragHandlers } = useDragPan(windowRef);
  const count = pages.length;
  const current = pages[page] ?? pages[0];

  // 쪽을 넘기면 새 쪽의 맨 위부터
  useLayoutEffect(() => {
    windowRef.current?.scrollTo?.({ top: 0, left: 0, behavior: 'instant' });
  }, [page]);

  // 다음 쪽 그림을 미리 받아 둔다 — 넘길 때 빈 종이가 잠깐 보이지 않게. 문서 칸이 그릴 것과 같은 파일(폭별 파일)을
  // 같은 sizes 로 고르게 한다(원본을 받으면 넘길 때 쓰이지도 않고 큰 원본만 더 받는다)
  const next = pages[page + 1];
  useEffect(() => {
    if (!next) return;
    const { props } = getImageProps({
      src: next.src,
      width: next.width,
      height: next.height,
      alt: '',
      sizes: READER_SIZES,
      ...(next.variants.length > 0
        ? { loader: ({ src, width }) => pickVariant(next.variants, src, width) }
        : { unoptimized: true }),
    });
    const img = new window.Image();
    if (props.sizes) img.sizes = props.sizes;
    if (props.srcSet) img.srcset = props.srcSet;
    img.src = props.src;
  }, [next]);

  if (!current) return null;

  return (
    <>
      {/* 쪽 넘김과 «크게 보기» 는 휴대폰에서도 한 줄 */}
      <div className="border-b1-border flex items-center justify-between gap-2 border-b px-2.5 py-2.5 md:px-4">
        <PageStepper noun="쪽" index={page} count={count} onChange={onPage} />
        <button
          type="button"
          onClick={() => setViewerOpen(true)}
          className={cn(OUTLINE_BTN, FOCUS, 'text-label min-h-11 shrink-0 px-4 whitespace-nowrap')}
        >
          <Maximize2 aria-hidden className="size-4" />
          크게 보기
        </button>
      </div>

      {/* 종이 창 — 안쪽 스크롤은 브라우저 기본으로(사이트 부드러운 스크롤 Lenis 가 휠·터치를 가져가지 않게). 끝에 닿으면 페이지로 이어진다.
          키보드로도 움직일 수 있게 포커스를 받는다(화살표·Page Up/Down). 짧은 자료(가로 그림 등)는 창이 그림 높이만큼만 차지한다. */}
      <div
        ref={windowRef}
        data-lenis-prevent
        tabIndex={0}
        role="group"
        aria-label="문서 미리보기"
        {...dragHandlers}
        className={cn(
          'focus-visible:ring-b1-accent max-h-[62vh] [scrollbar-width:thin] overflow-auto p-3 focus-visible:ring-2 focus-visible:outline-hidden focus-visible:ring-inset md:max-h-[min(70vh,790px)] md:p-5',
          canPan && 'select-none'
        )}
      >
        <button
          type="button"
          onClick={() => setViewerOpen(true)}
          aria-label={`${title} ${page + 1}쪽 크게 보기`}
          className={cn(
            'bg-b1-surface block w-full shadow-sm',
            // 넘치면 끌어 옮기는 손(누르면 그대로 크게 보기), 아니면 돋보기
            canPan ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in',
            FOCUS
          )}
        >
          {/* 문서 칸은 칸 폭에 맞는 폭별 파일 — 큰 원본은 «크게 보기» 만 받는다 */}
          <Photo
            key={current.src}
            src={current}
            alt={`${title} ${page + 1}쪽`}
            sizes={READER_SIZES}
            draggable={false}
            loading="eager"
            className="block h-auto w-full"
          />
        </button>
      </div>

      <p className="border-b1-border bg-b1-bg text-b1-sub text-caption border-t px-3.5 py-2.5 md:px-5">
        {previewCaption({ hasFile, page, count })}
      </p>

      <ImageViewer
        key={round}
        open={viewerOpen}
        onOpenChange={setViewerOpen}
        title={title}
        images={pages}
        index={page}
        onIndex={onPage}
        alt={i => `${title} ${i + 1}쪽`}
        downloadName={saveName}
        noun="쪽"
        // 세로로 긴 글 문서 — 100% 는 화면 높이가 아니라 읽기 좋은 폭에 맞춘다
        fit="width"
      />
    </>
  );
};
