import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { TempPasswordDialog } from '.';

describe('TempPasswordDialog', () => {
  it('[계속 등록] 뒤 새 비밀번호가 뜨면 «복사했습니다» 가 풀린다(앞 사람 비밀번호를 복사해 둔 채 전달하지 않게)', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const props = { email: 'a@example.com', onClose: vi.fn(), onContinue: vi.fn() };
    const { rerender } = render(<TempPasswordDialog password="first-pass" {...props} />);
    await user.click(screen.getByRole('button', { name: '복사' }));
    expect(writeText).toHaveBeenCalledWith('first-pass');
    expect(screen.getByText('복사했습니다')).toBeInTheDocument();

    // [계속 등록] — 창이 닫혔다가 다음 계정의 비밀번호로 다시 열린다
    rerender(<TempPasswordDialog password={null} {...props} />);
    rerender(<TempPasswordDialog password="second-pass" {...props} />);
    expect(await screen.findByDisplayValue('second-pass')).toBeInTheDocument();
    expect(screen.queryByText('복사했습니다')).not.toBeInTheDocument();
  });
});
