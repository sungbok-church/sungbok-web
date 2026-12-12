import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { NextResponse, type NextRequest } from 'next/server';

const REASONS = new Set(['inactive']);

/**
 * 서버가 로그아웃시킬 때 지나가는 주소 — 꺼진 계정 · 사용자 정보가 없는 계정(adminContext.server).
 * 서버 컴포넌트는 쿠키를 지울 수 없어서 여기(route handler)에서 세션을 끊고 로그인 화면으로 보낸다.
 * 사용자가 누르는 «로그아웃» 은 POST(아래)다.
 */
export async function GET(request: NextRequest) {
  await endSession();
  const reason = request.nextUrl.searchParams.get('reason');
  const to = new URL('/admin/login', request.url);
  if (reason && REASONS.has(reason)) to.searchParams.set('reason', reason);
  return NextResponse.redirect(to);
}

/**
 * «로그아웃» 단추(useSignOut)가 부른다 — 세션만 끊고 넘겨 보내지 않는다. 로그인 화면은 부른 쪽이 페이지째 새로 받는다
 * (authRedirect.reloadTo — 화면만 바꾸면 숨겨 둔 화면의 입력값이 남는다). Server Action 으로 하지 않는 까닭: 액션에서 쿠키를
 * 지우면 Next 가 지금 화면을 다시 그려 레이아웃의 «로그인 화면으로» 가 화면만 바꾸는 이동을 또 일으킨다.
 * 다른 사이트에서 보낸 POST 에는 로그인 쿠키(SameSite=Lax)가 실리지 않는다.
 */
export async function POST() {
  await endSession();
  return new NextResponse(null, { status: 204 });
}

/**
 * 이 브라우저의 세션만 끝낸다. scope 'local' 은 서버 응답을 기다리지 않고 쿠키부터 지운다 — 기본값(global)은 서버 호출이
 * 성공해야 쿠키를 지워서, 연결이 끊긴 순간 로그아웃하면 로그인 상태가 남는다(공용 PC 에서 위험). 다른 기기는 끊지 않는다.
 */
const endSession = async () => {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // 연결이 끊겨도 로그인 화면으로는 간다
  }
};
