import { act, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { KeepStateProvider, useKeptState } from './useKeptState';

// 주보 · 앨범은 다른 글을 고를 때마다 그 글의 페이지로 옮겨 화면이 새로 만들어진다 — 검색어 · 분류 · 펼친 연도처럼
// 글과 상관없는 화면 상태는 그 메뉴의 레이아웃(KeepStateProvider)에 두어 고를 때 초기화되지 않게 한다
describe('useKeptState', () => {
  const Probe = ({ show }: { show: boolean }) => {
    const Child = () => {
      const [v, setV] = useKeptState('category', '');
      return (
        <button type="button" onClick={() => setV('다음세대')}>
          {v || '전체'}
        </button>
      );
    };
    return <KeepStateProvider>{show ? <Child key="a" /> : <Child key="b" />}</KeepStateProvider>;
  };

  it('레이아웃 안에서는 화면이 새로 만들어져도(다른 글로 옮김) 값이 남는다', () => {
    const { rerender } = render(<Probe show />);
    act(() => screen.getByRole('button').click());
    expect(screen.getByRole('button').textContent).toBe('다음세대');
    rerender(<Probe show={false} />); // 다른 key — 새로 만들어진 화면
    expect(screen.getByRole('button').textContent).toBe('다음세대');
  });

  it('숨겨 둔 화면이 다시 보여도(Next 가 최근 화면을 보관) 지금 값 — 두 화면이 같은 값을 본다', () => {
    const Both = () => {
      const A = () => {
        const [v, setV] = useKeptState('view', 'auto');
        return (
          <button type="button" onClick={() => setV('spread')}>
            a:{v}
          </button>
        );
      };
      const B = () => <span>b:{useKeptState('view', 'auto')[0]}</span>;
      return (
        <KeepStateProvider>
          <A />
          <B />
        </KeepStateProvider>
      );
    };
    render(<Both />);
    act(() => screen.getByRole('button').click());
    expect(screen.getByText('b:spread')).toBeTruthy();
  });

  it('레이아웃 밖(관리자 미리보기 등)에서는 보통의 상태 — 함수로 고치기도 된다', () => {
    const { result } = renderHook(() => useKeptState('n', 1));
    act(() => result.current[1](n => n + 1));
    expect(result.current[0]).toBe(2);
  });

  it('레이아웃을 떠났다 오면(다른 메뉴) 처음 값', () => {
    const { unmount } = render(<Probe show />);
    act(() => screen.getByRole('button').click());
    unmount();
    render(<Probe show />);
    expect(screen.getByRole('button').textContent).toBe('전체');
  });
});
