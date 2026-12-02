import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NewsVideoForm } from '.';

// 콘텐츠 폼이 저장 흐름 훅(useContentFormLifecycle)과 단추 막대(ContentFormActions)에 제대로 이어졌는지 — 단추가 정한 상태가
// Server Action 까지 가는지, 저장한 뒤 상세로 가는지, 저장 중 · 옮기는 중에는 다시 보내지 않는지
const m = vi.hoisted(() => ({
  create: vi.fn<(input: unknown) => Promise<unknown>>(async () => ({
    ok: true as const,
    data: { id: 'n1' },
  })),
  update: vi.fn<(input: unknown) => Promise<unknown>>(async () => ({
    ok: true as const,
    data: { updatedAt: 't2' },
  })),
  navigate: vi.fn(),
}));
vi.mock('@/domains/admin/api/actions/newsVideoActions', () => ({
  createNewsVideo: m.create,
  updateNewsVideo: m.update,
}));
vi.mock('@/domains/admin/lib/notify', () => ({ notifyResult: vi.fn() }));
vi.mock('@/domains/admin/hooks/useAdminNavigate', () => ({ useAdminNavigate: () => m.navigate }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/announcements/new',
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

const CATEGORY = '0190a0b0-0000-7000-8000-000000000001';
const INITIAL = {
  title: '12월 첫 주 광고',
  categoryId: CATEGORY,
  date: '2026-12-06',
  video: 'Cm0wL9_z9uM',
  description: '',
};
const renderForm = (editing?: { id: string; updatedAt: string; status: 'DRAFT' | 'PUBLISHED' }) =>
  render(
    <NewsVideoForm
      feed="announcements"
      userId="me"
      initial={INITIAL}
      categories={[{ value: CATEGORY, label: '주일광고' }]}
      canAddCategory={false}
      editing={editing}
    />
  );

describe('NewsVideoForm — 저장 흐름', () => {
  it('[공개] 는 공개로 보내고, 저장하면 새 글의 상세로 간다', async () => {
    renderForm();
    await userEvent.click(screen.getByRole('button', { name: '공개' }));
    await waitFor(() => expect(m.create).toHaveBeenCalledTimes(1));
    expect(m.create.mock.calls[0][0]).toMatchObject({
      feed: 'announcements',
      title: '12월 첫 주 광고',
      status: 'PUBLISHED',
    });
    await waitFor(() => expect(m.navigate).toHaveBeenCalledWith('/admin/announcements/n1'));
  });

  it('[임시저장] 은 임시저장으로', async () => {
    renderForm();
    await userEvent.click(screen.getByRole('button', { name: '임시저장' }));
    await waitFor(() => expect(m.create).toHaveBeenCalledTimes(1));
    expect(m.create.mock.calls[0][0]).toMatchObject({ status: 'DRAFT' });
  });

  it('Ctrl/⌘+S 는 지금 상태 그대로 — 공개된 글은 바뀐 것이 있을 때만, 두 번 눌러도 한 번', async () => {
    renderForm({ id: 'n1', updatedAt: 't1', status: 'PUBLISHED' });
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    expect(m.update).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText(/제목/), '!');
    await act(async () => {
      fireEvent.keyDown(window, { key: 's', ctrlKey: true });
      fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    });
    await waitFor(() => expect(m.update).toHaveBeenCalledTimes(1));
    expect(m.update.mock.calls[0][0]).toMatchObject({
      id: 'n1',
      updatedAt: 't1',
      status: 'PUBLISHED',
      title: '12월 첫 주 광고!',
    });
    await waitFor(() => expect(m.navigate).toHaveBeenCalledWith('/admin/announcements/n1'));
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    expect(m.update).toHaveBeenCalledTimes(1);
  });
});
