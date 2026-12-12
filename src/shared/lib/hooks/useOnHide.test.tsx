// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Activity, useState } from 'react';
import { describe, expect, it } from 'vitest';

import { useOnHide } from './useOnHide';

const Probe = ({ label }: { label: string }) => {
  const [open, setOpen] = useState(false);
  const [n, setN] = useState(0);
  // 늘 지금의 값을 본다 — 숨겨질 때 열려 있었으면 닫고 센다
  const round = useOnHide(() => {
    if (open) setN(v => v + 1);
    setOpen(false);
  });
  return (
    <>
      <button onClick={() => setOpen(true)}>{label}</button>
      <output>{`${open}:${n}`}</output>
      <span data-testid="round">{round}</span>
    </>
  );
};

const Screen = ({ mode, label = '열기' }: { mode: 'visible' | 'hidden'; label?: string }) => (
  <Activity mode={mode}>
    <Probe label={label} />
  </Activity>
);

describe('useOnHide — 화면이 숨겨질 때(Next 의 Activity) 한 번 부른다', () => {
  it('열린 창을 닫는다 — 돌아오면 닫혀 있다', () => {
    const { rerender } = render(<Screen mode="visible" />);
    fireEvent.click(screen.getByText('열기'));
    expect(screen.getByRole('status').textContent).toBe('true:0');
    act(() => rerender(<Screen mode="hidden" />));
    act(() => rerender(<Screen mode="visible" />));
    expect(screen.getByRole('status').textContent).toBe('false:1');
  });

  it('보이는 동안 다시 그려도 부르지 않는다', () => {
    const { rerender } = render(<Screen mode="visible" />);
    fireEvent.click(screen.getByText('열기'));
    const round = screen.getByTestId('round').textContent;
    rerender(<Screen mode="visible" label="다시" />);
    expect(screen.getByRole('status').textContent).toBe('true:0');
    expect(screen.getByTestId('round').textContent).toBe(round);
  });

  it('숨겨질 때마다 round 가 바뀐다 — 창 루트의 key 로 주면 닫힌 채 새로 시작한다', () => {
    const { rerender } = render(<Screen mode="visible" />);
    const before = screen.getByTestId('round').textContent;
    act(() => rerender(<Screen mode="hidden" />));
    act(() => rerender(<Screen mode="visible" />));
    expect(screen.getByTestId('round').textContent).not.toBe(before);
  });
});
