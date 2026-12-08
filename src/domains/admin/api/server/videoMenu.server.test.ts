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

  it('이름(바꾼 이름이 먼저) · 영문 주소 · 상위 메뉴 · 잠김 — 상위 메뉴와 함께 한 번에 읽는다', async () => {
    const calls: unknown[][] = [];
    let reads = 0;
    const q: Record<string, unknown> = {};
    for (const k of ['select', 'eq', 'is'])
      q[k] = (...args: unknown[]) => (calls.push([k, ...args]), q);
    q.maybeSingle = async () => {
      reads += 1;
      return {
        data: {
          key: 'worship',
          path: '/worship',
          menus: [
            {
              id: 'm1',
              path: '/worship/friday',
              label: null,
              default_label: '금요',
              is_locked: false,
              updated_at: 't',
            },
          ],
        },
        error: null,
      };
    };
    const id = '0190a0b0-0000-7000-8000-000000000001';
    expect(await loadVideoMenu({ from: () => q } as never, id)).toEqual({
      id: 'm1',
      updatedAt: 't',
      parent: 'worship',
      parentPath: '/worship',
      slug: 'friday',
      label: '금요',
      locked: false,
    });
    expect(reads).toBe(1);
    // 상위 메뉴 쪽에서 그 분류 하나만 딸려 읽는다(메뉴 표가 자기를 가리켜 분류 → 상위로는 묶어 읽지 못한다)
    expect(calls).toContainEqual(['eq', 'menus.id', id]);
    expect(calls).toContainEqual(['eq', 'menus.kind', 'VIDEO']);
  });

  it('없거나 영상 분류가 아니면 null, 주소가 없으면 null', async () => {
    const db = (data: unknown) => {
      const q: Record<string, unknown> = {};
      for (const k of ['select', 'eq', 'is']) q[k] = () => q;
      q.maybeSingle = async () => ({ data, error: null });
      return { from: () => q } as never;
    };
    const id = '0190a0b0-0000-7000-8000-000000000001';
    expect(await loadVideoMenu(db(null), id)).toBeNull();
    expect(
      await loadVideoMenu(
        db({ key: 'worship', path: '/worship', menus: [{ id: 'm1', path: null }] }),
        id
      )
    ).toBeNull();
    expect(
      await loadVideoMenu(
        db({ key: 'worship', path: null, menus: [{ id: 'm1', path: '/a/b' }] }),
        id
      )
    ).toBeNull();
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
