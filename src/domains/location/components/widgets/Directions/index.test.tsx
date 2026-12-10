import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CHURCH_LOCATION_DEFAULTS } from '@/shared/api/churchLocation';

import { Directions } from '.';

// 찾아오시는 길 — 팩스는 전화 카드의 응대 시간 아래(2026-12-10 — 예전 홈페이지 «찾아오시는 길» 에 있던 번호)
describe('Directions', () => {
  it('팩스가 있으면 전화 카드에 «팩스 번호», 없으면 그리지 않는다', () => {
    const { rerender } = render(<Directions location={CHURCH_LOCATION_DEFAULTS} />);
    expect(screen.getByText('팩스 02-2246-7780')).toBeInTheDocument();
    rerender(<Directions location={{ ...CHURCH_LOCATION_DEFAULTS, fax: null }} />);
    expect(screen.queryByText(/팩스/)).not.toBeInTheDocument();
  });
});
