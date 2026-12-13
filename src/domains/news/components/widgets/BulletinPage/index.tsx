'use client';

import {
  issueLabel,
  issueLongDate,
  issueStatus,
  issueYears,
} from '@/domains/news/api/bulletinList';
import type { BulletinIssue, BulletinRef } from '@/domains/news/api/news.types';
import { DIM_BASE, DIMMED, useDetailSelect } from '@/domains/news/api/useDetailSelect';
import { ImageViewer } from '@/shared/components/features/ImageViewer';
import {
  SpreadImage,
  type SpreadSide,
  type SpreadView,
} from '@/shared/components/features/ImageViewer/SpreadImage';
import { IssueList } from '@/domains/news/components/widgets/BulletinPage/IssueList';
import { FOCUS, OUTLINE_BTN, PILL } from '@/shared/components/ui/controlStyles';
import { PageStepper, Segmented } from '@/shared/components/features/ViewerControls';
import { useMediaQuery } from '@/shared/lib/hooks/useMediaQuery';
import { cn } from '@/shared/lib/utils';
import { BookOpen, ChevronDown, ChevronRight, Maximize2, X } from 'lucide-react';
import { Photo } from '@/shared/components/features/Photo';
import { Dialog } from '@base-ui/react/dialog';
import { useOnHide } from '@/shared/lib/hooks/useOnHide';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useKeptState } from '@/shared/lib/hooks/useKeptState';

interface Props {
  /** 공개된 주보의 목록(날짜만) — 최신 주일부터(newsRepository.issues → toIssueRef) */
  issues: readonly BulletinRef[];
  /** 펼친 호 — 쪽 그림은 이 호의 것만 받는다(글이 쌓여도 화면이 커지지 않게, 최적화 R5). 없으면 null */
  issue: BulletinIssue | null;
  /** 호의 주소(`${basePath}/날짜`) — 다른 호를 고르면 그 주소로 옮긴다(공유 · 새로고침 · 뒤로 가기) */
  basePath: string;
}

// 주보 그림이 페이지에 그려지는 폭(next/image sizes) — 열람부는 왼쪽 목록(200 · 224px)과 여백을 뺀 폭(넓은 화면 1000px 안팎).
// 한 면은 그림이 틀의 두 배이고, md 이상은 틀(단추)이 열람부의 65%
const SPREAD_SIZES: Record<SpreadView, string> = {
  spread:
    '(min-width: 1500px) 1050px, (min-width: 1024px) calc(88vw - 274px), (min-width: 768px) calc(88vw - 250px), 92vw',
  half: '(min-width: 1500px) 1365px, (min-width: 1024px) calc(115vw - 356px), (min-width: 768px) calc(115vw - 325px), 180vw',
  auto: '(min-width: 1500px) 1050px, (min-width: 1024px) calc(88vw - 274px), (min-width: 768px) calc(88vw - 250px), 180vw',
};

// md(768) 미만 — «한 면» 이 기본인 폭. 모양은 CSS 가 가르고(SpreadImage auto), 이 값은 버튼의 눌림 상태에만 쓴다
const NARROW = '(max-width: 767px)';

/**
 * 주보 — B안 «바로 읽기». 들어오면 최신 주보가 펼쳐져 있고, 다른 호는 PC 는 왼쪽 연도별 접이식 목록에서,
 * 휴대폰은 «다른 주보 보기» 바텀시트(연도 탭 + 월별 목록)에서 고른다(셀렉트박스 없음).
 * 그림 한 장이 펼친 두 면이라 «한 면 / 양면», «왼쪽 / 오른쪽» 을 고정된 선택 버튼으로 둔다. «크게 보기» 는 하나.
 * 다른 호를 고르면 그 호의 주소로 옮긴다(기록을 쌓지 않고 스크롤은 그대로 — useDetailSelect). 서버는 목록(날짜)과
 * 펼칠 호의 쪽 그림만 보낸다. 받는 동안 보던 호를 흐리게 두고 목록의 고름 표시는 바로 옮긴다.
 */
