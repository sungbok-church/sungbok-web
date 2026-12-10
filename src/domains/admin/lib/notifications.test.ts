import { describe, expect, it } from 'vitest';

import { NOTIFICATION_KINDS, notificationSummary } from './notifications';

describe('NOTIFICATION_KINDS', () => {
  it('새가족 접수 — 새가족 조회 권한이 있어야 받는다', () => {
    expect(NOTIFICATION_KINDS).toContainEqual({
      kind: 'NEWCOMER',
      label: '새가족 접수',
      hint: '새가족 조회 권한이 있어야 받습니다.',
    });
  });
});

describe('notificationSummary — 상세 화면의 «알림 메일» 한 줄', () => {
  it('켠 것이 없으면 «받지 않음»', () => {
    expect(notificationSummary([])).toBe('받지 않음');
  });

  it('켠 알림 이름을 목록 순서대로', () => {
    expect(notificationSummary(['NEWCOMER'])).toBe('새가족 접수');
  });
});
