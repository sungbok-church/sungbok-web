// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Activity, useState } from 'react';
import { describe, expect, it } from 'vitest';

import { ResetAfterSave, useResetAfterSave } from './index';

// 쓰던 값(n)과 «저장했다» 표시를 가진 폼 대신
const Form = () => {
  const [n, setN] = useState(0);
  const markSaved = useResetAfterSave();
  return (
    <>
      <button onClick={() => setN(v => v + 1)}>쓰기</button>
      <button onClick={markSaved}>저장</button>
      <output>{n}</output>
    </>
  );
};

// Next 는 떠난 화면을 <Activity mode="hidden"> 으로 숨겨 둔다(Cache Components)
const Screen = ({ mode }: { mode: 'visible' | 'hidden' }) => (
  <Activity mode={mode}>
    <ResetAfterSave>
      <Form />
    </ResetAfterSave>
  </Activity>
);

const leaveAndReturn = (rerender: (ui: React.ReactNode) => void) => {
  act(() => rerender(<Screen mode="hidden" />));
  act(() => rerender(<Screen mode="visible" />));
};

describe('ResetAfterSave — 저장한 뒤 떠나면 다음에 올 때 새 폼', () => {
  it('저장하고 떠났다 오면 처음 상태다', () => {
    const { rerender } = render(<Screen mode="visible" />);
    fireEvent.click(screen.getByText('쓰기'));
    fireEvent.click(screen.getByText('저장'));
    leaveAndReturn(rerender);
    expect(screen.getByRole('status').textContent).toBe('0');
  });

  it('저장하지 않고 떠났다 오면 쓰던 그대로다', () => {
    const { rerender } = render(<Screen mode="visible" />);
    fireEvent.click(screen.getByText('쓰기'));
    leaveAndReturn(rerender);
    expect(screen.getByRole('status').textContent).toBe('1');
  });

  it('한 번 새로 만든 뒤에는 다시 쓰던 값을 남긴다(저장 표시는 한 번만)', () => {
    const { rerender } = render(<Screen mode="visible" />);
    fireEvent.click(screen.getByText('저장'));
    leaveAndReturn(rerender);
    fireEvent.click(screen.getByText('쓰기'));
    leaveAndReturn(rerender);
    expect(screen.getByRole('status').textContent).toBe('1');
  });

  it('감싸지 않은 곳(수정 화면)에서 불러도 아무 일 없다', () => {
    render(<Form />);
    fireEvent.click(screen.getByText('쓰기'));
    fireEvent.click(screen.getByText('저장'));
    expect(screen.getByRole('status').textContent).toBe('1');
  });
});
