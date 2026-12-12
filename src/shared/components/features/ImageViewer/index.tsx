'use client';

import {
  SpreadImage,
  type SpreadSide,
  type ViewerImage,
} from '@/shared/components/features/ImageViewer/SpreadImage';
import {
  PageStepper,
  Segmented,
  TOOL_BTN,
  ZoomControls,
} from '@/shared/components/features/ViewerControls';
import { FOCUS } from '@/shared/components/ui/controlStyles';
import { useDragPan } from '@/shared/lib/hooks/useDragPan';
import { placeholderOf } from '@/shared/lib/photoVariant';
import { storageDownloadUrl } from '@/shared/lib/storageUrl';
import { cn } from '@/shared/lib/utils';
import { fitWidth, paperRatio, scrollToRatio, ZOOM_FIT } from '@/shared/lib/zoomSteps';
import { Download, X } from 'lucide-react';
import Image from 'next/image';
import { Dialog } from '@base-ui/react/dialog';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';

/** 주보의 보기 방식(한 면·양면, 왼쪽·오른쪽) — 주보를 열 때만 넘긴다. 뷰어에서 바꾼 것은 본문 화면에도 남는다. */
export type ViewerSpread = {
  half: boolean;
  side: SpreadSide;
  onHalf: (half: boolean) => void;
  onSide: (side: SpreadSide) => void;
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 열림 · 닫힘이 끝난 뒤(애니메이션까지) */
  onOpenChangeComplete?: (open: boolean) => void;
  title: string;
  images: readonly ViewerImage[];
  /** 보고 있는 장(0 부터) — 부르는 쪽이 들고 있다(닫아도 본문 화면이 같은 장에 있다) */
  index: number;
  onIndex: (index: number) => void;
  alt: (index: number) => string;
  /** «이미지 저장» 의 파일 이름(확장자 없이 — 확장자는 그림 주소의 것을 붙인다). 주지 않으면 버튼을 그리지 않는다
   *  (원본 파일을 따로 내려받는 시트지 — 저장하는 길이 둘이 되지 않게) */
  downloadName?: (index: number) => string;
  /** 넘기는 단위의 이름 — 주보·앨범은 «장»(기본), 문서는 «쪽» */
  noun?: string;
  spread?: ViewerSpread;
  /**
   * «맞춤»(100%) 의 기준 — contain(기본): 종이 전체가 화면에(주보 · 앨범 — 한눈에 보는 그림),
   * width: 칸 폭에 맞추되 읽기 좋은 폭(760px)까지(설교 시트지 — 세로로 긴 글 문서라 높이에 맞추면 글자가 작다)
   */
  fit?: 'contain' | 'width';
}

// fit="width" 일 때 종이의 최대 폭(예전 «맞춤» 과 같다)
const READ_WIDTH = 760;

// 종이 둘레의 여백(p-2) — «맞춤» 크기는 칸에서 이만큼 뺀 자리에 맞춘다
const AREA_PAD = 8;

/**
 * «크게 보기» — 주보 · 교회앨범 · 설교 시트지가 같이 쓰는 뷰어. 화면 전체에서 장을 넘기고(←/→ 키) 확대(100~300%)한다.
 * 100%(«맞춤»)는 종이 전체가 화면에 들어가는 가장 큰 크기 — 예전 홈페이지의 그림 창처럼 종이가 화면을 채우게,
 * 둘레는 얇은 막대 하나(넓은 화면 — 제목 · 넘김 · 보기 방식 · 확대 · 저장 · 닫기)만. 좁은 화면은 위(제목 · 닫기) · 아래(조작) 둘.
 * 확대하면 마우스로 누른 채 끌어 옮기고(손가락은 원래 밀어 옮긴다), 종이를 두 번 누르면 200% ↔ 맞춤.
 * 닫기: Esc · 닫기 버튼. 닫히면 열었던 버튼으로 포커스가 돌아간다.
 * 안쪽 스크롤은 브라우저 기본으로 — 사이트 부드러운 스크롤(Lenis)이 휠·터치를 가져가지 않게(data-lenis-prevent).
 */
