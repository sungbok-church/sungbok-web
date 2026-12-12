import { describe, expect, it } from 'vitest';

import { FLASH_KEY, leaveFlash, takeFlash } from './flashNotice';

const memoryStorage = () => {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    map,
  };
};

const throwing = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
  removeItem: () => {
    throw new Error('blocked');
  },
};

describe('flashNotice — 페이지를 새로 받은 뒤 한 번 띄울 알림', () => {
  it('남긴 알림은 한 번만 꺼낸다', () => {
    const s = memoryStorage();
    leaveFlash(s, '비밀번호를 변경하였습니다.');
    expect(s.map.get(FLASH_KEY)).toBe('비밀번호를 변경하였습니다.');
    expect(takeFlash(s)).toBe('비밀번호를 변경하였습니다.');
    expect(takeFlash(s)).toBeNull();
  });

  it('남긴 것이 없으면 null', () => {
    expect(takeFlash(memoryStorage())).toBeNull();
  });

  it('저장소를 못 쓰는 브라우저에서도 던지지 않는다(알림만 빠진다)', () => {
    expect(() => leaveFlash(throwing, '가')).not.toThrow();
    expect(takeFlash(throwing)).toBeNull();
  });
});
