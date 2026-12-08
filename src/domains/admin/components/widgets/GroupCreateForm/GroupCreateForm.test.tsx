import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { notifyResult } from '@/domains/admin/lib/notify';
import { buildMatrix, type MatrixMenu } from '@/domains/admin/lib/permissionMatrix';

import { GroupCreateForm } from '.';

const m = vi.hoisted(() => ({
  createGroup: vi.fn(),
  // 기본은 «이름 없음 — 통과»
  checkGroupName: vi.fn<(input: { name: string }) => Promise<unknown>>(async () => ({ ok: true })),
  navigate: vi.fn(),
}));
vi.mock('@/domains/admin/api/actions/groupActions', () => ({
  createGroup: m.createGroup,
  checkGroupName: m.checkGroupName,
}));
vi.mock('@/domains/admin/lib/notify', () => ({ notifyResult: vi.fn() }));
vi.mock('@/domains/admin/hooks/useAdminNavigate', () => ({ useAdminNavigate: () => m.navigate }));

afterEach(() => {
  vi.clearAllMocks();
  m.checkGroupName.mockImplementation(async () => ({ ok: true }));
  localStorage.clear();
});

const MENUS: MatrixMenu[] = [
  { key: 'content', label: '콘텐츠', parentKey: null, sort: 10, actions: [] },
  { key: 'bulletin', label: '주보', parentKey: 'content', sort: 10, actions: ['READ', 'UPDATE'] },
];
const MATRIX = buildMatrix(MENUS, []);
const GROUP_ID = '0190a0b0-0000-7000-8000-000000000009';

