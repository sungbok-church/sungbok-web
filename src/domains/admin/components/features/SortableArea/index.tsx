'use client';

import {
  SORT_INSTRUCTIONS,
  sortAnnouncements,
} from '@/domains/admin/components/widgets/SortableRows/sortAnnouncements';
import { Button } from '@/shared/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/components/ui/tooltip';
import { usePrefersReducedMotion } from '@/shared/lib/hooks/usePrefersReducedMotion';
import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  type Modifier,
  PointerSensor,
  type DraggableAttributes,
  type DraggableSyntheticListeners,
  useDndContext,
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
import { GripVerticalIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  use,
  useId,
  useMemo,
  useState,
} from 'react';

/** 위아래로만 끈다(옆으로 밀리지 않게) — 줄 목록 */
const verticalOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/**
 * 끌어서 순서 바꾸기의 공용 틀(2026-11-30 사용자 결정 — 순서를 바꾸는 모든 곳에 점 손잡이 끌기 + 화살표).
 * 메뉴 · 분류 · 코드 관리(SortableRows)와 같은 규칙: 손잡이만 끈다(4px 움직여야 끌기 — 손가락으로 누르기만 해도 끌리지
 * 않게) · 키보드(스페이스 → 화살표 → 스페이스, Esc 취소) · 낭독기 문장(sortAnnouncements) · 움직임 줄이기면 부드러운
 * 스크롤을 끈다. 위아래로만 끈다(사진 · 파일 칸도 한 장 = 한 줄, 2026-12-12). 놓으면 onMove(옮긴 자리, 놓은 자리).
 * 화살표 단추는 쓰는 쪽이 그린다(포커스 옮기기 · 알림이 쓰는 쪽마다 다르다).
 */
export const SortableArea = ({
  ids,
  nameOf,
  onMove,
  disabled,
  children,
}: {
  ids: string[];
  /** 낭독기 문장에 쓰는 항목 이름(«2쪽», «김은혜») */
  nameOf: (id: string) => string;
  onMove: (from: number, to: number) => void;
  disabled?: boolean;
  children: ReactNode;
}) => {
  const dndId = useId();
  const reducedMotion = usePrefersReducedMotion();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      scrollBehavior: reducedMotion ? 'auto' : 'smooth',
    })
  );
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onMove(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  };
  return (
    <DndContext
      id={dndId}
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[verticalOnly]}
      accessibility={{
        announcements: sortAnnouncements(ids, nameOf),
        screenReaderInstructions: SORT_INSTRUCTIONS,
      }}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy} disabled={disabled}>
        {children}
      </SortableContext>
    </DndContext>
  );
};

type HandleContext = {
  setActivator: (el: HTMLElement | null) => void;
  attributes: DraggableAttributes;
  listeners: DraggableSyntheticListeners;
};
const SortHandleContext = createContext<HandleContext | null>(null);

/**
 * 항목 하나 — 끌어서 옮길 수 있는 li · div. 안쪽 어디에 있든 SortHandle 이 이 항목의 손잡이가 된다(dnd-kit 공식 예제의
 * 컨텍스트 방식). 비켜 가는 움직임(dnd-kit 이 style 로 넣는 transition)은 움직임 줄이기면 끈다.
 */
export const SortableItem = ({
  id,
  as: Tag = 'li',
  className,
  children,
}: {
  id: string;
  as?: 'li' | 'div';
  className?: string;
  children: ReactNode;
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, attributes: { roleDescription: '순서를 옮길 수 있는 항목' } });
  const handle = useMemo(
    () => ({ setActivator: setActivatorNodeRef, attributes, listeners }),
    [setActivatorNodeRef, attributes, listeners]
  );
  return (
    <SortHandleContext value={handle}>
      <Tag
        ref={setNodeRef}
        style={{ transform: CSS.Translate.toString(transform), transition }}
        className={cn(
          'motion-reduce:transition-none!',
          isDragging && 'relative z-10 shadow-md',
          className
        )}
      >
        {children}
      </Tag>
    </SortHandleContext>
  );
};

/** 점 손잡이(⠿) — 끌거나 키보드로 옮긴다. 저장 중에도 끄지 않는다(끄면 키보드 포커스가 빠진다 — 틀이 끌기를 멈춘다) */
export const SortHandle = ({
  label,
  variant = 'ghost',
  size = 'icon-sm',
  buttonRef,
  tip,
}: {
  /** «2쪽 순서 옮기기» */
  label: string;
  variant?: ComponentProps<typeof Button>['variant'];
  size?: ComponentProps<typeof Button>['size'];
  /** 쓰는 쪽이 옮긴 뒤 포커스를 돌려줄 때 */
  buttonRef?: (el: HTMLButtonElement | null) => void;
  /**
   * 마우스를 올리면 뜨는 풍선 도움말(«끌어서 옮기기») — 아이콘만으로는 무엇인지 모른다(2026-12-12 사용자). 손잡이에는
   * dnd-kit 의 누르기 · 키 처리가 붙어 있어 풍선의 처리와 섞지 않게 바깥 span 이 풍선을 띄운다(낭독기는 label 을 읽는다)
   */
  tip?: string;
}) => {
  const handle = use(SortHandleContext);
  if (!handle) throw new Error('SortHandle 은 SortableItem 안에서만 쓴다');
  const { setActivator, attributes, listeners } = handle;
  const button = (
    <Button
      ref={el => {
        setActivator(el);
        buttonRef?.(el);
      }}
      type="button"
      variant={variant}
      size={size}
      aria-label={label}
      className="cursor-grab touch-none active:cursor-grabbing"
      {...attributes}
      {...listeners}
    >
      <GripVerticalIcon />
    </Button>
  );
  if (!tip) return button;
  return <HandleTip tip={tip}>{button}</HandleTip>;
};

/**
 * 손잡이의 풍선 — 끄는 동안(이 목록의 어느 항목이든)은 닫는다. 열린 채로 끌기를 시작하면 풍선이 남아 옮겨지는 항목을
 * 가렸다(2026-12-12 화면 확인).
 */
const HandleTip = ({ tip, children }: { tip: string; children: ReactNode }) => {
  const { active } = useDndContext();
  const [open, setOpen] = useState(false);
  return (
    <Tooltip open={open && !active} onOpenChange={setOpen}>
      <TooltipTrigger render={<span className="inline-flex" />}>{children}</TooltipTrigger>
      <TooltipContent>{tip}</TooltipContent>
    </Tooltip>
  );
};
