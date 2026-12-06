import { act, fireEvent, render } from '@testing-library/react';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { useDragPan } from './useDragPan';

// jsdom 에는 PointerEvent 의 pointerType · 포인터 붙잡기 · 레이아웃이 없다 — 이 시험에서 쓰는 만큼만 채운다
const pointer = (
  type: string,
  init: { x: number; y: number; pointerType?: string; button?: number; buttons?: number }
) => {
  const e = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: init.x,
    clientY: init.y,
    button: init.button ?? 0,
    buttons: init.buttons ?? (type === 'pointerup' ? 0 : 1),
  });
  Object.assign(e, { pointerType: init.pointerType ?? 'mouse', pointerId: 1 });
  return e;
};

const onInnerClick = vi.fn();

const Box = () => {
  const ref = useRef<HTMLDivElement>(null);
  const { dragging, canPan, handlers, moved } = useDragPan(ref);
  return (
    <div
      ref={ref}
      data-testid="box"
      data-dragging={dragging}
      data-can-pan={canPan}
      onDoubleClick={e => (e.currentTarget.dataset.dbl = String(!moved()))}
      {...handlers}
    >
      <button type="button" data-testid="inner" onClick={onInnerClick} />
    </div>
  );
};

/** 칸 2000×2000(내용 칸) — overflow 면 내용이 4000×4000 이라 넘친다 */
const sizeBox = (box: HTMLElement, overflow: boolean) => {
  const content = overflow ? 4000 : 2000;
  for (const [k, v] of [
    ['clientWidth', 2000],
    ['clientHeight', 2000],
    ['scrollWidth', content],
    ['scrollHeight', content],
  ] as const)
    Object.defineProperty(box, k, { value: v, configurable: true });
};

const setup = (overflow = true) => {
  onInnerClick.mockClear();
  const view = render(<Box />);
  const box = view.getByTestId('box');
  box.setPointerCapture = () => {};
  box.releasePointerCapture = () => {};
  sizeBox(box, overflow);
  box.scrollLeft = 300;
  box.scrollTop = 200;
  return { box, inner: view.getByTestId('inner') };
};

const press = (el: HTMLElement, x: number, y: number) =>
  act(() => void fireEvent(el, pointer('pointerdown', { x, y })));
const move = (el: HTMLElement, x: number, y: number) =>
  act(() => void fireEvent(el, pointer('pointermove', { x, y })));
const lift = (el: HTMLElement, x: number, y: number) =>
  act(() => void fireEvent(el, pointer('pointerup', { x, y })));

describe('useDragPan — 넘치는 그림 · 문서 칸을 마우스로 끌어 옮기기', () => {
  it('누른 채 끈 만큼 반대로 스크롤한다(종이를 손으로 미는 방향) — 놓으면 끝', () => {
    const { box } = setup();
    press(box, 500, 400);
    move(box, 440, 370);
    expect(box.dataset.dragging).toBe('true');
    expect([box.scrollLeft, box.scrollTop]).toEqual([360, 230]);
    lift(box, 440, 370);
    expect(box.dataset.dragging).toBe('false');
    move(box, 0, 0);
    expect([box.scrollLeft, box.scrollTop]).toEqual([360, 230]);
  });

  it('넘칠 때만 끈다 — 확대 여부가 아니라 내용이 칸보다 큰지(100% 에서도 세로로 긴 시트지는 끈다)', () => {
    const { box } = setup(false);
    press(box, 500, 400);
    move(box, 400, 300);
    expect([box.scrollLeft, box.scrollTop]).toEqual([300, 200]);
    expect(box.dataset.canPan).toBe('false');
    // 배율을 키워 넘치게 되면 — 마우스를 올려 움직이면 끌 수 있음(손 모양)으로 바뀐다
    lift(box, 400, 300);
    sizeBox(box, true);
    move(box, 410, 300);
    expect(box.dataset.canPan).toBe('true');
  });

  it('손가락 · 왼쪽 단추가 아니면 끌지 않는다(손가락은 브라우저 스크롤 그대로)', () => {
    const { box } = setup();
    act(
      () => void fireEvent(box, pointer('pointerdown', { x: 500, y: 400, pointerType: 'touch' }))
    );
    move(box, 400, 300);
    act(() => void fireEvent(box, pointer('pointerdown', { x: 500, y: 400, button: 2 })));
    move(box, 400, 300);
    expect([box.scrollLeft, box.scrollTop]).toEqual([300, 200]);
  });

  it('스크롤바를 누르면 끌지 않는다 — 스크롤바는 브라우저가 옮긴다(늘 보이는 스크롤바 · Windows)', () => {
    const { box } = setup();
    press(box, 2005, 300);
    move(box, 1900, 300);
    press(box, 500, 2005);
    move(box, 500, 1900);
    expect([box.scrollLeft, box.scrollTop]).toEqual([300, 200]);
  });

  it('끄는 중에 끊기면(붙잡기를 잃음 · 단추가 떼어진 채 움직임) 끝낸다 — 누르지 않은 마우스가 종이를 밀지 않게', () => {
    const { box } = setup();
    press(box, 500, 400);
    act(() => void fireEvent(box, pointer('pointermove', { x: 480, y: 400, buttons: 0 })));
    expect(box.scrollLeft).toBe(300);
    press(box, 500, 400);
    move(box, 480, 400);
    act(() => void fireEvent(box, pointer('lostpointercapture', { x: 480, y: 400 })));
    expect(box.dataset.dragging).toBe('false');
  });

  it('끌어 옮긴 누름은 «누름» · «두 번 누름» 이 아니다 — 안의 단추(시트지 «크게 보기»)가 열리지 않고 배율도 그대로', () => {
    const { box, inner } = setup();
    press(inner, 500, 400);
    move(box, 470, 400);
    lift(box, 470, 400);
    act(() => void fireEvent.click(inner, { detail: 1 }));
    act(() => void fireEvent.doubleClick(box));
    expect(onInnerClick).not.toHaveBeenCalled();
    expect(box.dataset.dbl).toBe('false');
    // 그 뒤 키보드(Enter)로 누른 것(detail 0)은 그대로 누름
    act(() => void fireEvent.click(inner, { detail: 0 }));
    expect(onInnerClick).toHaveBeenCalledTimes(1);
    onInnerClick.mockClear();
    // 움직이지 않고 누르면 그대로 누름
    press(inner, 500, 400);
    lift(inner, 500, 400);
    act(() => void fireEvent.click(inner));
    act(() => void fireEvent.doubleClick(box));
    expect(onInnerClick).toHaveBeenCalledTimes(1);
    expect(box.dataset.dbl).toBe('true');
  });

  it('누르는 사이 손이 조금(3px 미만) 흔들린 것은 옮김이 아니다 — 트랙패드로 누를 때', () => {
    const { box, inner } = setup();
    press(inner, 500, 400);
    move(box, 502, 401);
    lift(box, 502, 401);
    act(() => void fireEvent.click(inner));
    expect(onInnerClick).toHaveBeenCalledTimes(1);
    expect(box.scrollLeft).toBe(300);
  });

  it('끌어 옮긴 뒤 넘치지 않게 되어도(맞춤으로 돌아감) 다음 누름부터는 «두 번 누름» 으로 친다', () => {
    const { box } = setup();
    press(box, 500, 400);
    move(box, 450, 400);
    lift(box, 450, 400);
    sizeBox(box, false);
    press(box, 500, 400);
    lift(box, 500, 400);
    act(() => void fireEvent.doubleClick(box));
    expect(box.dataset.dbl).toBe('true');
  });
});
