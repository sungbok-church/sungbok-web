'use client';

// 시안 — 순서 바꾸기: ⠿ 손잡이를 끌거나 화살표로 한 칸씩. 메뉴 · 분류 · 코드 관리의 SortableRows 와 같은 규칙:
// 손잡이만 끈다(4px 움직여야 끌기 — 손가락으로 누르기만 해도 끌리지 않게) · 키보드(스페이스 → 화살표 → 스페이스, Esc 취소) ·
// 낭독기 문장(sortAnnouncements) · 움직임 줄이기면 비켜 가는 움직임을 끈다. 줄 목록은 위아래로만, 격자(사진)는 사방으로.
// 확정 뒤 공용 부품으로 옮겨 FileListField · 부서 담당자 · 목록 편집 창이 함께 쓴다.
import {
  SORT_INSTRUCTIONS,
  sortAnnouncements,
} from '@/domains/admin/components/widgets/SortableRows/sortAnnouncements';
import { Button } from '@/shared/components/ui/button';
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
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  GripVerticalIcon,
} from 'lucide-react';
import { type ComponentProps, type ReactNode, useId } from 'react';

const verticalOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 });

type HandleProps = ComponentProps<typeof Button>;

export const SortableList = <T,>({
  items,
  idOf,
  nameOf,
  onReorder,
  grid,
  className,
  children,
}: {
  items: T[];
  idOf: (item: T) => string;
  /** 낭독기 · 손잡이 이름에 쓰는 항목 이름 */
  nameOf: (item: T) => string;
  onReorder: (next: T[]) => void;
  /** 사진 격자 — 사방으로 끈다 */
  grid?: boolean;
  className?: string;
  /** 항목 하나 — handle 을 손잡이 자리에 그린다 */
  children: (item: T, index: number, handle: ReactNode, dragging: boolean) => ReactNode;
}) => {
  const dndId = useId();
  const reduced = usePrefersReducedMotion();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      scrollBehavior: reduced ? 'auto' : 'smooth',
    })
  );
  const ids = items.map(idOf);
  const byId = new Map(items.map(i => [idOf(i), i]));
  const name = (id: string) => {
    const it = byId.get(id);
    return it ? nameOf(it) : '';
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onReorder(reorder(items, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  };
  return (
    <DndContext
      id={dndId}
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={grid ? [] : [verticalOnly]}
      onDragEnd={onDragEnd}
      accessibility={{
        announcements: sortAnnouncements(ids, name),
        screenReaderInstructions: SORT_INSTRUCTIONS,
      }}
    >
      <SortableContext
        items={ids}
        strategy={grid ? rectSortingStrategy : verticalListSortingStrategy}
      >
        <ol className={cn('m-0 list-none p-0', className)}>
          {items.map((item, i) => (
            <Item
              key={idOf(item)}
              id={idOf(item)}
              label={nameOf(item)}
              grid={grid}
              first={i === 0}
              last={i === items.length - 1}
              onMove={d => onReorder(reorder(items, i, i + d))}
            >
              {(handle, dragging) => children(item, i, handle, dragging)}
            </Item>
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
};

const Item = ({
  id,
  label,
  grid,
  first,
  last,
  onMove,
  children,
}: {
  id: string;
  label: string;
  grid?: boolean;
  first: boolean;
  last: boolean;
  /** 화살표 — 한 칸 앞(-1) · 뒤(+1) */
  onMove: (d: -1 | 1) => void;
  children: (handle: ReactNode, dragging: boolean) => ReactNode;
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  const handleProps: HandleProps = {
    type: 'button',
    variant: 'ghost',
    size: 'icon-sm',
    'aria-label': `${label} 순서 옮기기`,
    className: 'shrink-0 cursor-grab touch-none active:cursor-grabbing',
    ...attributes,
    ...listeners,
  };
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'motion-reduce:transition-none!',
        isDragging && 'relative z-10 opacity-90 shadow-md'
      )}
    >
      {children(
        // ⠿ 손잡이(끌기) + 화살표(한 칸씩) — 끌기가 어려운 손 · 휴대폰에서도 옮길 수 있게
        <span className="flex shrink-0 items-center">
          <Button ref={setActivatorNodeRef} {...handleProps}>
            <GripVerticalIcon />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label={`${label} ${grid ? '앞으로' : '위로'}`}
            disabled={first}
            onClick={() => onMove(-1)}
          >
            {grid ? <ArrowLeftIcon /> : <ArrowUpIcon />}
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label={`${label} ${grid ? '뒤로' : '아래로'}`}
            disabled={last}
            onClick={() => onMove(1)}
          >
            {grid ? <ArrowRightIcon /> : <ArrowDownIcon />}
          </Button>
        </span>,
        isDragging
      )}
    </li>
  );
};
