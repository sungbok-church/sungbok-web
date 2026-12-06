'use client';

import {
  type DragEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useRef,
  useState,
} from 'react';

/** 이만큼(px) 움직여야 끌어 옮긴 것으로 친다 — 누르는 사이 손이 조금 흔들린 것(트랙패드)은 누름 그대로 */
const MOVE_SLOP = 3;

/** 내용이 칸보다 커서 스크롤할 것이 있는가(반올림 1px 은 넘친 것으로 치지 않는다) */
const overflows = (el: HTMLElement) =>
  el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;

/**
 * 넘치는 그림 · 문서 칸(스크롤 칸)을 마우스로 누른 채 끌어 옮긴다 — 예전 홈페이지의 그림 창과 같은 손맛.
 * 주보 · 앨범 · 시트지 «크게 보기» 와 시트지 페이지의 문서 칸이 같이 쓴다.
 *   · 끌 수 있는 때는 확대 여부가 아니라 «내용이 칸보다 클 때» — 마우스를 올려 움직일 때마다 보고 canPan 으로 알린다
 *     (부르는 쪽이 커서를 grab → 끄는 동안 dragging 이면 grabbing 으로)
 *   · 마우스만 — 손가락은 브라우저의 스크롤이 이미 하고, 펜 · 손가락까지 가져가면 두 손가락 확대가 막힌다
 *   · 3px 넘게 움직여야 끌기다. 끌어 옮긴 누름은 «누름»(안의 단추 — 시트지 «크게 보기»)도 «두 번 누름»(배율 바꾸기 — moved)도 아니다
 */
export const useDragPan = (ref: RefObject<HTMLElement | null>) => {
  const start = useRef<{ x: number; y: number; left: number; top: number; id: number } | null>(
    null
  );
  const [dragging, setDragging] = useState(false);
  const [canPan, setCanPan] = useState(false);
  // 이번 누름에서 끌어 옮겼는가
  const movedRef = useRef(false);

  // 끝 — 단추를 뗌 · 취소 · 붙잡기를 잃음(끄는 중에 Esc 로 닫혀 떼는 신호가 오지 않을 때 등)
  const end = (e: PointerEvent) => {
    if (!start.current) return;
    start.current = null;
    setDragging(false);
    ref.current?.releasePointerCapture?.(e.pointerId);
  };

  const handlers = {
    onPointerDown: (e: PointerEvent) => {
      const el = ref.current;
      // 누를 때마다 새로 — 지난번 «옮김» 이 남아 이번 누름 · 두 번 누름을 막지 않게
      movedRef.current = false;
      // 지난 끌기가 끝나지 못하고 남았으면(끄는 중에 닫혀 떼는 신호를 못 받음) 비운다
      if (start.current) {
        start.current = null;
        setDragging(false);
      }
      if (!el || e.pointerType !== 'mouse' || e.button !== 0 || !overflows(el)) return;
      // 스크롤바(내용 칸 밖)를 누른 것이면 브라우저에 맡긴다 — 늘 보이는 스크롤바를 끌 때 반대로 밀리지 않게
      const box = el.getBoundingClientRect();
      if (
        e.clientX - box.left - el.clientLeft >= el.clientWidth ||
        e.clientY - box.top - el.clientTop >= el.clientHeight
      )
        return;
      start.current = {
        x: e.clientX,
        y: e.clientY,
        left: el.scrollLeft,
        top: el.scrollTop,
        id: e.pointerId,
      };
    },
    onPointerMove: (e: PointerEvent) => {
      const el = ref.current;
      if (!el) return;
      const s = start.current;
      if (!s) {
        // 올려 둔 마우스 — 끌 수 있는지 커서에 알린다(배율 · 창 크기가 바뀌면 다음 움직임에 따라온다)
        if (e.pointerType === 'mouse') {
          const can = overflows(el);
          if (can !== canPan) setCanPan(can);
        }
        return;
      }
      // 단추가 떼어진 채 움직임 — 떼는 신호를 놓쳤다
      if ((e.buttons & 1) === 0) return end(e);
      if (!movedRef.current) {
        if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < MOVE_SLOP) return;
        // 여기서부터 끌기 — 붙잡기는 이때 한다(그냥 누름은 안의 단추가 그대로 받게)
        movedRef.current = true;
        el.setPointerCapture?.(s.id);
        setDragging(true);
      }
      el.scrollLeft = s.left - (e.clientX - s.x);
      el.scrollTop = s.top - (e.clientY - s.y);
    },
    onPointerUp: end,
    onPointerCancel: end,
    onLostPointerCapture: end,
    // 끌어 옮긴 누름은 안의 단추를 누른 것이 아니다 — 마우스 누름만(키보드 Enter 의 누름은 detail 0 — 그대로)
    onClickCapture: (e: MouseEvent) => {
      if (!movedRef.current || e.detail === 0) return;
      e.preventDefault();
      e.stopPropagation();
    },
    // 그림을 끌어 내려놓기가 시작되지 않게(끌기는 칸을 민다)
    onDragStart: (e: DragEvent) => e.preventDefault(),
  };

  /** 마지막 누름에서 끌어 옮겼는가 — «두 번 누름» 을 무시할 때 */
  const moved = () => movedRef.current;

  return { dragging, canPan, handlers, moved };
};
