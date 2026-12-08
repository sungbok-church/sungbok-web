import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { rowActorNameMap } from '@/domains/admin/api/server/auditRows.server';
import { loadAdminPastor } from '@/domains/admin/api/server/pastor.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { DetailWithPreview } from '@/domains/admin/components/features/Detail/DetailWithPreview';
import { RecordMeta } from '@/domains/admin/components/features/Detail/RecordMeta';
import { HistorySheet } from '@/domains/admin/components/features/HistorySheet';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { DetailScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { actorLabel } from '@/domains/admin/lib/actorLabel';
import { can } from '@/domains/admin/lib/adminNav';
import { pastorRoleSchema } from '@/domains/admin/lib/input/pastorInput';
import { PASTOR_ROLE_LABEL } from '@/domains/about/api/pastors';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { ExternalLinkIcon, PencilIcon } from 'lucide-react';
import { notFound } from 'next/navigation';

// 머리 · 미리보기 · 기록이 주소의 직분과 그 줄을 알아야 해 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027)
export const instant = true;

type Params = Promise<{ role: string }>;

/** 직분 → 공개 페이지 주소 */
const SITE_PATH = { LEAD: '/about/pastor', EMERITUS: '/about/pastor-emeritus' } as const;

// 원로목사 · 담임목사 보기(2026-12-07 — ADR 0035 · 설계 2026-12-07 3.5). 왼쪽은 공개 편지지 그대로, 오른쪽 «기록».
// 머리의 [수정] 으로 고친다(보기 → 수정). 담임목사 값은 홈 «담임목사 인사» · 섬기는 이들 · 꼬리말도 쓴다.
export default function AdminPastorPage({ params }: { params: Params }) {
  return <Deferred content={pastorView(params)} fallback={<DetailScreenSkeleton />} />;
}

const pastorView = async (params: Params) => {
  const role = pastorRoleSchema.safeParse((await params).role);
  if (!role.success) notFound();
  const supabase = await createSupabaseServerClient();
  const [ctx, pastor, names] = await Promise.all([
    requirePermission('pastors', 'READ'),
    loadAdminPastor(supabase, role.data),
    // 등록 · 수정한 사람 이름 — 본문과 동시에(본문을 읽은 뒤 따로 부르면 왕복이 한 번 더)
    rowActorNameMap(supabase, 'pastors', role.data),
  ]);
  if (!pastor) return <MissingItem back={{ href: '/admin', label: '대시보드로' }} />;
  const label = PASTOR_ROLE_LABEL[role.data];
  const v = pastor.values;

  return (
    <>
      <PageHeader
        title={label}
        actions={
          <>
            <Button
              variant="outline"
              nativeButton={false}
              render={<a href={SITE_PATH[role.data]} target="_blank" rel="noreferrer" />}
            >
              <ExternalLinkIcon data-icon="inline-start" />
              사이트에서 보기
            </Button>
            {can(ctx.permissions, 'pastors', 'HISTORY') && (
              <HistorySheet table="pastors" rowId={pastor.id} subject={label} />
            )}
            {can(ctx.permissions, 'pastors', 'UPDATE') && (
              <Button
                variant="accent"
                nativeButton={false}
                render={<Link href={`/admin/pastors/${(await params).role}/edit`} />}
              >
                <PencilIcon data-icon="inline-start" />
                수정
              </Button>
            )}
          </>
        }
      />
      <DetailWithPreview
        title={`${label} 소개`}
        payload={{
          menu: 'pastors',
          values: {
            role: role.data,
            name: v.name,
            salutation: v.salutation,
            headline: v.headline,
            greeting: v.greeting,
            photo: v.photo[0] ?? null,
            sign: v.sign[0] ?? null,
          },
        }}
        items={[
          {
            label: '보이는 곳',
            value:
              role.data === 'LEAD'
                ? '교회소개 › 담임목사 · 홈 «담임목사 인사» · 섬기는 이들 · 꼬리말'
                : '교회소개 › 원로목사',
          },
          { label: '이름', value: v.name },
          { label: '사진', value: v.photo.length ? '올린 사진' : '기본 사진' },
          { label: '서명', value: v.sign.length ? '올린 서명' : '기본 서명' },
        ]}
        meta={
          <RecordMeta
            createdAt={pastor.createdAt}
            createdBy={actorLabel(names, pastor.createdBy)}
            updatedAt={pastor.updatedAt}
            updatedBy={actorLabel(names, pastor.updatedBy)}
          />
        }
      />
    </>
  );
};
