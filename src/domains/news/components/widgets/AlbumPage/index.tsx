'use client';

import { albumCategories, albumMeta, filterAlbums } from '@/domains/news/api/albumList';
import type { Album, AlbumRef } from '@/domains/news/api/news.types';
import { DIM_BASE, DIMMED, useDetailSelect } from '@/domains/news/api/useDetailSelect';
import { ImageViewer } from '@/shared/components/features/ImageViewer';
import { FOCUS, HIT_34, OUTLINE_BTN, PILL } from '@/shared/components/ui/controlStyles';
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from '@/shared/components/ui/empty';
import { useMediaQuery } from '@/shared/lib/hooks/useMediaQuery';
import { usePrefersReducedMotion } from '@/shared/lib/hooks/usePrefersReducedMotion';
import { cn } from '@/shared/lib/utils';
import { ChevronRight, Maximize2, Search, X } from 'lucide-react';
import { getSmoothScroller } from '@/shared/lib/smoothScroll';
import { Photo } from '@/shared/components/features/Photo';
import { useOnHide } from '@/shared/lib/hooks/useOnHide';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useKeptState } from '@/shared/lib/hooks/useKeptState';

interface Props {
  /** 공개된 앨범의 목록(제목 · 분류 · 표지 · 장수 — newsRepository.albums → toAlbumRef) */
  albums: readonly AlbumRef[];
  /** 고른 앨범 — 사진 전부는 이 앨범 것만 받는다(앨범이 쌓여도 화면이 커지지 않게, 최적화 R5). 없으면 null */
  album: Album | null;
  /** 앨범의 주소(`${basePath}/id`) — 다른 앨범을 고르면 그 주소로 옮긴다(공유 · 새로고침 · 뒤로 가기) */
  basePath: string;
}

// lg(1024) 미만 — 목록 아래에 미리보기가 쌓이는 폭. 항목을 고르면 미리보기로 내려간다
const STACKED = '(max-width: 1023px)';

/**
 * 교회앨범 — C안 «목록 + 미리보기». 왼쪽(휴대폰은 위)에서 행사를 고르면 옆(아래)에 화보가 전체 비율 그대로 보이고,
 * «크게 보기» 하나로 뷰어를 연다. 별도 상세 페이지·«자세히 보기»·하단 반복 목록은 없다 — 고르면 그 앨범의 주소로 옮긴다(useDetailSelect).
 * 휴대폰은 소개 문구 없이 바로 분류와 목록이고, 검색은 아이콘으로 접어 둔다.
 */