export const BulletinPage = ({ issues, issue, basePath }: Props) => {
  const latest = issues[0];
  const { selectedId, loading, select, prefetch } = useDetailSelect(basePath, issue?.id);
  // 화면 상태는 news/bulletin 레이아웃에 둔다(useKeptState) — 다른 호로 옮기면 화면이 새로 만들어지거나(처음 연 호),
  // Next 가 숨겨 둔 화면이 다시 보인다(최근 연 호). 한 면/양면은 호와 상관없이 남고, 장 번호 · 보는 면은 «그 호의 값» 으로
  // 두어 호를 고르면 첫 장 · 표지 면(첫 장의 오른쪽)부터 — 다시 보인 화면도 떠날 때의 장 번호로 돌아가지 않는다(goTo)
  const [view, setView] = useKeptState<SpreadView>('bulletin:view', 'auto');
  const [pages, setPages] = useKeptState<Readonly<Record<string, number>>>('bulletin:pages', {});
  const [sides, setSides] = useKeptState<Readonly<Record<string, SpreadSide>>>(
    'bulletin:sides',
    {}
  );
  const page = (issue && pages[issue.id]) ?? 0;
  const side: SpreadSide = (issue && sides[issue.id]) ?? 'right';
  const setPage = (p: number) => {
    if (issue) setPages(m => ({ ...m, [issue.id]: p }));
  };
  const setSide = (v: SpreadSide) => {
    if (issue) setSides(m => ({ ...m, [issue.id]: v }));
  };
  // PC 왼쪽 목록의 스크롤 — 고르면 화면이 새로 만들어져 0 으로 돌아가므로, 떠날 때 담아 두고 도착한 화면이 되살린다
  const [railTop, setRailTop] = useKeptState('bulletin:railTop', 0);
  const railRef = useRef<HTMLElement>(null);
  /** 다른 호로 — 도착할 호의 장 번호 · 보는 면은 지운다(첫 장 · 표지 면부터). 흐린 채 남는 지금 호는 그대로 */
  const goTo = (id: string) => {
    if (id === selectedId) return; // 보고 있는 호를 다시 누름 — 옮기지 않으니 장 번호도 그대로
    setRailTop(railRef.current?.scrollTop ?? 0);
    const without = <T,>(m: Readonly<Record<string, T>>) =>
      Object.fromEntries(Object.entries(m).filter(([k]) => k !== id));
    setPages(without);
    setSides(without);
    select(id);
  };
  // 고른 뒤 키보드 · 낭독기 위치 — 옮긴 화면이 누른 줄(PC 목록) · «다른 주보 보기»(휴대폰 바텀시트)에 돌려준다
  // (Next 는 옮긴 뒤 포커스를 건드리지 않아, 두지 않으면 누른 줄이 사라지며 문서 맨 위로 떨어진다)
  const [focusTo, setFocusTo] = useKeptState<{ to: 'row' | 'picker'; id: string } | null>(
    'bulletin:focus',
    null
  );
  const rootRef = useRef<HTMLElement>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  // 다른 화면으로 가면(Next 가 이 화면을 숨겨 둔다) 닫는다 — 돌아왔을 때 크게 보기가 열린 채 화면을 덮지 않게(2026-12-12)
  const round = useOnHide(() => {
    setViewerOpen(false);
    setPickerOpen(false);
  });
  const narrow = useMediaQuery(NARROW);
  const railId = useId();
  const pickerTriggerRef = useRef<HTMLButtonElement>(null);

  const years = useMemo(() => issueYears(issues), [issues]);
  const year = issue?.date.slice(0, 4) ?? '';
  // PC 접이식 목록에서 펼쳐 둔 연도 — 보고 있는 호의 연도는 늘 펼친다. 바텀시트의 연도 탭
  const [openYears, setOpenYears] = useKeptState<ReadonlySet<string>>(
    'bulletin:openYears',
    new Set()
  );
  const [pickerYear, setPickerYear] = useState(year);

  // 목록 스크롤을 되살리고, 펼친 호의 줄이 목록 안에 보이게(목록 안에서만 — 창 스크롤은 그대로). 휴대폰은 목록이 숨어 있어 건너뛴다
  useLayoutEffect(() => {
    const nav = railRef.current;
    if (!nav || !issue || nav.clientHeight === 0) return;
    nav.scrollTop = railTop;
    const row = nav.querySelector<HTMLElement>(`[data-issue-id="${CSS.escape(issue.id)}"]`);
    if (!row) return;
    const top = row.getBoundingClientRect().top - nav.getBoundingClientRect().top;
    if (top < 0 || top + row.offsetHeight > nav.clientHeight)
      nav.scrollTop += top - (nav.clientHeight - row.offsetHeight) / 2;
    // 도착한 호마다 한 번 — 목록을 넘겨 보는 동안 되돌리지 않는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issue?.id]);

  useLayoutEffect(() => {
    if (!focusTo || focusTo.id !== issue?.id) return;
    setFocusTo(null);
    const el =
      focusTo.to === 'picker'
        ? pickerTriggerRef.current
        : rootRef.current?.querySelector<HTMLElement>(
            `[data-issue-id="${CSS.escape(focusTo.id)}"]`
          );
    el?.focus({ preventScroll: true });
  }, [focusTo, issue?.id, setFocusTo]);

  if (!issue) return <p className="text-b1-sub py-10">아직 등록된 주보가 없습니다.</p>;

  const half = view === 'auto' ? narrow : view === 'half';
  const current = issue.pages[page] ?? issue.pages[0];
  const longDate = issueLongDate(issue.date);

  const toggleYear = (y: string) =>
    setOpenYears(prev => {
      const next = new Set(prev);
      if (next.has(y)) next.delete(y);
      else next.add(y);
      return next;
    });

  return (
    <section
      ref={rootRef}
      aria-label="주보 열람"
      className="border-b1-border bg-b1-placeholder overflow-hidden rounded-2xl border max-md:-mx-1"
    >
      {/* 다른 호를 받는 동안 보던 호(머리 · 열람부)만 흐리고 낭독기에 알린다 — 누른 목록은 그대로(고름 표시는 이미 옮겨 갔다) */}
      <div
        aria-busy={loading || undefined}
        // data-preview-spot — 관리자 수정 화면에서 고치는 칸의 자리(미리보기가 테두리 + 칸 이름을 붙인다)
        data-preview-spot="issue"
        className={cn(
          'border-b1-border bg-b1-surface flex items-center justify-between gap-3 border-b px-4 py-4 md:px-6 md:py-5',
          DIM_BASE,
          loading && DIMMED
        )}
      >
        <div className="min-w-0">
          <h2 className="text-b1-text text-h3 font-bold tracking-[-0.02em] whitespace-nowrap">
            {issueLabel(issue.date)}
          </h2>
          <p className="text-b1-sub text-caption mt-0.5">
            {year}년 · {issueStatus(issue, issues)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setViewerOpen(true)}
          className={cn(OUTLINE_BTN, FOCUS, 'text-label min-h-11 shrink-0 px-4 whitespace-nowrap')}
        >
          <Maximize2 aria-hidden className="size-4" />
          크게 보기
        </button>
      </div>

      {/* 휴대폰: 왼쪽 목록 대신 바텀시트를 여는 한 줄 */}
      <button
        ref={pickerTriggerRef}
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setPickerYear(year);
          setPickerOpen(true);
        }}
        className={cn(
          'border-b1-border bg-b1-surface text-b1-accent text-label hover:bg-b1-accent-soft duration-fast flex min-h-12 w-full items-center gap-2 border-b px-4 font-semibold transition-colors md:hidden',
          FOCUS,
          'focus-visible:ring-offset-0 focus-visible:ring-inset'
        )}
      >
        <BookOpen aria-hidden className="size-[17px]" />
        다른 주보 보기
        <ChevronRight aria-hidden className="ml-auto size-4" />
      </button>

      <div className="md:grid md:grid-cols-[200px_minmax(0,1fr)] lg:grid-cols-[224px_minmax(0,1fr)]">
        {/* PC·태블릿: 연도별 접이식 목록. 바탕은 열람부 높이만큼 채우고 목록만 안에서 스크롤한다 — 호가 쌓여도 상자가 길어지지 않게 */}
        <div className="border-b1-border bg-b1-bg hidden border-r md:block">
          <nav
            ref={railRef}
            aria-labelledby={railId}
            data-lenis-prevent
            className="max-h-[820px] [scrollbar-width:thin] overflow-y-auto px-3 py-5"
          >
            <p id={railId} className="text-b1-text text-label mb-2 px-2.5 font-bold">
              다른 주보 보기
            </p>
            {years.map(y => {
              const open = y.year === year || openYears.has(y.year);
              const panelId = `${railId}-${y.year}`;
              return (
                <div key={y.year} className="border-b1-border border-t">
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={panelId}
                    // 보고 있는 호의 연도는 접지 않는다 — 고른 호가 목록에서 사라지지 않게
                    aria-disabled={y.year === year}
                    onClick={() => y.year !== year && toggleYear(y.year)}
                    className={cn(
                      'text-b1-text text-label flex min-h-12 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left font-bold',
                      FOCUS
                    )}
                  >
                    <span>{y.year}년</span>
                    <span className="text-b1-sub text-caption flex items-center gap-1.5 font-normal">
                      {y.count}개 호
                      <ChevronDown
                        aria-hidden
                        className={cn(
                          'duration-fast size-3.5 transition-transform motion-reduce:transition-none',
                          open && 'rotate-180'
                        )}
                      />
                    </span>
                  </button>
                  <div id={panelId} hidden={!open}>
                    <IssueList
                      months={y.months}
                      selectedId={selectedId ?? ''}
                      latestId={latest?.id}
                      onSelect={id => {
                        setFocusTo({ to: 'row', id });
                        goTo(id);
                      }}
                      onIntent={prefetch}
                    />
                  </div>
                </div>
              );
            })}
          </nav>
        </div>

        <div
          aria-busy={loading || undefined}
          data-preview-spot="pages"
          className={cn('min-w-0 px-3 py-4 md:px-6 md:py-5', DIM_BASE, loading && DIMMED)}
        >
          <div className="flex items-center justify-between gap-2">
            <PageStepper
              noun="장"
              unit="장"
              index={page}
              count={issue.pages.length}
              onChange={setPage}
            />
            <Segmented
              label="주보 보기 방식"
              value={half ? 'half' : 'spread'}
              options={[
                { value: 'half', label: '한 면' },
                { value: 'spread', label: '양면' },
              ]}
              onChange={setView}
            />
          </div>
          {/* 한 면일 때만 — 고르기 전(auto)에는 휴대폰에서만 보인다(CSS). 스크립트가 붙기 전에도 모양이 맞다 */}
          {(view === 'auto' || half) && (
            <div
              className={cn(
                'mt-2.5 flex items-center justify-between gap-3 md:justify-end',
                view === 'auto' && 'md:hidden'
              )}
            >
              <span className="text-b1-sub text-caption">보는 면</span>
              <Segmented
                label="표시할 면"
                value={side}
                options={[
                  { value: 'left', label: '왼쪽' },
                  { value: 'right', label: '오른쪽' },
                ]}
                onChange={setSide}
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => setViewerOpen(true)}
            aria-label={`${longDate} 주보 ${page + 1}번째 장 크게 보기`}
            className={cn(
              'mt-3.5 block w-full cursor-zoom-in shadow-md',
              // 한 면은 넓은 화면에서 종이 한 장 폭으로만
              view === 'half' && 'md:mx-auto md:w-[65%]',
              FOCUS
            )}
          >
            <SpreadImage
              key={current.src}
              image={current}
              alt={`${longDate} 주보 ${page + 1}번째 장`}
              view={view}
              side={side}
              preload={page === 0}
              // 페이지 안은 폭별 파일 — 그려지는 폭(한 면은 그림이 틀의 두 배). 큰 원본은 «크게 보기» 만 받는다
              sizes={SPREAD_SIZES[view]}
            />
          </button>
          {/* 휴대폰은 바로 위에 «크게 보기» 가 보여 같은 안내를 되풀이하지 않는다 */}
          <p className="text-b1-sub text-caption mt-3 max-md:hidden">
            그림을 누르면 크게 볼 수 있습니다.
          </p>

          {issue.pages.length > 1 && (
            <ul
              aria-label="주보 장 선택"
              data-lenis-prevent
              className="m-0 mt-4 flex [scrollbar-width:thin] list-none gap-2.5 overflow-x-auto p-1"
            >
              {issue.pages.map((img, i) => (
                <li key={img.src} className="shrink-0">
                  <button
                    type="button"
                    aria-pressed={i === page}
                    aria-label={`${i + 1}번째 장 보기`}
                    onClick={() => setPage(i)}
                    className={cn(
                      'block w-[92px] rounded-lg border-2 p-1 md:w-[112px]',
                      FOCUS,
                      i === page ? 'border-b1-accent bg-b1-surface' : 'border-transparent'
                    )}
                  >
                    <Photo
                      src={img}
                      alt=""
                      // 장 고르기 썸네일(92 · 112px) — 폭별 파일 중 작은 것(본문은 그려지는 폭의 폭별 파일, 크게 보기만 원본)
                      sizes="112px"
                      className="bg-b1-surface h-auto w-full"
                    />
                    <span className="text-b1-sub text-caption mt-1 block tabular-nums">
                      {i + 1} / {issue.pages.length}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* 휴대폰 바텀시트 — 연도 탭 + 월별 목록. 고르면 닫히고 포커스는 연 버튼으로 돌아간다(Base UI Dialog) */}
      <Dialog.Root key={`picker-${round}`} open={pickerOpen} onOpenChange={setPickerOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop
            data-lenis-prevent
            className="bg-b1-text/50 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-[60] motion-reduce:animate-none"
          />
          <Dialog.Popup
            data-lenis-prevent
            // 고른 뒤에도 «다른 주보 보기» 로 — 이어서 또 고를 수 있게
            finalFocus={pickerTriggerRef}
            className="bg-b1-surface data-open:animate-in data-open:slide-in-from-bottom data-closed:animate-out data-closed:slide-out-to-bottom fixed inset-x-0 bottom-0 z-[60] flex max-h-[82dvh] flex-col rounded-t-2xl pb-[env(safe-area-inset-bottom)] shadow-lg outline-hidden motion-reduce:animate-none"
          >
            <header className="border-b1-border flex shrink-0 items-center justify-between gap-4 border-b py-2.5 pr-2.5 pl-4">
              <Dialog.Title className="text-b1-text text-h3 font-bold tracking-[-0.02em]">
                주보 모아보기
              </Dialog.Title>
              <Dialog.Close
                aria-label="주보 목록 닫기"
                className={cn('text-b1-text grid size-11 place-items-center rounded-lg', FOCUS)}
              >
                <X aria-hidden className="size-5" />
              </Dialog.Close>
            </header>
            <div
              role="group"
              aria-label="주보 연도"
              className="border-b1-border flex shrink-0 [scrollbar-width:none] gap-1.5 overflow-x-auto border-b px-4 py-3 [&::-webkit-scrollbar]:hidden"
            >
              {years.map(y => (
                <button
                  key={y.year}
                  type="button"
                  aria-pressed={y.year === pickerYear}
                  onClick={() => setPickerYear(y.year)}
                  className={cn(
                    PILL,
                    FOCUS,
                    'text-label h-11 px-4',
                    y.year === pickerYear
                      ? 'border-b1-accent-soft bg-b1-accent-soft text-b1-accent font-bold'
                      : 'text-b1-sub'
                  )}
                >
                  {y.year}년
                </button>
              ))}
            </div>
            <div
              data-lenis-prevent
              className="min-h-0 overflow-y-auto overscroll-contain px-2.5 pb-4"
            >
              <IssueList
                months={years.find(y => y.year === pickerYear)?.months ?? []}
                selectedId={selectedId ?? ''}
                onIntent={prefetch}
                latestId={latest?.id}
                onSelect={id => {
                  setFocusTo({ to: 'picker', id });
                  goTo(id);
                  setPickerOpen(false);
                }}
                roomy
              />
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>

      <ImageViewer
        key={`viewer-${round}`}
        open={viewerOpen}
        onOpenChange={setViewerOpen}
        title={`${longDate} 주보`}
        images={issue.pages}
        index={page}
        onIndex={setPage}
        alt={i => `${longDate} 주보 ${i + 1}번째 장`}
        downloadName={i => `성복교회 주보 ${issue.date} ${i + 1}`}
        spread={{
          half,
          side,
          onHalf: h => setView(h ? 'half' : 'spread'),
          onSide: setSide,
        }}
      />
    </section>
  );
};
