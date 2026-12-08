import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { rowActorNameMap } from '@/domains/admin/api/server/auditRows.server';
import { loadAdminBrand } from '@/domains/admin/api/server/brand.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { DetailList } from '@/domains/admin/components/features/Detail/DetailList';
import { RecordMeta } from '@/domains/admin/components/features/Detail/RecordMeta';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { ScreenHeader, ScreenHistory } from '@/domains/admin/components/features/AdminSession';
import { DetailScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { BrandPreview } from '@/domains/admin/components/widgets/BrandPreview';
import { can } from '@/domains/admin/lib/adminNav';
import { MEDIA_BUCKET } from '@/domains/admin/lib/fileUpload';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { storagePublicUrl } from '@/shared/lib/storageUrl';
import { PencilIcon } from 'lucide-react';
import { actorLabel } from '@/domains/admin/lib/actorLabel';

// 머리 · 미리보기 · 기록이 그 줄을 알아야 해 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027)
export const instant = true;

// 로고 · 파비콘 보기(2026-12-01 사용자) — 왼쪽은 쓰이는 곳 네 칸(저장된 값), 오른쪽 «기록». 고치기는 머리의 [수정].
export default function AdminBrandPage() {
  return <Deferred content={brandView()} fallback={<DetailScreenSkeleton />} />;
}

const brandView = async () => {
  const supabase = await createSupabaseServerClient();
  const [ctx, brand, names] = await Promise.all([
    requirePermission('brand', 'READ'),
    loadAdminBrand(supabase),
    // 등록 · 수정한 사람 이름 — 본문과 동시에(본문을 읽은 뒤 따로 부르면 왕복이 한 번 더)
    rowActorNameMap(supabase, 'site_brand'),
  ]);
  if (!brand) return <MissingItem back={{ href: '/admin', label: '대시보드로' }} />;
  const baseUrl = readSupabaseEnv()?.url ?? '';
  const urlOf = (items: typeof brand.logo) =>
    items[0] ? storagePublicUrl(baseUrl, MEDIA_BUCKET, items[0].path) : null;
  const logo = urlOf(brand.logo);
  const icon = brand.faviconFrom === 'LOGO' ? logo : urlOf(brand.favicon);

  return (
    <>
      {/* 제목 · 이력 창 이름은 메뉴 관리에서 바꾼 이름 — 틀이 받은 메뉴로(서버가 메뉴를 다시 읽지 않는다) */}
      <ScreenHeader
        menuKey="brand"
        fallback="로고 · 파비콘"
        actions={
          <>
            {can(ctx.permissions, 'brand', 'HISTORY') && (
              <ScreenHistory
                menuKey="brand"
                fallback="로고 · 파비콘"
                table="site_brand"
                rowId={brand.id}
              />
            )}
            {can(ctx.permissions, 'brand', 'UPDATE') && (
              <Button
                variant="accent"
                nativeButton={false}
                render={<Link href="/admin/brand/edit" />}
              >
                <PencilIcon data-icon="inline-start" />
                수정
              </Button>
            )}
          </>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <Card>
          <CardHeader>
            <CardTitle>쓰이는 곳</CardTitle>
          </CardHeader>
          <CardContent>
            <BrandPreview logo={logo} icon={icon} />
          </CardContent>
        </Card>
        <Card size="sm" className="lg:sticky lg:top-20">
          <CardHeader>
            <CardTitle>기록</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <DetailList
              items={[
                {
                  label: '로고',
                  value: brand.logo[0]?.originalName ?? '없음(파란 점 · 교회 아이콘)',
                },
                {
                  label: '파비콘',
                  value:
                    brand.faviconFrom === 'LOGO'
                      ? brand.logo.length
                        ? '로고와 같게'
                        : '로고와 같게(로고가 없어 기본 파비콘)'
                      : (brand.favicon[0]?.originalName ?? '기본(자주색 «성복교회»)'),
                },
              ]}
            />
            <RecordMeta
              createdAt={brand.createdAt}
              createdBy={actorLabel(names, brand.createdBy)}
              updatedAt={brand.updatedAt}
              updatedBy={actorLabel(names, brand.updatedBy)}
            />
          </CardContent>
        </Card>
      </div>
    </>
  );
};
