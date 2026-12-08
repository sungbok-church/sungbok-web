import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { rowActorNameMap } from '@/domains/admin/api/server/auditRows.server';
import { loadAdminChurchLocation } from '@/domains/admin/api/server/churchLocation.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { DetailWithPreview } from '@/domains/admin/components/features/Detail/DetailWithPreview';
import { RecordMeta } from '@/domains/admin/components/features/Detail/RecordMeta';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { ScreenHeader, ScreenHistory } from '@/domains/admin/components/features/AdminSession';
import { DetailScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { actorLabel } from '@/domains/admin/lib/actorLabel';
import { can } from '@/domains/admin/lib/adminNav';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { ExternalLinkIcon, PencilIcon } from 'lucide-react';

// 머리 · 미리보기 · 기록이 그 줄을 알아야 해 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027)
export const instant = true;

// 찾아오시는 길 보기(2026-12-07 — ADR 0035 · 설계 2026-12-07 3.5). 왼쪽은 공개 «오시는 길» 그대로, 오른쪽 «기록».
// 머리의 [수정] 으로 고친다(다른 설정 화면과 같다 — 보기 → 수정).
export default function AdminLocationPage() {
  return <Deferred content={locationView()} fallback={<DetailScreenSkeleton />} />;
}

const TITLE = '찾아오시는 길';

const locationView = async () => {
  const supabase = await createSupabaseServerClient();
  const [ctx, location, names] = await Promise.all([
    requirePermission('location', 'READ'),
    loadAdminChurchLocation(supabase),
    // 등록 · 수정한 사람 이름 — 본문과 동시에(본문을 읽은 뒤 따로 부르면 왕복이 한 번 더)
    rowActorNameMap(supabase, 'church_location'),
  ]);
  if (!location) return <MissingItem back={{ href: '/admin', label: '대시보드로' }} />;

  return (
    <>
      {/* 제목 · 이력 창 이름은 메뉴 관리에서 바꾼 이름 — 틀이 받은 메뉴로(서버가 메뉴를 다시 읽지 않는다) */}
      <ScreenHeader
        menuKey="location"
        fallback={TITLE}
        actions={
          <>
            <Button
              variant="outline"
              nativeButton={false}
              render={<a href="/location" target="_blank" rel="noreferrer" />}
            >
              <ExternalLinkIcon data-icon="inline-start" />
              사이트에서 보기
            </Button>
            {can(ctx.permissions, 'location', 'HISTORY') && (
              <ScreenHistory
                menuKey="location"
                fallback={TITLE}
                table="church_location"
                rowId={location.id}
              />
            )}
            {can(ctx.permissions, 'location', 'UPDATE') && (
              <Button
                variant="accent"
                nativeButton={false}
                render={<Link href="/admin/location/edit" />}
              >
                <PencilIcon data-icon="inline-start" />
                수정
              </Button>
            )}
          </>
        }
      />
      <DetailWithPreview
        title={TITLE}
        payload={{ menu: 'location', values: location.values }}
        items={[
          {
            label: '보이는 곳',
            value: '찾아오시는 길 · 꼬리말 · 홈 «처음 오신 분께» · 새가족 등록·문의 창',
          },
        ]}
        meta={
          <RecordMeta
            createdAt={location.createdAt}
            createdBy={actorLabel(names, location.createdBy)}
            updatedAt={location.updatedAt}
            updatedBy={actorLabel(names, location.updatedBy)}
          />
        }
      />
    </>
  );
};
