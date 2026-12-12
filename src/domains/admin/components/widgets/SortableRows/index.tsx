'use client';

import {
  deleteCategory,
  deleteCode,
  reorderCategories,
  reorderCodes,
  updateCategory,
  updateCode,
} from '@/domains/admin/api/actions/itemActions';
import { ConfirmAction } from '@/domains/admin/components/features/ConfirmAction';
import { reorderMenus, updateMenu } from '@/domains/admin/api/actions/menuActions';
import { useAdminAction } from '@/domains/admin/hooks/useAdminAction';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Switch } from '@/shared/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/components/ui/tooltip';
import { usePrefersReducedMotion } from '@/shared/lib/hooks/usePrefersReducedMotion';
import { reorder } from '@/shared/lib/reorder';
import { cn } from '@/shared/lib/utils';
import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  type Modifier,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDownIcon, ArrowUpIcon, GripVerticalIcon, LockIcon, Trash2Icon } from 'lucide-react';
import { IntentLink } from '@/domains/admin/components/features/IntentLink';
import { useRouter } from 'next/navigation';
import { useOnHide } from '@/shared/lib/hooks/useOnHide';
import { type ReactNode, useEffect, useId, useOptimistic, useRef, useState } from 'react';

import { SORT_INSTRUCTIONS, sortAnnouncements } from './sortAnnouncements';

export type SortableRow = {
  id: string;
  /** 지금 이름(메뉴는 바꾼 이름, 없으면 빈 값) */
  label: string;
  /** 비웠을 때 쓰는 이름(메뉴의 기본 이름) — 코드는 없다 */
  defaultLabel?: string;
  /** 둘째 칸 값(분류: slug · 코드: code) — detailHeader 를 줄 때만 보인다 */
  detail?: string;
  isActive: boolean;
  /** 사용을 끌 수 없는 줄(잠긴 메뉴 · 프로그램이 쓰는 코드) — 순서는 옮길 수 있다 */
  locked?: boolean;
  /** locked 일 때 그 까닭(풍선 도움말) */
  lockedNote?: string;
  /** 이름 칸 글자 수 한도(기본 50 — 홈페이지 메뉴는 더 짧다, DB check 와 같다) */
  maxLength?: number;
  updatedAt: string;
  /** 지울 수 있는 줄(한 번도 쓰이지 않음 + 삭제 권한 — DB 의 deletable) — 분류 · 코드만 */
  deletable?: boolean;
  /** 이름을 누르면 여는 수정 화면(관리자에서 더한 홈페이지 분류 — ADR 0034). 이름을 줄에서 고치지 않을 때만 */
  href?: string;
  /** 이름 옆 작은 글(분류의 종류 — «영상») */
  note?: string;
  /** «⋯»(영상 분류 — 이름 수정 · 삭제, ADR 0034) — «사용» 칸의 스위치 옆(칸을 늘리면 좁은 화면에서 이름 칸이 사라진다) */
  actions?: ReactNode;
};

const ACTIONS = {
  menus: { update: updateMenu, reorder: reorderMenus, remove: null },
  categories: { update: updateCategory, reorder: reorderCategories, remove: deleteCategory },
  codes: { update: updateCode, reorder: reorderCodes, remove: deleteCode },
} as const;

/** 위아래로만 끈다(옆으로 밀리지 않게) */
const verticalOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 });

const nameOf = (row: SortableRow | undefined) => (row ? row.label || row.defaultLabel || '' : '');

