import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import {
  loadMyDepartmentLimit,
  requirePermission,
} from '@/domains/admin/api/server/adminContext.server';
import { rowActorNameMap } from '@/domains/admin/api/server/auditRows.server';
import { loadDepartment, loadStaffRoles } from '@/domains/admin/api/server/department.server';
import { loadWorshipGroups } from '@/domains/admin/api/server/worship.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { DetailWithPreview } from '@/domains/admin/components/features/Detail/DetailWithPreview';
import { RecordMeta } from '@/domains/admin/components/features/Detail/RecordMeta';
import { HistorySheet } from '@/domains/admin/components/features/HistorySheet';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { DetailScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { can } from '@/domains/admin/lib/adminNav';
import { formatKoTime, WORSHIP_DAY_LABEL } from '@/domains/home/api/worshipSchedule';
import { DEPARTMENT_INFO } from '@/domains/next-generation/config/departmentInfo';
import {
  DEPARTMENT_SLUGS,
  type DepartmentSlug,
  toDbSlug,
} from '@/domains/next-generation/config/departmentSlug';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { ExternalLinkIcon, PencilIcon } from 'lucide-react';
import { notFound } from 'next/navigation';
import { actorLabel } from '@/domains/admin/lib/actorLabel';

// 머리 · 미리보기 · 기록이 주소의 부서와 그 줄을 알아야 해 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027)
export const instant = true;

type Params = Promise<{ slug: string }>;

const isSlug = (s: string): s is DepartmentSlug =>
  (DEPARTMENT_SLUGS as readonly string[]).includes(s);

// 다음세대 부서 보기(2026-12-01 사용자 — 바로 고치지 않고 지금 공개된 모습을 먼저, [수정] 으로 고친다). 왼쪽은 공개 부서 페이지
// 그대로, 오른쪽 «기록». 담당 부서가 정해진 사람은 그 부서만.
export default function AdminDepartmentPage({ params }: { params: Params }) {
  return <Deferred content={departmentView(params)} fallback={<DetailScreenSkeleton />} />;
}

const departmentView = async (params: Params) => {
  const { slug } = await params;
  if (!isSlug(slug)) notFound();
  const supabase = await createSupabaseServerClient();
  const deptRead = loadDepartment(supabase, slug);
  const [ctx, limit, dept, worship, roles, names] = await Promise.all([
    requirePermission('departments', 'READ'),
    // 왼쪽 메뉴(레이아웃)와 같은 읽기 — 한 요청 안에서 한 번
    loadMyDepartmentLimit(),
    deptRead,
    loadWorshipGroups(supabase),
    // 직분은 부서와 함께 읽는다(고른 직분은 부서가 오면 — 꺼진 직분도 남기려고)
    loadStaffRoles(
      supabase,
      deptRead.then(d => d?.staff.map(s => s.roleId) ?? [])
    ),
    // 등록 · 수정한 사람 이름 — 본문과 동시에(본문을 읽은 뒤 따로 부르면 왕복이 한 번 더)
    rowActorNameMap(supabase, 'departments', toDbSlug(slug)),
  ]);
  // 맡은 부서가 아니면 없는 페이지(있는지조차 드러내지 않는다), 맡은 부서인데 줄이 없으면 «정보 없음»
  if (limit.data && limit.data !== toDbSlug(slug)) notFound();
  // 담당 부서가 정해진 사람은 부서 목록이 다시 이 부서로 보내므로 대시보드로
  if (!dept)
    return (
      <MissingItem
        back={
          limit.data
            ? { href: '/admin', label: '대시보드로' }
            : { href: '/admin/departments', label: '목록으로' }
        }
      />
    );
  const roleLabel = (id: string) => roles.find(r => r.value === id)?.label ?? '';
  const name = DEPARTMENT_INFO[slug].name;
  const rows = worship.departments[slug];

  return (
    <>
      <PageHeader
        title={name}
        actions={
          <>
            <Button
              variant="outline"
              nativeButton={false}
              render={<a href={`/next-generation/${slug}`} target="_blank" rel="noreferrer" />}
            >
              <ExternalLinkIcon data-icon="inline-start" />
              사이트에서 보기
            </Button>
            {can(ctx.permissions, 'departments', 'HISTORY') && (
              <HistorySheet table="departments" rowId={dept.id} subject={name} />
            )}
            {can(ctx.permissions, 'departments', 'UPDATE') && (
              <Button
                variant="accent"
                nativeButton={false}
                render={<Link href={`/admin/departments/${slug}/edit`} />}
              >
                <PencilIcon data-icon="inline-start" />
                수정
              </Button>
            )}
          </>
        }
      />
      <DetailWithPreview
        title={`${name} 페이지`}
        payload={
          dept.photos.length > 0
            ? {
                menu: 'departments',
                values: {
                  slug,
                  ages: dept.ages,
                  tagline: dept.tagline,
                  intro: dept.intro,
                  extra: dept.extra,
                  photos: dept.photos,
                  staff: dept.staff.map(s => ({
                    name: s.name,
                    roleLabel: roleLabel(s.roleId),
                    greeting: s.greeting,
                    photo: s.photo[0] ?? null,
                  })),
                  worship: rows.map(r => ({ day: r.day, startsAt: r.startsAt, place: r.place })),
                },
              }
            : null
        }
        empty="사진이 없어 부서 페이지를 그릴 수 없습니다."
        items={[
          { label: '대상 나이', value: dept.ages },
          {
            label: '예배',
            value: rows.length ? (
              <span className="flex flex-col gap-0.5">
                {rows.map(r => (
                  <span key={r.id}>
                    {WORSHIP_DAY_LABEL[r.day]} {formatKoTime(r.startsAt)} · {r.place}
                  </span>
                ))}
              </span>
            ) : (
              '없음'
            ),
          },
          {
            label: '담당자',
            value: dept.staff.length
              ? dept.staff.map(s => `${s.name}(${roleLabel(s.roleId)})`).join(', ')
              : '없음',
          },
          { label: '사진', value: `${dept.photos.length}장` },
          { label: '주소', value: `/next-generation/${slug}` },
        ]}
        meta={
          <RecordMeta
            createdAt={dept.createdAt}
            createdBy={actorLabel(names, dept.createdBy)}
            updatedAt={dept.updatedAt}
            updatedBy={actorLabel(names, dept.updatedBy)}
          />
        }
      />
    </>
  );
};
