import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { loadVideoMenu, loadVideoParent } from './videoMenu.server';

const single = (rows: unknown[]) => {
  let i = 0;
  const q: Record<string, unknown> = {};
  for (const k of ['select', 'eq', 'is']) q[k] = () => q;
  q.maybeSingle = async () => ({ data: rows[i++] ?? null, error: null });
  return { from: () => q } as never;
};

describe('loadVideoMenu — 고칠 영상 분류', () => {
  it('주소의 id 가 uuid 모양이 아니면 DB 를 부르지 않고 null', async () => {
    const from = vi.fn();
    expect(await loadVideoMenu({ from } as never, 'abc')).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });

  it('이름(바꾼 이름이 먼저) · 영문 주소 · 상위 메뉴 · 잠김', async () => {
    const db = single([
      {
        id: 'm1',
        parent_id: 'p1',
        path: '/worship/friday',
        label: null,
        default_label: '금요',
        is_locked: false,
        updated_at: 't',
      },
      { key: 'worship', path: '/worship' },
    ]);
    expect(await loadVideoMenu(db, '0190a0b0-0000-7000-8000-000000000001')).toEqual({
      id: 'm1',
      updatedAt: 't',
      parent: 'worship',
      parentPath: '/worship',
      slug: 'friday',
      label: '금요',
      locked: false,
    });
  });
});

describe('loadVideoParent — 분류를 더할 상위 메뉴', () => {
  it('영상 분류를 허용한 메뉴만', async () => {
    expect(
      await loadVideoParent(
        single([{ key: 'worship', path: '/worship', child_kinds: ['VIDEO'] }]),
        'worship'
      )
    ).toEqual({ key: 'worship', path: '/worship' });
    expect(
      await loadVideoParent(single([{ key: 'about', path: '/about', child_kinds: [] }]), 'about')
    ).toBeNull();
  });
});