interface Props {
  kind: keyof typeof ACTIONS;
  rows: SortableRow[];
  editable: boolean;
  /** 사용 여부를 켜고 끌 수 있는가(기본 true) — 메뉴는 «전체 관리» 만(guard_menus). 이름 · 순서는 editable 이 정한다 */
  toggleable?: boolean;
  /** 접근성 이름에 쓰는 무리 이름(«콘텐츠 메뉴» 등) */
  caption: string;
  /** 둘째 칸 제목(분류 «영문 이름» · 코드 «코드 값») — 없으면 둘째 칸을 그리지 않는다(메뉴는 주소가 개발용이라 넘기지 않는다) */
  detailHeader?: string;
  /**
   * 이 무리에 있지만 화면에 그리지 않는 줄(왼쪽 메뉴에서 숨긴 분류 관리 · 코드 관리 — NAV_HIDDEN). 순서를 저장할 때
   * 맨 뒤에 붙인다 — DB(reorder_rows)는 무리 전부를 받아야 순서를 바꾼다
   */
  hiddenIds?: readonly string[];
  /**
   * 이름을 고칠 수 있나(기본 true). 메뉴 관리는 false — 메뉴 하나는 코드로 만든 페이지 하나라 이름은 페이지에 붙박이다
   * (바꾸고 옮기면 «가짜 등록» 이 된다, 2026-11-30 사용자). 이름은 글자로만 보인다
   */
  nameEditable?: boolean;
  /** 표 머리(이름 · 사용)를 화면에서 숨긴다(낭독기에는 남긴다) — 메뉴 관리의 하위 메뉴처럼 여러 표가 이어질 때 */
  headless?: boolean;
  /** 끝에 [삭제] 칸을 둘까(삭제 권한이 있을 때) — 단추는 지울 수 있는 줄(row.deletable)에만 */
  deleteColumn?: boolean;
  /** 줄이 없을 때 표 대신 보일 것 — 이 부품 안에서 그려야 마지막 줄을 지운 뒤에도 포커스 · 확인 창이 남는다 */
  empty?: React.ReactNode;
}

/**
 * 메뉴 관리 · 분류 관리 · 코드 관리의 한 줄 고치기 표 — 순서(손잡이를 끌어서 · 키보드로), 이름(Enter · 칸을 떠날 때 저장),
 * 사용 여부(바로 저장). 이름 · 사용 여부는 줄마다 열었을 때의 updated_at 으로 저장한다(동시 수정 막기).
 * 순서는 놓는 즉시 그 순서로 보이고 무리 전체를 한 번에 저장한다(DB 함수 reorder_rows — 한 트랜잭션). 실패하면 서버의 순서로
 * 돌아가고(useOptimistic) 지금 값을 다시 읽는다. 성공하면 Server Action 이 표를 다시 그려 보낸다.
 */