export const ImageViewer = ({
  open,
  onOpenChange,
  onOpenChangeComplete,
  title,
  images,
  index,
  onIndex,
  alt,
  downloadName,
  noun = '장',
  spread,
  fit: fitMode = 'contain',
}: Props) => {
  const [zoom, setZoom] = useState(ZOOM_FIT);
  const scrollRef = useRef<HTMLDivElement>(null);
  // 종이가 놓일 칸의 크기 — 창 크기가 바뀌면 다시 잰다(«맞춤» 크기가 따라온다). 칸은 열릴 때 생겨 콜백 ref 로 받는다
  const [areaEl, setAreaEl] = useState<HTMLDivElement | null>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  // 렌더마다 같은 함수여야 한다 — 바뀌면 React 가 null → 칸 으로 다시 불러 그때마다 한 번 더 그린다
  const setScrollEl = useCallback((el: HTMLDivElement | null) => {
    scrollRef.current = el;
    setAreaEl(el);
  }, []);
  // 그리기 전에 잰다(처음 열 때 폭 100% 로 한 번 그렸다 줄어드는 깜빡임이 없게). 1px 덜 잡는다 — 화면 배율로 크기에
  // 소수가 생기면 맞춤 종이가 칸을 살짝 넘쳐 스크롤바가 생겼다 사라지기를 되풀이하지 않게. 값이 같으면 다시 그리지 않는다
  useLayoutEffect(() => {
    if (!areaEl) return;
    const measure = () => {
      const width = Math.max(0, areaEl.clientWidth - AREA_PAD * 2 - 1);
      const height = Math.max(0, areaEl.clientHeight - AREA_PAD * 2 - 1);
      setArea(a => (a.width === width && a.height === height ? a : { width, height }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(areaEl);
    return () => ro.disconnect();
  }, [areaEl]);
  // 종이가 칸보다 크면(확대 · 세로로 긴 시트지) 마우스로 끌어 옮긴다
  const { dragging, canPan, handlers: dragHandlers, moved } = useDragPan(scrollRef);
  // 배율을 바꿔도 보던 곳이 그대로 — 기준점(칸 가운데 · 두 번 누른 곳)이 종이의 어디인지 적어 두었다가,
  // 바뀐 종이가 그려진 뒤 그 자리를 다시 기준점에 둔다
  const paperRef = useRef<HTMLDivElement>(null);
  const pendingPoint = useRef<{ rx: number; ry: number; ax: number; ay: number } | null>(null);
  const changeZoom = (next: number, at?: { clientX: number; clientY: number }) => {
    const el = scrollRef.current;
    const paper = paperRef.current;
    if (el && paper && next !== zoom) {
      const box = el.getBoundingClientRect();
      const p = paper.getBoundingClientRect();
      const ax = at ? at.clientX - box.left : el.clientWidth / 2;
      const ay = at ? at.clientY - box.top : el.clientHeight / 2;
      pendingPoint.current = {
        ax,
        ay,
        rx: paperRatio(ax, el.scrollLeft, p.left - box.left + el.scrollLeft, p.width),
        ry: paperRatio(ay, el.scrollTop, p.top - box.top + el.scrollTop, p.height),
      };
    }
    setZoom(next);
  };
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const paper = paperRef.current;
    const pt = pendingPoint.current;
    if (!el || !paper || !pt) return;
    pendingPoint.current = null;
    const box = el.getBoundingClientRect();
    const p = paper.getBoundingClientRect();
    el.scrollTo?.({
      left: scrollToRatio(pt.rx, p.left - box.left + el.scrollLeft, p.width, pt.ax),
      top: scrollToRatio(pt.ry, p.top - box.top + el.scrollTop, p.height, pt.ay),
      behavior: 'instant',
    });
  }, [zoom]);
  // 뷰어를 연 버튼 — 닫히면 그리로 포커스를 돌려놓는다. 이 뷰어는 Dialog.Trigger 없이 여는 곳이 여럿
  // («크게 보기» 버튼·종이 그림)이라, 열릴 때 포커스가 있던 곳을 적어 두었다가 finalFocus 로 넘긴다.
  const openerRef = useRef<HTMLElement | null>(null);
  // 범위를 벗어난 장 번호(다른 항목으로 바뀐 뒤 남은 번호)는 첫 장으로 본다 — 그림·표시·저장 이름이 같은 장을 가리키게
  const at = images[index] ? index : 0;
  const image = images[at];
  const saveName =
    image && downloadName ? `${downloadName(at)}.${/\.(\w+)$/.exec(image.src)?.[1] ?? 'webp'}` : '';
  // 보이는 종이의 가로 ÷ 세로 — 주보 «한 면» 은 그림의 반쪽
  const aspect = image ? (spread?.half ? image.width / 2 : image.width) / image.height : 1;
  const fit = fitMode === 'width' ? Math.min(area.width, READ_WIDTH) : fitWidth(area, aspect);

  // 열 때마다 «맞춤» 에서 시작한다 — 렌더 중에 맞춘다(열린 뒤 한 번 더 그리지 않게)
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setZoom(ZOOM_FIT);
  }

  // 장을 넘기거나 면을 바꾸면 새 그림의 맨 위·왼쪽부터
  const side = spread?.side;
  const half = spread?.half;
  useLayoutEffect(() => {
    scrollRef.current?.scrollTo?.({ top: 0, left: 0, behavior: 'instant' });
  }, [at, side, half]);

  // 원본을 받는 동안 깔아 둘 폭별 파일(앨범 · 시트지 — 주보는 SpreadImage 가 깐다)
  const under = image && !spread ? placeholderOf(image.variants) : null;
  // 열려 있는 동안 앞뒤 장의 원본을 미리 받는다 — 넘길 때 바로 보이게(페이지는 폭별 파일만 받아 원본은 여기서 처음 받는다)
  const prevSrc = images[at - 1]?.src;
  const nextSrc = images[at + 1]?.src;
  useEffect(() => {
    if (!open) return;
    for (const src of [nextSrc, prevSrc]) if (src) new window.Image().src = src;
  }, [open, nextSrc, prevSrc]);

  const go = (next: number) => {
    if (next >= 0 && next < images.length) onIndex(next);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    // 확대해 둔 종이에 포커스가 있으면 화살표는 종이를 움직인다(브라우저 기본)
    if (zoom > ZOOM_FIT && e.target === scrollRef.current) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(at + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(at - 1);
    }
  };

  if (!image) return null;

  // 넘김 · 보기 방식 · 확대 — 넓은 화면은 머리 막대에, 좁은 화면은 아래 막대에 같은 것을 둔다
  const controls = (className: string) => (
    <div className={cn('items-center gap-2.5', className)}>
      <PageStepper
        noun={noun}
        unit="장"
        index={at}
        count={images.length}
        onChange={go}
        className="max-md:w-full max-md:justify-between"
      />
      {spread && (
        <div className="flex items-center gap-2.5 max-md:w-full max-md:justify-between">
          <Segmented
            label="주보 보기 방식"
            value={spread.half ? 'half' : 'spread'}
            options={[
              { value: 'half', label: '한 면' },
              { value: 'spread', label: '양면' },
            ]}
            onChange={v => spread.onHalf(v === 'half')}
          />
          {spread.half && (
            <Segmented
              label="표시할 면"
              value={spread.side}
              options={[
                { value: 'left', label: '왼쪽' },
                { value: 'right', label: '오른쪽' },
              ]}
              onChange={spread.onSide}
            />
          )}
        </div>
      )}
      <ZoomControls
        zoom={zoom}
        onZoom={changeZoom}
        className="max-md:w-full max-md:justify-center"
      />
    </div>
  );

  return (
    <Dialog.Root
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={onOpenChangeComplete}
    >
      <Dialog.Portal>
        <Dialog.Backdrop
          data-lenis-prevent
          className="bg-b1-text/70 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-[60] motion-reduce:animate-none"
        />
        <Dialog.Popup
          data-lenis-prevent
          onKeyDown={onKeyDown}
          initialFocus={() => {
            // 이 시점의 포커스는 아직 뷰어를 연 버튼에 있다 — 적어 두고, 뷰어 안 포커스는 기본 동작에 맡긴다.
            // Safari 는 버튼을 눌러도 포커스를 주지 않아 body 가 잡힌다 — body 를 넘기면 닫을 때 페이지의
            // 첫 링크로 포커스가 튄다. 그때는 비워 두어 Base UI 의 기본 동작에 맡긴다.
            const el = document.activeElement;
            openerRef.current = el instanceof HTMLElement && el !== document.body ? el : null;
            // 포커스는 종이 칸에 — ←/→ 로 바로 넘기고, 첫 버튼(이미지 저장)에 테두리가 떠 있지 않게
            return scrollRef.current ?? true;
          }}
          finalFocus={openerRef}
          className="bg-b1-placeholder data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-[60] flex flex-col overflow-hidden outline-hidden motion-reduce:animate-none"
        >
          <header className="border-b1-border bg-b1-surface flex min-h-14 shrink-0 items-center justify-between gap-3 border-b px-3 py-1.5 md:px-4">
            <Dialog.Title className="text-b1-text text-title min-w-0 truncate font-bold">
              {title}
            </Dialog.Title>
            <div className="flex shrink-0 items-center gap-2">
              {/* 넓은 화면은 조작도 이 막대 하나에 — 종이가 쓸 높이를 늘린다 */}
              {controls('hidden lg:flex')}
              {/* 휴대폰에서는 숨긴다 — 그림을 길게 눌러 저장하는 쪽이 익숙하고, 머리 줄이 좁다 */}
              {downloadName && (
                <a
                  href={storageDownloadUrl(image.src, saveName)}
                  download={saveName}
                  aria-label="이미지 저장"
                  title="이미지 저장"
                  className={cn(TOOL_BTN, FOCUS, 'hidden w-10 md:grid')}
                >
                  <Download aria-hidden className="size-4" />
                </a>
              )}
              <Dialog.Close aria-label="크게 보기 닫기" className={cn(TOOL_BTN, FOCUS, 'w-10')}>
                <X aria-hidden className="size-5" />
              </Dialog.Close>
            </div>
          </header>

          {/* 종이 칸 — 키보드로도 움직일 수 있게 포커스를 받는다. 확대하면 마우스로 끌어 옮긴다 */}
          <div
            ref={setScrollEl}
            data-lenis-prevent
            tabIndex={0}
            role="group"
            aria-label={`${title} 확대 보기`}
            {...dragHandlers}
            className={cn(
              // 포커스 표시는 outline — 링(box-shadow)은 확대해 넘친 종이에 덮인다
              'focus-visible:outline-b1-accent min-h-0 flex-1 overflow-auto overscroll-contain p-2 focus-visible:outline-2 focus-visible:-outline-offset-2',
              canPan && (dragging ? 'cursor-grabbing select-none' : 'cursor-grab select-none')
            )}
          >
            {/* 종이는 가운데에 — 칸보다 커지면(확대) 왼쪽 위부터 스크롤된다(m-auto 는 넘칠 때 0 이 된다) */}
            <div className="flex min-h-full min-w-full">
              <div
                ref={paperRef}
                className="bg-b1-surface relative m-auto shrink-0 shadow-sm"
                // 폭이 배율이다 — 100% 는 종이 전체가 칸에 들어가는 폭(재기 전에는 칸 폭)
                style={{ width: fit > 0 ? `${fit * zoom}px` : `${zoom * 100}%` }}
                // 끌어 옮긴 누름이 «두 번 누름» 으로 잡히면 무시한다
                onDoubleClick={e => !moved() && changeZoom(zoom > ZOOM_FIT ? ZOOM_FIT : 2, e)}
              >
                {spread ? (
                  <SpreadImage
                    key={image.src}
                    image={image}
                    alt={alt(at)}
                    view={spread.half ? 'half' : 'spread'}
                    side={spread.side}
                    placeholder
                  />
                ) : (
                  <>
                    {under && (
                      // 깔개 — 원본을 받는 동안 페이지가 받아 둔 폭별 파일(빈 종이 대신)
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={under}
                        alt=""
                        aria-hidden
                        draggable={false}
                        className="absolute inset-0 h-full w-full"
                      />
                    )}
                    <Image
                      key={image.src}
                      src={image.src}
                      width={image.width}
                      height={image.height}
                      alt={alt(at)}
                      unoptimized
                      loading="eager"
                      draggable={false}
                      className="relative block h-auto w-full"
                    />
                  </>
                )}
              </div>
            </div>
          </div>

          <footer className="border-b1-border bg-b1-surface flex shrink-0 border-t px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] md:px-5 lg:hidden">
            {controls('flex w-full flex-wrap justify-between gap-x-4 gap-y-2.5')}
          </footer>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