describe('GroupCreateForm — 두 단계 새 그룹', () => {
  it('이미 있는 이름이면 «다음» 에서 이름 칸에 알리고 권한 단계로 가지 않는다 — 고치면 간다', async () => {
    m.checkGroupName.mockResolvedValueOnce({
      ok: false,
      error: { code: 'DUPLICATE', message: '', fields: { name: ['이미 있는 그룹 이름입니다.'] } },
    });
    const user = userEvent.setup();
    render(<GroupCreateForm userId="me" matrix={MATRIX} />);
    await user.type(screen.getByLabelText(/그룹 이름/), '주보 담당');
    await user.click(screen.getByRole('button', { name: /다음/ }));
    expect(await screen.findByText('이미 있는 그룹 이름입니다.')).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: '주보 권한' })).toBeNull();
    expect(m.createGroup).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/그룹 이름/), '2');
    await user.click(screen.getByRole('button', { name: /다음/ }));
    expect(
      within(await screen.findByRole('radiogroup', { name: '주보 권한' })).getByRole('radio', {
        name: '관리',
      })
    ).toBeInTheDocument();
    expect(screen.queryByText('이미 있는 그룹 이름입니다.')).toBeNull();
  });

  it('이름을 확인하지 못하면(서버 오류) 권한 단계로 가지 않는다', async () => {
    m.checkGroupName.mockResolvedValueOnce({
      ok: false,
      error: { code: 'INTERNAL', message: '잠시 뒤 다시 해 주세요.' },
    });
    const user = userEvent.setup();
    render(<GroupCreateForm userId="me" matrix={MATRIX} />);
    await user.type(screen.getByLabelText(/그룹 이름/), '주보 담당');
    await user.click(screen.getByRole('button', { name: /다음/ }));
    await waitFor(() =>
      expect(notifyResult).toHaveBeenCalledWith(
        expect.objectContaining({ ok: false, error: expect.objectContaining({ code: 'INTERNAL' }) })
      )
    );
    expect(screen.queryByRole('radiogroup', { name: '주보 권한' })).toBeNull();
  });

  it('묻다가 실패해도(배포 뒤 예전 화면 · 망 끊김) «다음» 이 잠기지 않는다 — 알리고 다시 누를 수 있다', async () => {
    m.checkGroupName.mockRejectedValueOnce(new Error('Server Action not found'));
    const user = userEvent.setup();
    render(<GroupCreateForm userId="me" matrix={MATRIX} />);
    await user.type(screen.getByLabelText(/그룹 이름/), '주보 담당');
    await user.click(screen.getByRole('button', { name: /다음/ }));
    await waitFor(() =>
      expect(notifyResult).toHaveBeenCalledWith(
        expect.objectContaining({ ok: false, error: expect.objectContaining({ code: 'INTERNAL' }) })
      )
    );
    expect(screen.getByRole('button', { name: /다음/ })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: /다음/ }));
    expect(
      within(await screen.findByRole('radiogroup', { name: '주보 권한' })).getByRole('radio', {
        name: '관리',
      })
    ).toBeInTheDocument();
  });

  it('묻는 동안은 «다음» 을 다시 눌러도 한 번만 묻는다', async () => {
    let answer: (v: unknown) => void = () => {};
    m.checkGroupName.mockImplementationOnce(() => new Promise(r => (answer = r)));
    const user = userEvent.setup();
    render(<GroupCreateForm userId="me" matrix={MATRIX} />);
    // 이름 칸에서 Enter(폼 제출) · Ctrl+S — 단추가 아니라 next 의 막기가 지키는 길
    await user.type(screen.getByLabelText(/그룹 이름/), '주보 담당{Enter}');
    expect(screen.getByRole('button', { name: /다음/ })).toBeDisabled();
    await user.keyboard('{Enter}');
    await user.keyboard('{Control>}s{/Control}');
    expect(m.checkGroupName).toHaveBeenCalledTimes(1);
    answer({ ok: true });
    expect(
      within(await screen.findByRole('radiogroup', { name: '주보 권한' })).getByRole('radio', {
        name: '관리',
      })
    ).toBeInTheDocument();
  });

  it('이름이 없으면 권한 단계로 가지 않는다', async () => {
    const user = userEvent.setup();
    render(<GroupCreateForm userId="me" matrix={MATRIX} />);
    await user.click(screen.getByRole('button', { name: /다음/ }));
    expect(await screen.findByText('그룹 이름을 넣어 주세요.')).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: '주보 권한' })).toBeNull();
  });

  it('이름 → 권한 표 → 만들기: 고른 단계(관리 = 조회 · 수정)로 만들고 상세로 간다', async () => {
    m.createGroup.mockResolvedValue({ ok: true, data: { id: GROUP_ID } });
    const user = userEvent.setup();
    render(<GroupCreateForm userId="me" matrix={MATRIX} />);
    await user.type(screen.getByLabelText(/그룹 이름/), '주보 담당');
    const nextButton = screen.getByRole('button', { name: /다음/ });
    await user.click(nextButton);
    // 같은 자리의 «그룹 만들기» 는 새 단추여야 한다 — 같은 단추의 종류만 submit 으로 바뀌면 «다음» 누름이 제출된다
    expect(await screen.findByRole('button', { name: '그룹 만들기' })).not.toBe(nextButton);

    // «다음» 은 이름만 서버에 물어보고 만들지는 않는다
    await user.click(
      within(await screen.findByRole('radiogroup', { name: '주보 권한' })).getByRole('radio', {
        name: '관리',
      })
    );
    expect(m.checkGroupName).toHaveBeenCalledWith({ name: '주보 담당' });
    expect(m.createGroup).not.toHaveBeenCalled();
    // 이전으로 돌아가도 쓴 이름은 그대로
    await user.click(screen.getByRole('button', { name: /이전/ }));
    expect(screen.getByLabelText(/그룹 이름/)).toHaveValue('주보 담당');
    await user.click(screen.getByRole('button', { name: /다음/ }));
    expect(
      within(screen.getByRole('radiogroup', { name: '주보 권한' })).getByRole('radio', {
        name: '관리',
      })
    ).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('button', { name: '그룹 만들기' }));

    await waitFor(() => expect(m.createGroup).toHaveBeenCalledTimes(1));
    expect(m.createGroup).toHaveBeenCalledWith({
      name: '주보 담당',
      description: '',
      permissions: expect.arrayContaining([
        { menuKey: 'bulletin', action: 'READ' },
        { menuKey: 'bulletin', action: 'UPDATE' },
      ]),
    });
    await waitFor(() => expect(m.navigate).toHaveBeenCalledWith(`/admin/groups/${GROUP_ID}`));
  });

  it('서버가 이름 오류를 주면 첫 단계를 열어 보이고, 권한 칸 오류는 다음 제출을 막지 않는다', async () => {
    m.createGroup
      .mockResolvedValueOnce({
        ok: false,
        error: { code: 'DUPLICATE', message: '', fields: { name: ['이미 있는 이름입니다.'] } },
      })
      .mockResolvedValueOnce({
        ok: false,
        error: {
          code: 'INVALID_INPUT',
          message: '',
          fields: { 'permissions.0': ['다시 골라 주세요.'] },
        },
      })
      .mockResolvedValueOnce({ ok: true, data: { id: GROUP_ID } });
    const user = userEvent.setup();
    render(<GroupCreateForm userId="me" matrix={MATRIX} />);
    await user.type(screen.getByLabelText(/그룹 이름/), '주보 담당');
    await user.click(screen.getByRole('button', { name: /다음/ }));
    await user.click(screen.getByRole('button', { name: '그룹 만들기' }));

    expect(await screen.findByText('이미 있는 이름입니다.')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/그룹 이름/), '2');
    await user.click(screen.getByRole('button', { name: /다음/ }));
    await user.click(screen.getByRole('button', { name: '그룹 만들기' }));
    await waitFor(() => expect(m.createGroup).toHaveBeenCalledTimes(2));

    await user.click(screen.getByRole('button', { name: '그룹 만들기' }));
    await waitFor(() => expect(m.createGroup).toHaveBeenCalledTimes(3));
  });
});
