import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DatePicker } from '.';

// 달력(react-day-picker)은 팝오버를 열 때 불러온다(KoCalendar · next/dynamic) — 늦게 불러와도 열리고 고를 수 있는지 본다.
describe('DatePicker', () => {
  it('누르면 한글 달력이 뜨고, 날을 고르면 «YYYY-MM-DD» 로 알린다', async () => {
    const onChange = vi.fn();
    render(<DatePicker id="d" value="2026-12-02" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /2026/ }));
    const grid = await screen.findByRole('grid', {}, { timeout: 3000 });
    expect(grid.getAttribute('aria-label')).toMatch(/2026년 12월/);
    fireEvent.click(screen.getByRole('button', { name: /12월 3일/ }));
    expect(onChange).toHaveBeenCalledWith('2026-12-03');
  });
});
