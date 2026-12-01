import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { actorNameMap } from '@/domains/admin/api/server/auditRows.server';
import { loadAdminBrand } from '@/domains/admin/api/server/brand.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { DetailList } from '@/domains/admin/components/features/Detail/DetailList';
import { RecordMeta } from '@/domains/admin/components/features/Detail/RecordMeta';
import { HistorySheet } from '@/domains/admin/components/features/HistorySheet';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { DetailScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { BrandPreview } from '@/domains/admin/components/widgets/BrandPreview';
import { can, screenLabel } from '@/domains/admin/lib/adminNav';
import { MEDIA_BUCKET } from '@/domains/admin/lib/fileUpload';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { storagePublicUrl } from '@/shared/lib/storageUrl';
import { PencilIcon } from 'lucide-react';
import { notFound } from 'next/navigation';

// 머리 · 미리보기 · 기록이 그 줄을 알아야 해 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027)
export const instant = true;

// 로고 · 파비콘 보기(2026-12-01 사용자) — 왼쪽은 쓰이는 곳 네 칸(저장된 값), 오른쪽 «기록». 고치기는 머리의 [수정].
export default function AdminBrandPage() {
  return <Deferred content={brandView()} fallback={<DetailScreenSkeleton />} />;
}

const brandView = async () => {
  const supabase = await createSupabaseServerClient();
  const [ctx, brand] = await Promise.all([
    requirePermission('brand', 'READ'),
    loadAdminBrand(supabase),
  ]);
  if (!brand) notFound();
  const names = await actorNameMap(supabase, [brand.createdBy, brand.updatedBy]);
  const title = screenLabel(ctx.nav, 'brand', '로고 · 파비콘');
  const baseUrl = readSupabaseEnv()?.url ?? '';
  const urlOf = (items: typeof brand.logo) =>
    items[0] ? storagePublicUrl(baseUrl, MEDIA_BUCKET, items[0].path) : null;
  const logo = urlOf(brand.logo);
  const icon = brand.faviconFrom === 'LOGO' ? logo : urlOf(brand.favicon);

  return (
    <>
      <PageHeader
        title={title}
        actions={
          <>
            {can(ctx.permissions, 'brand', 'HISTORY') && (
              <HistorySheet table="site_brand" rowId={brand.id} subject={title} />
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
            <BrandPreview logo={logo} icon={icon} showName={brand.showName} />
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
                  label: '교회 이름',
                  value:
                    brand.logo.length === 0
                      ? '파란 점 옆에 보임'
                      : brand.showName
                        ? '로고 옆에 보임'
                        : '숨김',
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
              createdBy={brand.createdBy ? names[brand.createdBy] : '시스템'}
              updatedAt={brand.updatedAt}
              updatedBy={brand.updatedBy ? names[brand.updatedBy] : '시스템'}
            />
          </CardContent>
        </Card>
      </div>
    </>
  );
};