export const AlbumPage = ({ albums, album: loaded, basePath }: Props) => {
  // 다른 앨범을 고르면 그 주소로 옮긴다(useDetailSelect) — 옮기는 동안 selectedId 는 새로 고른 앨범
  const { selectedId, loading, select: go, prefetch } = useDetailSelect(basePath, loaded?.id);
  // 글과 상관없는 화면 상태 — 다른 앨범으로 옮겨 화면이 새로 만들어져도 남는다(useKeptState · news/album 레이아웃)
  const [category, setCategory] = useKeptState('album:category', '');
  const [q, setQ] = useKeptState('album:q', '');
  const [searchOpen, setSearchOpen] = useKeptState('album:searchOpen', false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const headId = useId();
  const searchId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const displayRef = useRef<HTMLDivElement>(null);
  const stacked = useMediaQuery(STACKED);
  const reduced = usePrefersReducedMotion();

  const categories = useMemo(() => albumCategories(albums), [albums]);
  const rows = useMemo(() => filterAlbums(albums, { q, category }), [albums, q, category]);
  // 고른 항목이 조건에 걸러졌으면 결과의 첫 항목을 보인다(고른 것 자체는 바꾸지 않는다 — 조건을 풀면 돌아온다).
  // 보이는 앨범의 표지 · 설명은 목록 데이터로 바로 그리고, 사진 전부(«크게 보기»)는 받은 앨범일 때만 있다
  const album = rows.find(a => a.id === selectedId) ?? rows[0];
  const images = loaded && album && loaded.id === album.id ? loaded.images : null;
  // 받지 않은 앨범의 «크게 보기» — 그 앨범으로 옮기고, 도착하면 뷰어를 연다
  const [openWhenLoaded, setOpenWhenLoaded] = useKeptState<string | null>(
    'album:openWhenLoaded',
    null
  );
  // 고른 뒤 키보드 · 낭독기 위치 — 옮긴 화면이 누른 줄(넓은 화면) · 미리보기(목록 아래에 쌓이는 폭)에 돌려준다
  // (Next 는 옮긴 뒤 포커스를 건드리지 않아, 두지 않으면 누른 줄이 사라지며 문서 맨 위로 떨어진다)
  const [focusTo, setFocusTo] = useKeptState<{ to: 'row' | 'preview'; id: string } | null>(
    'album:focus',
    null
  );
  const waiting = openWhenLoaded !== null && openWhenLoaded === album?.id && !images;
  // 기다리던 앨범이 도착하면(Next 가 숨겨 둔 화면이 다시 보일 때도) 뷰어가 열린 것으로 — 다 열리면 «열림» 으로 넘기고 기다림 표시를
  // 지운다(남겨 두면 다른 화면에 갔다 돌아올 때 다시 열린다). 닫으면 기다림 표시도 지운다.
  // 기다리는 사이 분류 · 검색을 바꿔 그 앨범이 걸러졌으면 열지 않는다(보이는 다른 앨범의 제목으로 열리지 않게)
  const arrived =
    openWhenLoaded !== null && loaded?.id === openWhenLoaded && album?.id === loaded.id;
  const viewerShown = viewerOpen || arrived;
  const onViewerOpened = (open: boolean) => {
    if (!open || !arrived) return;
    setViewerOpen(true);
    setOpenWhenLoaded(null);
  };
  // 다른 화면으로 가면(Next 가 이 화면을 숨겨 둔다) 닫는다 — 돌아왔을 때 크게 보기가 열린 채 화면을 덮지 않게(2026-12-12)
  const viewerRound = useOnHide(() => setViewerOpen(false));
  const onViewerOpenChange = (open: boolean) => {
    setViewerOpen(open);
    if (!open) setOpenWhenLoaded(null);
  };
  useLayoutEffect(() => {
    if (!focusTo || focusTo.id !== loaded?.id) return;
    setFocusTo(null);
    const display = displayRef.current;
    const el =
      focusTo.to === 'preview'
        ? display
        : display
            ?.closest('section')
            ?.querySelector<HTMLElement>(`[data-album-id="${CSS.escape(focusTo.id)}"]`);
    el?.focus({ preventScroll: true });
  }, [focusTo, loaded?.id, setFocusTo]);

  // 보이는 앨범이 바뀌면(고르기·검색·분류) 뷰어는 첫 장부터 — 앞 앨범의 장 번호가 남지 않게
  const [shownId, setShownId] = useState(album?.id);
  if (shownId !== album?.id) {
    setShownId(album?.id);
    setViewerIndex(0);
  }

  if (albums.length === 0) return <p className="text-b1-sub py-10">아직 등록된 앨범이 없습니다.</p>;

  const select = (id: string) => {
    // 그 앨범의 주소로 옮긴다 — 새로고침 · 공유하면 그 항목이 골라진 채 열린다. 앞서 «크게 보기» 로 기다리던 앨범은 잊는다
    setOpenWhenLoaded(null);
    setFocusTo({ to: stacked ? 'preview' : 'row', id });
    go(id);
    if (!stacked) return;
    // 목록 아래에 미리보기가 쌓이는 폭에서는 미리보기로 내려간다(포커스는 도착한 화면이 옮긴다 — focusTo)
    const display = displayRef.current;
    if (!display) return;
    const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const y = Math.max(0, display.getBoundingClientRect().top + window.scrollY - offset - 12);
    const lenis = getSmoothScroller();
    if (lenis) lenis.scrollTo(y, { immediate: reduced });
    else window.scrollTo({ top: y, behavior: reduced ? 'instant' : 'smooth' });
  };
  const reset = () => {
    setQ('');
    setCategory('');
  };
  const toggleSearch = () => {
    if (searchOpen) setQ(''); // 접으면 검색어도 비운다 — 안 보이는 조건이 남지 않게
    setSearchOpen(o => !o);
    if (!searchOpen) requestAnimationFrame(() => inputRef.current?.focus());
  };

  const chip = (value: string, label: string) => (
    <button
      key={value}
      type="button"
      aria-pressed={value === category}
      onClick={() => setCategory(value)}
      className={cn(
        PILL,
        HIT_34,
        FOCUS,
        value === category
          ? 'border-b1-accent-soft bg-b1-accent-soft text-b1-accent font-bold'
          : 'text-b1-sub hover:text-b1-text'
      )}
    >
      {label}
    </button>
  );

  return (
    <section aria-labelledby={headId}>
      {/* 휴대폰·태블릿에서는 제목 줄 없이 바로 분류와 목록(화면낭독기에는 남긴다) */}
      <h2
        id={headId}
        className="border-b1-border text-b1-text text-h3 max-lg:sr-only lg:border-b lg:pb-5 lg:font-bold lg:tracking-[-0.02em]"
      >
        함께한 기록
      </h2>

      <div className="grid gap-6 lg:mt-7 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:gap-12">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div role="group" aria-label="앨범 분류" className="flex min-w-0 flex-wrap gap-1.5">
              {chip('', '전체')}
              {categories.map(c => chip(c, c))}
            </div>
            <button
              type="button"
              aria-label={searchOpen ? '앨범 검색 닫기' : '앨범 검색 열기'}
              aria-expanded={searchOpen}
              aria-controls={searchId}
              onClick={toggleSearch}
              className={cn(
                'border-b1-border bg-b1-surface text-b1-text grid size-11 shrink-0 place-items-center rounded-lg border lg:hidden',
                FOCUS
              )}
            >
              {searchOpen ? (
                <X aria-hidden className="size-[19px]" />
              ) : (
                <Search aria-hidden className="size-[19px]" />
              )}
            </button>
          </div>

          {/* 검색칸 — PC 는 늘 보이고, 그 아래 폭에서는 아이콘을 눌러야 열린다 */}
          <form
            id={searchId}
            role="search"
            onSubmit={e => {
              e.preventDefault();
              inputRef.current?.blur();
            }}
            className={cn('mt-3.5', !searchOpen && 'max-lg:hidden')}
          >
            <label className="relative block">
              <span className="sr-only">앨범 제목 검색</span>
              <Search
                aria-hidden
                className="text-b1-muted pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2"
              />
              <input
                ref={inputRef}
                type="search"
                value={q}
                onChange={e => setQ(e.target.value)}
                placeholder="행사 이름 검색"
                autoComplete="off"
                enterKeyHint="search"
                // 입력칸 글씨는 16px(text-body) — 더 작으면 아이폰이 입력할 때 화면을 확대한다(DESIGN.md §7)
                className={cn(
                  'border-b1-border bg-b1-surface text-b1-text text-body placeholder:text-b1-sub focus-visible:border-b1-accent h-12 w-full rounded-xl border pr-3.5 pl-[42px]',
                  FOCUS
                )}
              />
            </label>
          </form>

          <p role="status" className="text-b1-sub text-caption mt-3 mb-1">
            {rows.length}개의 기록
          </p>

          <ul className="border-b1-border m-0 list-none border-t p-0">
            {rows.map(a => {
              const on = a.id === album?.id;
              return (
                <li
                  key={a.id}
                  // 고른 앨범 — 관리자 수정 화면에서 고치는 제목 · 분류의 자리(미리보기가 테두리 + 칸 이름을 붙인다)
                  data-preview-spot={on ? 'album' : undefined}
                  className="border-b1-border border-b"
                >
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => select(a.id)}
                    // 옮긴 화면이 이 줄에 포커스를 돌려줄 때 찾는 표지
                    data-album-id={a.id}
                    onPointerEnter={() => prefetch(a.id)}
                    onFocus={() => prefetch(a.id)}
                    className={cn(
                      'duration-fast flex w-full items-center gap-3.5 rounded-r-lg border-l-[3px] px-2.5 py-3 text-left transition-colors md:gap-4 md:px-3.5 md:py-4',
                      FOCUS,
                      on
                        ? 'border-l-b1-accent bg-b1-accent-soft'
                        : 'hover:bg-b1-accent-soft/60 border-l-transparent'
                    )}
                  >
                    {/* 작은 그림도 전체 비율 그대로 — 자르지 않는다. 바로 옆 제목과 같은 내용이라 대체 글은 비운다 */}
                    <Photo
                      src={a.cover}
                      alt=""
                      // 작은 표지(46 · 61px) — 올릴 때 만든 폭별 파일 중 작은 것을 받는다
                      sizes="61px"
                      className="bg-b1-surface h-[62px] w-[46px] shrink-0 object-contain md:h-[82px] md:w-[61px]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="text-b1-sub text-caption block">{a.category}</span>
                      <span
                        className={cn(
                          'text-body md:text-title mt-0.5 block leading-normal font-semibold wrap-anywhere',
                          on ? 'text-b1-accent' : 'text-b1-text'
                        )}
                      >
                        {a.title}
                      </span>
                    </span>
                    <ChevronRight aria-hidden className="text-b1-sub size-[17px] shrink-0" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div
          ref={displayRef}
          tabIndex={-1}
          role="region"
          aria-label="고른 행사 미리보기"
          // 관리자 수정 화면에서 고치는 사진의 자리
          data-preview-spot="images"
          // 다른 앨범을 받는 동안 흐리게 — 표지는 목록 데이터로 이미 바뀌었고 사진 전부를 받는 중
          aria-busy={loading || undefined}
          className={cn('min-w-0 rounded-xl', DIM_BASE, FOCUS, loading && DIMMED)}
        >
          {album ? (
            <>
              {/* 사진과 글을 편집한 세로 화보 — 틀에 맞춰 자르지 않고 전체 비율 그대로 */}
              <div className="bg-b1-placeholder flex justify-center rounded-xl p-5 md:p-7 lg:h-[600px]">
                <Photo
                  key={album.cover.src}
                  src={album.cover}
                  alt={`${album.title} 화보`}
                  // 표지는 넓은 화면 816px(오른쪽 칸 폭) · 그 밖 520px 까지 — 폭별 파일 중 맞는 것(크게 보기는 원본). 페이지의 첫 큰 그림이라 먼저 받는다
                  sizes="(min-width: 1024px) 816px, (min-width: 600px) 520px, 100vw"
                  fetchPriority="high"
                  loading="eager"
                  className="h-auto max-h-full w-full max-w-[520px] object-contain shadow-sm lg:w-auto lg:max-w-full"
                />
              </div>
              <div className="flex items-center justify-between gap-3 pt-4">
                <p className="text-b1-sub text-body-sm min-w-0">{albumMeta(album)}</p>
                <button
                  type="button"
                  // 받지 않은 앨범이면 누르기 전에 미리 받아 둔다 — 받는 동안은 «여는 중»
                  onPointerEnter={() => !images && prefetch(album.id)}
                  onFocus={() => !images && prefetch(album.id)}
                  aria-disabled={waiting || undefined}
                  onClick={() => {
                    if (images) setViewerOpen(true);
                    else if (!waiting) {
                      setOpenWhenLoaded(album.id);
                      go(album.id);
                    }
                  }}
                  className={cn(
                    OUTLINE_BTN,
                    FOCUS,
                    'text-label min-h-11 shrink-0 px-4 whitespace-nowrap'
                  )}
                >
                  <Maximize2 aria-hidden className="size-4" />
                  {waiting ? '여는 중…' : '크게 보기'}
                </button>
              </div>
              <ImageViewer
                key={viewerRound}
                open={viewerShown}
                onOpenChangeComplete={onViewerOpened}
                onOpenChange={onViewerOpenChange}
                title={album.title}
                images={images ?? [album.cover]}
                index={viewerIndex}
                onIndex={setViewerIndex}
                alt={i => `${album.title} 화보 ${i + 1}`}
                downloadName={i => `성복교회 ${album.title} ${i + 1}`}
              />
            </>
          ) : (
            <Empty className="bg-card border">
              <EmptyHeader>
                <EmptyTitle role="heading" aria-level={3}>
                  찾으시는 기록이 없습니다.
                </EmptyTitle>
              </EmptyHeader>
              <EmptyContent>
                <button
                  type="button"
                  onClick={() => {
                    reset();
                    // 누른 버튼은 목록이 돌아오면서 사라진다 — 포커스를 미리보기 영역에 남긴다
                    displayRef.current?.focus({ preventScroll: true });
                  }}
                  className={cn(OUTLINE_BTN, FOCUS, 'text-label min-h-11 px-4')}
                >
                  전체 기록 보기
                </button>
              </EmptyContent>
            </Empty>
          )}
        </div>
      </div>
    </section>
  );
};
