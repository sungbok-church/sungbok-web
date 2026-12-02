import { describe, expect, it } from 'vitest';

import { actorLabel } from './actorLabel';

describe('actorLabel — 상세 아래 «수정 · 홍길동» 의 이름', () => {
  const names = { u1: '홍길동' };
  it('사람이 한 일은 이름, 예약 작업 · DB 가 한 일(없음)은 «시스템»', () => {
    expect(actorLabel(names, 'u1')).toBe('홍길동');
    expect(actorLabel(names, null)).toBe('시스템');
  });
  it('이름을 읽지 못했으면(이력 권한이 없음 등) 비운다 — 화면은 이름 없이 시각만', () => {
    expect(actorLabel(names, 'u2')).toBeUndefined();
  });
});
