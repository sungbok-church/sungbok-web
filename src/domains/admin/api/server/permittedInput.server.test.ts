import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { permittedInput } from './permittedInput.server';

const m = vi.hoisted(() => ({ allowed: true }));
vi.mock('./adminContext.server', () => ({
  actionPermission: vi.fn(async () => (m.allowed ? { user: { id: 'u1' } } : null)),
  NO_PERMISSION: { ok: false, error: { code: 'NO_PERMISSION', message: '권한이 없습니다.' } },
}));

afterEach(() => {
  m.allowed = true;
});

describe('permittedInput — Server Action 의 앞머리', () => {
  const schema = z.object({ id: z.string().min(1, '비었습니다') });

  it('권한이 있고 입력이 맞으면 다듬은 값', async () => {
    expect(await permittedInput('bulletin', 'DELETE', schema, { id: 'a' })).toEqual({
      ok: true,
      data: { id: 'a' },
    });
  });

  it('권한이 먼저 — 없으면 입력이 틀려도 «권한이 없습니다»', async () => {
    m.allowed = false;
    expect(await permittedInput('bulletin', 'DELETE', schema, { id: '' })).toMatchObject({
      ok: false,
      error: { code: 'NO_PERMISSION' },
    });
  });

  it('입력이 틀리면 칸 오류', async () => {
    expect(await permittedInput('bulletin', 'DELETE', schema, { id: '' })).toMatchObject({
      ok: false,
      error: { code: 'INVALID_INPUT', fields: { id: ['비었습니다'] } },
    });
  });
});
