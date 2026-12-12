// 페이지를 통째로 새로 받은 뒤 한 번 띄울 알림 — 비밀번호를 바꾸고 대시보드를 새로 받을 때(PasswordForm → FlashNotice).
// 새로 받으면 알림 상자도 처음부터 다시 그려져 그 전에 띄운 알림이 사라지므로, 이 탭의 sessionStorage 에 남겨 두었다가 꺼낸다.
// 저장소를 못 쓰는 브라우저(사생활 보호 모드 등)에서도 던지지 않는다 — 알림만 빠진다.
import { safely } from './adminStorage';

type FlashStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const FLASH_KEY = 'admin-flash';

export const leaveFlash = (storage: FlashStorage, message: string) =>
  safely(() => storage.setItem(FLASH_KEY, message), undefined);

/** 남긴 알림을 꺼낸다(꺼내면 지운다 — 한 번만 뜬다). 없으면 null */
export const takeFlash = (storage: FlashStorage): string | null =>
  safely(() => {
    const message = storage.getItem(FLASH_KEY);
    if (message !== null) storage.removeItem(FLASH_KEY);
    return message;
  }, null);
