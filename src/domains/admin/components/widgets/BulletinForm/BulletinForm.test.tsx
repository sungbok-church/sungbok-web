import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BulletinForm } from '.';

// 파일 칸이 있는 콘텐츠 폼의 저장 흐름 — 단추가 정한 상태가 Server Action 까지 가는지, 저장한 뒤 상세로 가는지
const m = vi.hoisted(() => ({
  create: vi.fn<(input: unknown) => Promise<unknown>>(async () => ({
    ok: true as const,
    data: { id: 'b9' },
  })),
  update: vi.fn<(input: unknown) => Promise<unknown>>(async () => ({
    ok: true as const,
    data: { updatedAt: 't2' },
  })),
  navigate: vi.fn(),
}));
vi.mock('@/domains/admin/api/actions/bulletinActions', () => ({
  createBulletin: m.create,
  updateBulletin: m.update,
}));
vi.mock('@/domains/admin/lib/notify', () => ({ notifyResult: vi.fn() }));
vi.mock('@/domains/admin/hooks/useAdminNavigate', () => ({ useAdminNavigate: () => m.navigate }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/bulletin/new',
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

const PAGE = {
  path: 'bulletin/0190a0b0-0000-7000-8000-000000000010/0190a0b0-0000-7000-8000-000000000011.webp',
  kind: 'IMAGE' as const,
  width: 800,
  height: 1131,
  bytes: 1000,
  originalName: '1.jpg',
  alt: null,
};
const INITIAL = { date: '2026-12-06', pages: [PAGE] };

describe('BulletinForm — 저장 흐름', () => {
  it('[공개] 는 공개로 보내고, 저장하면 새 주보의 상세로 간다', async () => {
    render(<BulletinForm userId="me" initial={INITIAL} />);
    await userEvent.click(screen.getByRole('button', { name: '공개' }));
    await waitFor(() => expect(m.create).toHaveBeenCalledTimes(1));
    expect(m.create.mock.calls[0][0]).toMatchObject({ date: '2026-12-06', status: 'PUBLISHED' });
    expect((m.create.mock.calls[0][0] as { pages: unknown[] }).pages).toHaveLength(1);
    await waitFor(() => expect(m.navigate).toHaveBeenCalledWith('/admin/bulletin/b9'));
  });

  it('임시저장 글의 Ctrl/⌘+S 는 임시저장 그대로 — 두 번 눌러도 한 번', async () => {
    render(
      <BulletinForm
        userId="me"
        initial={INITIAL}
        editing={{ id: 'b1', updatedAt: 't1', status: 'DRAFT' }}
      />
    );
    await act(async () => {
      fireEvent.keyDown(window, { key: 's', ctrlKey: true });
      fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    });
    await waitFor(() => expect(m.update).toHaveBeenCalledTimes(1));
    expect(m.update.mock.calls[0][0]).toMatchObject({ id: 'b1', updatedAt: 't1', status: 'DRAFT' });
    await waitFor(() => expect(m.navigate).toHaveBeenCalledWith('/admin/bulletin/b1'));
  });
});
