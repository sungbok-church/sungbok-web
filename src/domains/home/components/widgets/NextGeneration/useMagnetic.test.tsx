import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { useMagnetic } from './useMagnetic';

const POS = [
  { x: 10, y: 10 },
  { x: 90, y: 90 },
];

const Stage = () => {
  const { ref, active } = useMagnetic(POS);
  return (
    <div ref={ref} data-testid="stage" data-active={active}>
      <div data-testid="far" data-depth="5" />
      <div data-testid="near" data-depth="20" />
    </div>
  );
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
});
afterEach(() => vi.useRealTimers());

it('포인터를 따라 시차 층([data-depth])마다 transform 을 직접 쓴다 — 바깥 요소의 CSS 변수로 별 전체 스타일을 다시 계산하지 않게', () => {
  const { getByTestId } = render(<Stage />);
  const stage = getByTestId('stage');
  Object.defineProperty(stage, 'clientWidth', { value: 1000 });
  Object.defineProperty(stage, 'clientHeight', { value: 500 });
  stage.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 500 }) as DOMRect;
  act(() => {
    stage.dispatchEvent(new PointerEvent('pointermove', { clientX: 1000, clientY: 500 }));
    vi.advanceTimersByTime(2000);
  });
  expect(stage.style.getPropertyValue('--px')).toBe('');
  const far = getByTestId('far').style.transform;
  const near = getByTestId('near').style.transform;
  expect(far).toMatch(/^translate3d\(/);
  // 가까운 층일수록 더 많이 움직인다(오른쪽 아래 끝 → 0.5 × 깊이 쪽으로 수렴)
  const dx = (t: string) => Number(t.match(/translate3d\(([-\d.]+)px/)![1]);
  expect(dx(near)).toBeGreaterThan(dx(far));
  expect(dx(near)).toBeGreaterThan(9);
  expect(stage.dataset.active).toBe('1');
});
