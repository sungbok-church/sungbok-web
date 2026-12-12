// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Activity } from 'react';
import { describe, expect, it } from 'vitest';

import { usePanelFlow } from './RegisterPanel';

const Probe = () => {
  const flow = usePanelFlow();
  return (
    <>
      <button onClick={flow.openPanel}>열기</button>
      <button onClick={() => flow.selectIntent('register')}>등록</button>
      <output>{`${flow.open}:${flow.step}`}</output>
    </>
  );
};

// Next 는 떠난 화면을 <Activity mode="hidden"> 으로 숨겨 둔다(Cache Components)
const Screen = ({ mode }: { mode: 'visible' | 'hidden' }) => (
  <Activity mode={mode}>
    <Probe />
  </Activity>
);

describe('usePanelFlow — 등록 창을 연 채 떠났다 오면', () => {
  it('창은 닫혀 있고 처음 단계다(쓰던 이름 · 연락처 칸이 남지 않는다)', () => {
    const { rerender } = render(<Screen mode="visible" />);
    fireEvent.click(screen.getByText('열기'));
    fireEvent.click(screen.getByText('등록'));
    expect(screen.getByRole('status').textContent).toBe('true:form');
    act(() => rerender(<Screen mode="hidden" />));
    act(() => rerender(<Screen mode="visible" />));
    expect(screen.getByRole('status').textContent).toBe('false:intent');
  });
});
