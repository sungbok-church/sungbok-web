import { loadAdminContext } from '@/domains/admin/api/server/adminContext.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { NavMap } from '@/domains/admin/components/features/NavMap';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { storageUsage } from '@/domains/admin/lib/storageUsage';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Card, CardContent, CardHeader } from '@/shared/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/shared/components/ui/empty';
import { Skeleton } from '@/shared/components/ui/skeleton';

// 머리(인사)부터 사람마다 달라 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027), 오기 전에는 같은 배치의 뼈대
export const instant = true;

// 관리자 첫 화면 — 인사(오른쪽에 저장 공간 한 줄) · 홈페이지 지도(2026-12-07 사용자 — 숫자 카드 · 이번 주 할 일은 뺐다)
export default function AdminHomePage() {
  return <Deferred content={dashboard()} fallback={<DashboardSkeleton />} />;
}

/** 인사 · 저장 공간 · 홈페이지 지도 — 로그인 정보와 저장 공간을 읽어 그린다 */
const dashboard = async () => {
  const supabase = await createSupabaseServerClient();
  const [{ profile, nav }, storageBytes] = await Promise.all([
    loadAdminContext(),
    // 올린 파일 크기의 합(바이트) — 못 읽으면 줄을 빼려고 null
    supabase.rpc('storage_usage').then(r => (r.error ? null : Number(r.data))),
  ]);
  const usage = storageBytes === null ? null : storageUsage(storageBytes);

  return (
    <>
      <PageHeader
        title={profile.name ? `${profile.name}님, 안녕하세요` : '안녕하세요'}
        actions={
          usage && (
            <p className="text-muted-foreground m-0 self-center text-sm tabular-nums">
              저장 공간 {usage.used} / {usage.included} ({usage.percent}%)
            </p>
          )
        }
      />

      {/* 홈페이지 지도 — 왼쪽 메뉴와 같은 묶음 · 권한 있는 메뉴만(2026-12-07 ADR 0035) */}
      {nav.some(g => g.key !== 'dashboard') ? (
        <NavMap nav={nav} />
      ) : (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>쓸 수 있는 메뉴가 없습니다</EmptyTitle>
            <EmptyDescription>관리 담당자에게 권한을 요청해 주세요.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </>
  );
};

/** 첫 화면을 읽는 동안의 뼈대 — 인사 · 지도 칸(위 배치와 같다). 본문의 간격을 그대로 쓰려고 contents */
const DashboardSkeleton = () => (
  <div role="status" aria-label="불러오는 중" className="contents">
    <Skeleton className="h-8 w-56" />
    <div className="flex flex-col gap-3">
      <Skeleton className="h-5 w-24" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} size="sm">
            <CardHeader>
              <Skeleton className="h-4 w-20" />
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {Array.from({ length: 3 }, (_, j) => (
                <Skeleton key={j} className="h-4 w-full" />
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  </div>
);
