// 오래 쉰 관리자 탭(SessionGuard · useIdleReload)이 서버에 «로그아웃됐는가» 를 묻고, 그때만 페이지를 새로 받는다.
// 묻기만 하는 까닭: 보통 요청으로 새로 받으면 세션이 살아 있을 때 proxy 가 마지막 요청 시각을 지금으로 적는다. 관리자 탭이
// 둘 이상이면 서로 번갈아 새로 받으며 세션을 늘려, 아무도 쓰지 않아도 8시간 로그아웃이 일어나지 않았다(2026-12-12 리뷰).
// 묻는 요청(fetchAdminScreen)은 깨우기 표시를 달아 시각을 남기지 않고, 8시간이 지났으면 proxy 가 그 자리에서 세션을 끊고
// 로그인 화면으로 넘겨 보낸다(redirect). 세션이 살아 있으면 새로 받아도 같은 화면이라 얻는 것이 없다.
import type { AdminScreenFetch } from '@/shared/lib/adminWarmup';

/** 로그아웃됐으면 새로 받고 true, 아니면(살아 있음 · 알 수 없음 · 망 오류) false — 부른 쪽이 조금 뒤에 다시 묻는다 */
export const reloadIfSignedOut = async (
  probe: () => Promise<AdminScreenFetch>,
  reload: () => void
): Promise<boolean> => {
  const answer = await probe().catch((): AdminScreenFetch => 'error');
  if (answer !== 'redirect') return false;
  reload();
  return true;
};
