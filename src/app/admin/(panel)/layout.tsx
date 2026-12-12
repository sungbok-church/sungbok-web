import { loadAdminContext, PASSWORD_PATH } from '@/domains/admin/api/server/adminContext.server';
import { FlashNotice } from '@/domains/admin/components/features/FlashNotice';
import { SessionGuard } from '@/domains/admin/components/features/SessionGuard';
import { AdminShell } from '@/domains/admin/components/widgets/AdminShell';
import { prefillPaths } from '@/domains/admin/lib/screenPrefill';
import { Toaster } from '@/shared/components/ui/toast';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

// 처음 열 때(주소줄 · 새로 고침)는 이 틀이 로그인 정보를 읽는 동안 기다려도 된다. 틀은 화면을 옮겨도 다시 그리지 않으므로
// 관리자 안에서 옮겨 다니는 것은 각 화면의 미리 만든 틀로 즉시 보인다(Next 안내 «Disabling instant» 의 tabs 예 — ADR 0027).
export const instant = false;

// 로그인해야 보이는 관리자 화면의 틀. proxy 가 먼저 걸러 내지만 여기서 한 번 더 확인한다.
// 왼쪽 메뉴는 DB 메뉴 중 권한이 있는 것만(adminContext.server). 페이지는 각자 requirePermission 으로 다시 확인한다.
export default async function AdminPanelLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { user, profile, permissions, nav } = await loadAdminContext();
  // 첫 로그인 · 비밀번호 초기화 뒤에는 비밀번호부터 바꾼다(그 화면은 이 묶음 밖에 있다)
  if (profile.mustChangePassword) redirect(PASSWORD_PATH);
  // 왼쪽 메뉴를 접어 뒀으면 접힌 채로 그린다(ui/sidebar 가 접을 때 적는 쿠키)
  const sidebarOpen = (await cookies()).get('sidebar_state')?.value !== 'false';
  return (
    // 저장 · 삭제 결과 알림(notifyResult)이 뜨는 자리
    <Toaster>
      {/* 페이지를 새로 받기 전에 남긴 알림(비밀번호를 바꾼 뒤 «비밀번호를 변경하였습니다») */}
      <FlashNotice />
      {/* 로그아웃된 뒤 · 오래 두었을 때 앞사람의 관리자 화면이 남지 않게 */}
      <SessionGuard />
      <AdminShell
        user={user}
        userName={profile.name}
        nav={nav}
        permissions={permissions}
        defaultOpen={sidebarOpen}
        prefill={{
          // Vercel 이 배포마다 주는 값(실행 중에도 읽힌다 — 같은 커밋을 다시 배포해도 바뀐다). 로컬에는 없다
          deployId: process.env.VERCEL_DEPLOYMENT_ID ?? '',
          paths: prefillPaths(nav, permissions),
        }}
      >
        {children}
      </AdminShell>
    </Toaster>
  );
}
