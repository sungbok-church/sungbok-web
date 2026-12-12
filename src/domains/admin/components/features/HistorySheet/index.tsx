'use client';

import {
  type HistoryItem,
  type HistoryTarget,
  loadHistory,
} from '@/domains/admin/api/actions/historyActions';
import { DatePicker } from '@/domains/admin/components/features/DateField';
import { formatAdminTime } from '@/domains/admin/lib/adminTime';
import {
  filterHistoryRows,
  type HistoryFilter,
  historyOptions,
  toHistoryRows,
} from '@/domains/admin/lib/historyRows';
import { Alert, AlertDescription } from '@/shared/components/ui/alert';
import { Button } from '@/shared/components/ui/button';
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from '@/shared/components/ui/empty';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/shared/components/ui/sheet';
import { Spinner } from '@/shared/components/ui/spinner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';
import { cn } from '@/shared/lib/utils';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  HistoryIcon,
  RotateCcwIcon,
} from 'lucide-react';
import { useOnHide } from '@/shared/lib/hooks/useOnHide';
import { useEffect, useEffectEvent, useRef, useState, useTransition } from 'react';

type Loaded = {
  items: HistoryItem[];
  names: Record<string, string>;
  rowNames: Record<string, string>;
  hasMore: boolean;
};

type Props = HistoryTarget & {
  /** 창 제목에 쓰는 대상 이름(«홍길동», «콘텐츠 담당», «메뉴 관리») */
  subject: string;
} & (
    | { open?: never; onOpenChange?: never }
    /** 버튼 없이 밖에서 연다(상세 머리의 «더 보기» 메뉴) — 창은 메뉴 밖에 둔다 */
    | { open: boolean; onOpenChange: (open: boolean) => void }
  );

const ALL = '__all__';
const PAGE_SIZE = 10;
const NO_FILTER: HistoryFilter = { actor: null, field: null, from: '', to: '' };

/** «사용자 전체 ▾» — 목록 화면의 거르기와 같은 모양 */
const PickFilter = ({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | null;
  options: readonly string[];
  onChange: (value: string | null) => void;
}) => (
  <Select
    items={[{ value: ALL, label: '전체' }, ...options.map(o => ({ value: o, label: o }))]}
    value={value ?? ALL}
    onValueChange={v => onChange(!v || v === ALL ? null : String(v))}
  >
    <SelectTrigger aria-label={label}>
      <span className="text-muted-foreground">{label}</span>
      <SelectValue />
    </SelectTrigger>
    <SelectContent alignItemWithTrigger={false} align="start">
      <SelectGroup>
        <SelectItem value={ALL}>전체</SelectItem>
        {options.map(o => (
          <SelectItem key={o} value={o}>
            {o}
          </SelectItem>
        ))}
      </SelectGroup>
    </SelectContent>
  </Select>
);

/**
 * «변경 이력» 버튼 — 누르면 오른쪽에 넓은 창이 열리고 그때 이력을 읽는다(설계 6.7). 전체 이력 화면 · 메뉴는 두지 않는다 —
 * 글마다 그 글의 이력만(2026-12-01 사용자). 고정 칸 표(일시 · 사용자 · 작업 · 항목 · 이전 값 · 변경 값, 한 번 저장에 여러
 * 칸이면 칸마다 한 줄 — 일시 · 사용자 · 작업은 첫 줄에만) + 거르기(사용자 · 항목 · 기간) + 10건씩 쪽 넘김(등록 · 삭제는 칸마다 한 줄 — 2026-12-07).
 * rowId 가 있으면 한 건(상세), 없으면 그 화면 전체(목록만 있는 메뉴 · 코드).
 * open 을 주면 버튼 없이 밖에서 연다. 버튼 · 메뉴 항목은 그 메뉴의 «변경 이력 보기» 권한이 있을 때만 그린다(서버도 다시 확인한다).
 */