export const SortableRows = ({
  kind,
  rows,
  editable,
  toggleable = true,
  caption,
  detailHeader,
  hiddenIds = [],
  nameEditable = true,
  headless = false,
  deleteColumn = false,
  empty,
}: Props) => {
  const router = useRouter();
  const dndId = useId();
  const [ids, setOptimisticIds] = useOptimistic(rows.map(r => r.id));
  const { pending: saving, run } = useAdminAction();
  const reducedMotion = usePrefersReducedMotion();
  const sensors = useSensors(
    // 손잡이만 끈다 — 몇 px 움직여야 끌기로 본다(손가락으로 누르기만 해도 끌리지 않게)
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    // 키보드로 화면 끝 너머로 옮기면 페이지가 따라 스크롤된다 — 움직임 줄이기 설정이면 부드럽게 말고 바로(기본값 smooth)
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      scrollBehavior: reducedMotion ? 'auto' : 'smooth',
    })
  );
  const byId = new Map(rows.map(r => [r.id, r]));
  const ordered = ids.flatMap(id => byId.get(id) ?? []);
  // [삭제] 의 확인 창은 표에 하나 — 줄 안에 두면 지운 줄과 함께 사라져 포커스가 갈 곳을 잃는다
  const [deleting, setDeleting] = useState<SortableRow | null>(null);
  useOnHide(() => setDeleting(null)); // 창은 ConfirmAction 이 닫힌 채 새로 만든다
  const remove = ACTIONS[kind].remove;
  const tableRef = useRef<HTMLDivElement>(null);
  // 지운 뒤 포커스를 둘 줄(바로 아래, 없으면 위) — 지운 줄이 표에서 빠진 뒤 그 줄의 첫 조작 요소로 옮긴다(없으면 표)
  const focusAfter = useRef<{ gone: string; next: string | null } | null>(null);
  useEffect(() => {
    const pending = focusAfter.current;
    if (!pending || byId.has(pending.gone)) return;
    focusAfter.current = null;
    const target = pending.next
      ? tableRef.current?.querySelector<HTMLElement>(
          `[data-row-id="${pending.next}"] :is(button, input):not(:disabled)`
        )
      : null;
    (target ?? tableRef.current)?.focus();
  });
  // 지우지 못한 줄(그 사이 쓰이기 시작함) — 다시 읽어 그 줄의 [삭제] 가 빠지면 포커스가 갈 곳을 잃으니 같은 줄의 첫 조작 요소로.
  // 다시 읽은 줄 목록(rows)이 올 때까지 기다렸다가 한 번만 본다 — 망 · 권한 오류라 [삭제] 가 남으면 포커스도 그대로
  const focusStay = useRef<{ id: string; before: SortableRow[] } | null>(null);
  useEffect(() => {
    const stay = focusStay.current;
    if (!stay || stay.before === rows) return;
    focusStay.current = null;
    if (byId.get(stay.id)?.deletable !== false) return;
    (
      tableRef.current?.querySelector<HTMLElement>(
        `[data-row-id="${stay.id}"] :is(button, input):not(:disabled)`
      ) ?? tableRef.current
    )?.focus();
  });

  // 끌기 · 화살표가 같은 길로 저장한다 — 놓는 즉시 그 순서로 보이고, 무리 전체를 한 번에 저장한다
  const moveRow = (from: number, to: number) => {
    if (from === to || to < 0 || to >= ids.length) return;
    const next = reorder(ids, from, to);
    run(
      async () => {
        setOptimisticIds(next);
        return ACTIONS[kind].reorder({ ids: [...next, ...hiddenIds] });
      },
      result => {
        if (!result.ok) router.refresh();
      }
    );
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    moveRow(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  };
  // 화살표로 옮긴 뒤 — 끝에 닿아 누른 화살표가 꺼지면 반대쪽 화살표로 포커스를 옮긴다(화면 맨 위로 빠지지 않게)
  const moveByArrow = (id: string, d: -1 | 1) => {
    const from = ids.indexOf(id);
    const to = from + d;
    moveRow(from, to);
    const atEnd = to === 0 || to === ids.length - 1;
    if (atEnd)
      requestAnimationFrame(() =>
        tableRef.current
          ?.querySelector<HTMLElement>(
            `[data-row-id="${id}"] [data-sort="${d < 0 ? 'down' : 'up'}"]`
          )
          ?.focus()
      );
  };

  return (
    <DndContext
      id={dndId}
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[verticalOnly]}
      accessibility={{
        announcements: sortAnnouncements(ids, id => nameOf(byId.get(id))),
        screenReaderInstructions: SORT_INSTRUCTIONS,
      }}
      onDragEnd={onDragEnd}
    >
      <SortableContext
        items={ids}
        strategy={verticalListSortingStrategy}
        disabled={!editable || saving}
      >
        {ordered.length === 0 && empty !== undefined ? (
          <div
            ref={tableRef}
            tabIndex={-1}
            className="focus-visible:ring-ring/50 rounded-lg outline-none focus-visible:ring-[3px]"
          >
            {empty}
          </div>
        ) : (
          <div
            ref={tableRef}
            tabIndex={-1}
            className="focus-visible:ring-ring/50 overflow-x-auto rounded-lg border outline-none focus-visible:ring-[3px]"
          >
            {/* 칸 너비를 고정해 카드마다 같은 자리에 오게 한다. 좁은 화면은 둘째 칸을 이름 밑으로 */}
            <Table aria-label={caption} className="table-fixed">
              <TableHeader className={headless ? 'collapse' : 'bg-muted'}>
                <TableRow>
                  <TableHead className="w-28">
                    <span className="sr-only">순서</span>
                  </TableHead>
                  <TableHead className="sm:w-2/5">이름</TableHead>
                  {detailHeader && (
                    <TableHead className="hidden sm:table-cell">{detailHeader}</TableHead>
                  )}
                  <TableHead className="w-28">사용</TableHead>
                  {deleteColumn && (
                    <TableHead className="w-12">
                      <span className="sr-only">삭제</span>
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {ordered.map(row => (
                  // 줄(끌기 · 손잡이)은 id 로, 고치는 칸은 판(updatedAt)으로 새로 그린다 — 순서를 저장하면 판이 바뀌는데,
                  // 줄까지 새로 그리면 키보드로 옮긴 뒤 손잡이에 있던 포커스가 사라진다
                  <DraggableRow
                    key={row.id}
                    row={row}
                    editable={editable}
                    first={row.id === ids[0]}
                    last={row.id === ids.at(-1)}
                    onArrow={d => moveByArrow(row.id, d)}
                  >
                    <RowFields
                      nameEditable={nameEditable}
                      key={`${row.id}:${row.updatedAt}`}
                      kind={kind}
                      row={row}
                      // 순서를 저장하는 동안에는 이름 · 사용 칸도 막는다 — 순서 저장이 옮긴 줄의 판(updatedAt)을 바꿔서,
                      // 그 사이 보낸 이름 저장은 옛 판이라 «다른 사람이 먼저 고쳤습니다» 로 거절되고 고친 이름이 사라진다
                      editable={editable && !saving}
                      toggleable={toggleable}
                      showDetail={Boolean(detailHeader)}
                      deleteColumn={deleteColumn}
                      onDelete={remove && !saving ? () => setDeleting(row) : undefined}
                    />
                  </DraggableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </SortableContext>
      {remove && (
        <ConfirmAction
          kind="delete"
          open={deleting !== null}
          onOpenChange={open => {
            if (!open) setDeleting(null);
          }}
          onConfirm={async () => {
            const target = deleting;
            if (!target) return { ok: true };
            const at = ids.indexOf(target.id);
            const result = await remove({ id: target.id });
            if (result.ok)
              focusAfter.current = { gone: target.id, next: ids[at + 1] ?? ids[at - 1] ?? null };
            // 그 사이 다른 사람이 그 줄을 쓰기 시작했으면(쓴 적 있음) 지금 값을 다시 읽어 [삭제] 를 거두고 창도 닫는다
            // (열어 두면 다시 눌러도 같은 오류만 난다 — 오류는 알림으로 보인다)
            else {
              focusStay.current = { id: target.id, before: rows };
              router.refresh();
              setDeleting(null);
            }
            return result;
          }}
        />
      )}
    </DndContext>
  );
};

const DraggableRow = ({
  row,
  editable,
  first,
  last,
  onArrow,
  children,
}: {
  row: SortableRow;
  editable: boolean;
  first: boolean;
  last: boolean;
  /** 화살표로 한 칸 위(-1) · 아래(+1) — 끌기 어려운 손 · 휴대폰에서도(2026-11-30 사용자) */
  onArrow: (d: -1 | 1) => void;
  children: React.ReactNode;
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: row.id, attributes: { roleDescription: '순서를 옮길 수 있는 줄' } });
  return (
    <TableRow
      ref={setNodeRef}
      data-row-id={row.id}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      // 줄이 자리를 비켜 가는 움직임(dnd-kit 이 style 로 넣는 transition)을 움직임 줄이기 설정이면 끈다 — 인라인 style 이라 ! 로 덮는다
      className={cn(
        'motion-reduce:transition-none!',
        isDragging && 'bg-background relative z-10 shadow-md'
      )}
    >
      <TableCell className="whitespace-nowrap">
        {/* 순서 저장 중에는 SortableContext 가 끌기를 멈춘다 — 손잡이를 끄면(disabled) 키보드 포커스가 빠지므로 끄지 않는다 */}
        <Button
          ref={setActivatorNodeRef}
          variant="ghost"
          size="icon"
          aria-label={`${nameOf(row)} 순서 옮기기`}
          disabled={!editable}
          className="cursor-grab touch-none active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripVerticalIcon />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          data-sort="up"
          aria-label={`${nameOf(row)} 위로`}
          disabled={!editable || first}
          onClick={() => onArrow(-1)}
        >
          <ArrowUpIcon />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          data-sort="down"
          aria-label={`${nameOf(row)} 아래로`}
          disabled={!editable || last}
          onClick={() => onArrow(1)}
        >
          <ArrowDownIcon />
        </Button>
      </TableCell>
      {children}
    </TableRow>
  );
};

const RowFields = ({
  kind,
  row,
  nameEditable,
  editable,
  toggleable,
  showDetail,
  deleteColumn,
  onDelete,
}: {
  kind: keyof typeof ACTIONS;
  row: SortableRow;
  nameEditable: boolean;
  editable: boolean;
  toggleable: boolean;
  showDetail: boolean;
  deleteColumn: boolean;
  /** [삭제] 를 누르면(표의 확인 창을 연다) — 순서를 저장하는 중에는 없다 */
  onDelete?: () => void;
}) => {
  const router = useRouter();
  const [label, setLabel] = useState(row.label);
  const { pending, run } = useAdminAction();
  // 이 줄의 «저장된 상태»(이름 · 사용 여부 · 판). 저장이 끝나도 화면이 새로 그려지기(Server Action 의 응답)까지 row 는 옛 값이다 —
  // 그 사이에 칸을 떠나거나 다시 고치면 옛 판으로 한 번 더 저장해 «다른 사람이 먼저 고쳤습니다» 가 떴다.
  // 그래서 보낼 때 이름을 먼저 적어 두고(같은 이름을 두 번 보내지 않는다), 성공하면 돌려받은 판으로 바꿔 둔다.
  const saved = useRef({ label: row.label, isActive: row.isActive, updatedAt: row.updatedAt });
  const update = (patch: { label: string; isActive: boolean }) => {
    const before = saved.current;
    saved.current = { ...before, ...patch };
    run(
      () =>
        ACTIONS[kind].update({
          id: row.id,
          updatedAt: before.updatedAt,
          ...patch,
        }),
      result => {
        if (result.ok) {
          if (result.data) saved.current = { ...patch, updatedAt: result.data.updatedAt };
          return;
        }
        // 성공하면 Server Action 이 표를 다시 그려 보낸다. 실패(다른 사람이 먼저 고침 등)는 되돌리고 지금 값을 다시 읽는다
        saved.current = before;
        setLabel(before.label);
        router.refresh();
      }
    );
  };

  const saveLabel = () => {
    const next = label.trim();
    if (next === saved.current.label.trim()) return;
    if (kind !== 'menus' && !next) {
      setLabel(saved.current.label);
      return;
    }
    update({ label: next, isActive: saved.current.isActive });
  };

  const inputId = `row-${row.id}`;
  return (
    <>
      {/* 긴 이름 · 작은 글은 줄을 바꾼다 — 좁은 화면에서 옆 «사용» 칸(스위치 · «⋯»)을 덮지 않게 */}
      <TableCell className="whitespace-normal">
        {nameEditable ? (
          <>
            <label htmlFor={inputId} className="sr-only">
              {row.defaultLabel ?? row.label} 이름
            </label>
            <Input
              id={inputId}
              value={label}
              placeholder={row.defaultLabel}
              maxLength={row.maxLength ?? 50}
              disabled={!editable || pending}
              onChange={e => setLabel(e.target.value)}
              onBlur={saveLabel}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  saveLabel();
                }
              }}
              className="max-w-xs"
            />
          </>
        ) : row.href ? (
          <IntentLink href={row.href} className="font-medium underline-offset-4 hover:underline">
            {row.label || row.defaultLabel}
          </IntentLink>
        ) : (
          <span className="font-medium">{row.label || row.defaultLabel}</span>
        )}
        {/* 좁은 화면에서는 이름 아래 줄로(이름 칸이 좁다) */}
        {row.note && (
          <span className="text-muted-foreground block text-xs sm:ml-2 sm:inline">{row.note}</span>
        )}
        {showDetail && row.detail && (
          <p className="text-muted-foreground mt-1 truncate text-xs sm:hidden">{row.detail}</p>
        )}
      </TableCell>
      {showDetail && (
        <TableCell className="text-muted-foreground hidden truncate sm:table-cell">
          {row.detail}
        </TableCell>
      )}
      <TableCell>
        <div className="flex flex-wrap items-center gap-1">
          {row.locked ? (
            <Tooltip>
              <TooltipTrigger render={<Badge variant="neutral" />}>
                <LockIcon aria-hidden />
                항상 켜짐
              </TooltipTrigger>
              <TooltipContent>
                {row.lockedNote ?? '꺼지면 다시 켤 수 없는 메뉴라 끌 수 없습니다.'}
              </TooltipContent>
            </Tooltip>
          ) : (
            <Switch
              checked={row.isActive}
              disabled={!editable || !toggleable || pending}
              aria-label={`${nameOf(row)} 사용`}
              onCheckedChange={checked => update({ label: saved.current.label, isActive: checked })}
            />
          )}
          {row.actions}
        </div>
      </TableCell>
      {deleteColumn && (
        <TableCell>
          {/* 한 번도 쓰이지 않은 줄만 — 지우면 Server Action 이 표를 다시 그려 보낸다 */}
          {row.deletable && (
            <Button
              variant="destructive"
              size="icon"
              aria-label={`${nameOf(row)} 삭제`}
              disabled={pending || !onDelete}
              onClick={onDelete}
            >
              <Trash2Icon />
            </Button>
          )}
        </TableCell>
      )}
    </>
  );
};
