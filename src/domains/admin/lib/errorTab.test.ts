import { describe, expect, it } from 'vitest';

import { tabForErrors, tabForServerError } from './errorTab';

type Tab = 'top' | 'staff' | 'photos';
// 칸의 첫 마디 → 탭. null = 탭 밖(늘 보이는 칸)
const tabOf = (root: string): Tab | null =>
  root === 'name' ? null : root === 'tagline' ? 'top' : root === 'staff' ? 'staff' : 'photos';

describe('tabForErrors — 화면 검사에서 저장이 막혔을 때 열 탭', () => {
  it('오류가 지금 탭에 하나도 없으면 첫 오류의 탭(보이지 않는 칸의 오류로 막힌 채 남지 않게)', () => {
    expect(tabForErrors(['staff[0].name', 'photos'], 'top', tabOf)).toBe('staff');
  });
  it('지금 탭에 오류가 있거나 늘 보이는 칸의 오류면 그대로(null)', () => {
    expect(tabForErrors(['tagline', 'photos'], 'top', tabOf)).toBeNull();
    expect(tabForErrors(['name', 'photos'], 'top', tabOf)).toBeNull();
    expect(tabForErrors([], 'top', tabOf)).toBeNull();
  });
});

describe('tabForServerError — 서버가 돌려준 칸 오류', () => {
  it('첫 칸 오류의 탭 — 서버 이름(«pages.0.kind»)도 첫 마디로 본다', () => {
    const result = {
      ok: false as const,
      error: {
        code: 'INVALID_INPUT' as const,
        message: 'x',
        fields: { 'staff.0.name': ['비었습니다'] },
      },
    };
    expect(tabForServerError(result, tabOf)).toBe('staff');
  });
  it('칸 오류가 없거나 늘 보이는 칸이면 null', () => {
    expect(
      tabForServerError({ ok: false, error: { code: 'CONFLICT' as const, message: 'x' } }, tabOf)
    ).toBeNull();
    expect(
      tabForServerError(
        {
          ok: false,
          error: { code: 'INVALID_INPUT' as const, message: 'x', fields: { name: ['x'] } },
        },
        tabOf
      )
    ).toBeNull();
  });
});