export const HistorySheet = ({ subject, open: openProp, onOpenChange, ...target }: Props) => {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = openProp ?? ownOpen;
  const setOpen = onOpenChange ?? setOwnOpen;
  const round = useOnHide(() => setOwnOpen(false)); // 밖에서 여는 창은 연 쪽이 닫는다
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<HistoryFilter>(NO_FILTER);
  const [page, setPage] = useState(1);
  // 쪽을 넘기면 창 맨 위로 — 아래 쪽 번호를 누른 자리에 머물면 새 쪽의 첫 줄이 화면 위로 밀려 보이지 않는다
  const scroller = useRef<HTMLDivElement>(null);
  const goTo = (n: number) => {
    setPage(n);
    scroller.current?.scrollTo({ top: 0 });
  };
  const [pending, startTransition] = useTransition();

  const load = useEffectEvent(() =>
    startTransition(async () => {
      setError(null);
      setFilter(NO_FILTER);
      setPage(1);
      const result = await loadHistory(target);
      if (result.ok && result.data) setLoaded(result.data);
      else if (!result.ok) setError(result.error.message);
    })
  );
  // 열릴 때마다 새로 읽는다 — 버튼으로 열든 밖에서 열든 같다
  useEffect(() => {
    if (open) load();
  }, [open]);

  const all = loaded
    ? toHistoryRows(loaded.items, loaded.names, target.rowId ? target.table : null, loaded.rowNames)
    : [];
  const options = historyOptions(all);
  const rows = filterHistoryRows(all, filter);
  // 쪽은 건(저장 한 번)으로 나눈다 — 등록 · 삭제를 칸마다 한 줄로 풀어 한 건이 여러 줄이라, 줄로 나누면 한 건이 두 쪽으로 갈린다
  const entries = [...new Set(rows.map(r => r.entryId))];
  const pages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const onPage = new Set(entries.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE));
  const shown = rows.filter(r => onPage.has(r.entryId));
  const filtered = JSON.stringify(filter) !== JSON.stringify(NO_FILTER);
  const update = (patch: Partial<HistoryFilter>) => {
    setFilter(f => ({ ...f, ...patch }));
    setPage(1);
  };

  return (
    <Sheet key={round} open={open} onOpenChange={setOpen}>
      {openProp === undefined && (
        <SheetTrigger render={<Button variant="outline" />}>
          <HistoryIcon data-icon="inline-start" />
          변경 이력
        </SheetTrigger>
      )}
      <SheetContent className="data-[side=right]:w-full data-[side=right]:sm:max-w-3xl">
        <SheetHeader>
          <SheetTitle>변경 이력</SheetTitle>
          <SheetDescription>{subject} · 최신순</SheetDescription>
        </SheetHeader>
        <div ref={scroller} className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 pb-6">
          {pending && !loaded && (
            <div className="text-muted-foreground flex items-center gap-2 text-sm">
              <Spinner /> 불러오는 중
            </div>
          )}
          {error && (
            <Alert variant="destructive">
              <CircleAlertIcon aria-hidden />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {loaded && all.length === 0 && (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>아직 기록이 없습니다</EmptyTitle>
              </EmptyHeader>
            </Empty>
          )}
          {all.length > 0 && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <PickFilter
                  label="사용자"
                  value={filter.actor}
                  options={options.actors}
                  onChange={actor => update({ actor })}
                />
                <PickFilter
                  label="항목"
                  value={filter.field}
                  options={options.fields}
                  onChange={field => update({ field })}
                />
                <div className="flex items-center gap-1">
                  <DatePicker
                    id="history-from"
                    aria-label="시작일"
                    placeholder="시작일"
                    value={filter.from}
                    max={filter.to || undefined}
                    onChange={from => update({ from })}
                    className="w-36"
                  />
                  <span aria-hidden className="text-muted-foreground text-sm">
                    ~
                  </span>
                  <DatePicker
                    id="history-to"
                    aria-label="끝일"
                    placeholder="끝일"
                    value={filter.to}
                    min={filter.from || undefined}
                    onChange={to => update({ to })}
                    className="w-36"
                  />
                </div>
                {filtered && (
                  <Button variant="ghost" onClick={() => update(NO_FILTER)}>
                    <RotateCcwIcon data-icon="inline-start" />
                    초기화
                  </Button>
                )}
              </div>

              {rows.length === 0 ? (
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyTitle>조건에 맞는 기록이 없습니다</EmptyTitle>
                  </EmptyHeader>
                  <EmptyContent>
                    <Button variant="outline" onClick={() => update(NO_FILTER)}>
                      조건 초기화
                    </Button>
                  </EmptyContent>
                </Empty>
              ) : (
                <>
                  {/* 목록 화면(AdminTable)처럼 «총 N건» 은 표 위에 */}
                  <span className="text-muted-foreground text-sm tabular-nums">
                    총 {new Set(rows.map(r => r.entryId)).size}건
                  </span>
                  {/* 칸 너비를 지키고(table-fixed) 좁은 화면에서는 표를 옆으로 민다 — 값 칸이 한 글자 폭으로 눌리지 않게.
                      줄어들지 않게(shrink-0) — 줄면 넘친 줄을 잘라 창이 스크롤되지 않았다(2026-12-07) */}
                  <div className="shrink-0 overflow-hidden rounded-lg border">
                    <Table className="min-w-[44rem] table-fixed">
                      <TableHeader className="bg-muted">
                        <TableRow>
                          <TableHead className="w-36">일시</TableHead>
                          <TableHead className="w-20">사용자</TableHead>
                          <TableHead className="w-16">작업</TableHead>
                          {/* 항목 앞에 어느 줄인지(«금요 생수의 강 · 종류»)가 붙어 조금 넓게 */}
                          <TableHead className="w-44">항목</TableHead>
                          <TableHead>이전 값</TableHead>
                          <TableHead>변경 값</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {shown.map((r, i) => {
                          // 같은 저장의 이어지는 줄은 앞 칸을 비워 한 건으로 묶어 보인다(쪽의 첫 줄은 늘 채운다)
                          const head = i === 0 || shown[i - 1].entryId !== r.entryId;
                          return (
                            <TableRow
                              key={r.key}
                              className={cn(shown[i + 1]?.entryId === r.entryId && 'border-b-0')}
                            >
                              <TableCell className="text-muted-foreground align-top tabular-nums">
                                {/* 같은 저장의 이어지는 줄도 낭독기에는 읽어 준다 */}
                                <time dateTime={r.at} className={head ? undefined : 'sr-only'}>
                                  {formatAdminTime(r.at)}
                                </time>
                              </TableCell>
                              <TableCell className="align-top">
                                <span className={head ? undefined : 'sr-only'}>{r.actor}</span>
                              </TableCell>
                              <TableCell className="align-top">
                                <span className={head ? undefined : 'sr-only'}>{r.work}</span>
                              </TableCell>
                              <TableCell className="align-top wrap-anywhere whitespace-normal">
                                {/* 어느 줄인지는 칸 이름 위에 흐리게 — 같은 건에서 앞 줄과 같으면 낭독기에만 */}
                                {r.who && (
                                  <span
                                    className={cn(
                                      'text-muted-foreground block text-xs',
                                      !head && shown[i - 1].who === r.who && 'sr-only'
                                    )}
                                  >
                                    {r.who}
                                  </span>
                                )}
                                {r.field ?? <span className="text-muted-foreground">—</span>}
                              </TableCell>
                              <TableCell className="text-muted-foreground align-top wrap-anywhere whitespace-normal">
                                {r.before || '—'}
                              </TableCell>
                              <TableCell className="align-top font-medium wrap-anywhere whitespace-normal">
                                {r.after || (
                                  <span className="text-muted-foreground font-normal">—</span>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                  {pages > 1 && (
                    <div className="flex justify-end">
                      <nav aria-label="쪽 넘기기" className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="icon"
                          aria-label="이전 쪽"
                          disabled={current <= 1}
                          onClick={() => goTo(current - 1)}
                        >
                          <ChevronLeftIcon />
                        </Button>
                        {Array.from({ length: pages }, (_, n) => n + 1)
                          .filter(n => n === 1 || n === pages || Math.abs(n - current) <= 2)
                          .map((n, k, list) => (
                            <span key={n} className="flex items-center gap-1">
                              {k > 0 && n - list[k - 1] > 1 && (
                                <span aria-hidden className="text-muted-foreground px-1">
                                  …
                                </span>
                              )}
                              <Button
                                variant={n === current ? 'default' : 'ghost'}
                                size="icon"
                                aria-current={n === current ? 'page' : undefined}
                                onClick={() => goTo(n)}
                              >
                                {n}
                              </Button>
                            </span>
                          ))}
                        <Button
                          variant="outline"
                          size="icon"
                          aria-label="다음 쪽"
                          disabled={current >= pages}
                          onClick={() => goTo(current + 1)}
                        >
                          <ChevronRightIcon />
                        </Button>
                      </nav>
                    </div>
                  )}
                  {loaded?.hasMore && (
                    <p className="text-muted-foreground text-xs">
                      최근 {loaded.items.length}번의 변경까지 보입니다.
                    </p>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};
