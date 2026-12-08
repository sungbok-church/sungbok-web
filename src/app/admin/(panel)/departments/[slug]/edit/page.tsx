import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import { ItemEditDialog } from '@/domains/admin/components/widgets/ItemEditDialog';
import { readItems } from '@/domains/admin/components/widgets/ItemGroups';
import {
  loadMyDepartmentLimit,
  requirePermission,
} from '@/domains/admin/api/server/adminContext.server';
import { loadDepartment, loadStaffRoles } from '@/domains/admin/api/server/department.server';
import { loadWorshipGroups } from '@/domains/admin/api/server/worship.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { FormScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { DepartmentForm } from '@/domains/admin/components/widgets/DepartmentForm';
import { can } from '@/domains/admin/lib/adminNav';
import { DEPARTMENT_INFO } from '@/domains/next-generation/config/departmentInfo';
import {
  DEPARTMENT_SLUGS,
  type DepartmentSlug,
  toDbSlug,
} from '@/domains/next-generation/config/departmentSlug';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { notFound, redirect } from 'next/navigation';

// 폼은 원래 값이 있어야 그릴 수 있어 화면 전체가 서버에서 오는 대로(Deferred — ADR 0027), 오기 전에는 폼 뼈대
export const instant = true;

type Params = Promise<{ slug: string }>;

const isSlug = (s: string): s is DepartmentSlug =>
  (DEPARTMENT_SLUGS as readonly string[]).includes(s);

// 다음세대 부서 고치기(설계 6.13) — 보기 화면의 [수정] 으로 온다(2026-12-01 사용자). 저장하면 바로 공개되고 보기 화면으로.
// 담당 부서가 정해진 사람은 그 부서만.
export default function AdminDepartmentEditPage({ params }: { params: Params }) {
  return <Deferred content={departmentScreen(params)} fallback={<FormScreenSkeleton />} />;
}

/** 머리 · 폼 — 권한을 확인하고(없으면 «없음», 맡은 부서가 아니면 없는 주소) 부서를 읽어 그린다 */
const departmentScreen = async (params: Params) => {
  const { slug } = await params;
  if (!isSlug(slug)) notFound();
  const supabase = await createSupabaseServerClient();
  const deptRead = loadDepartment(supabase, slug);
  const [ctx, limit, dept, worship, roles, editItems] = await Promise.all([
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
    // «직분 편집» 창의 줄도 함께(창 부품이 따로 읽으면 폼이 그것을 기다린다 — ItemEditDialog)
    readItems(supabase, 'codes', ['STAFF_ROLE']),
  ]);
  // 조회만이면 보기 화면으로(홈 히어로 · 예배 시간표와 같다)
  if (!can(ctx.permissions, 'departments', 'UPDATE')) redirect(`/admin/departments/${slug}`);
  const worshipRows = worship.departments[slug];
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
  const name = DEPARTMENT_INFO[slug].name;

  return (
    <>
      <PageHeader title={name} />
      <DepartmentForm
        // 예배 줄이 «예배 시간표» 화면에서 바뀌어도 새로 그린다
        key={`${dept.updatedAt}:${worshipRows.map(r => r.updatedAt).join(',')}`}
        name={name}
        worshipSeen={worshipRows.map(r => ({ id: r.id, updatedAt: r.updatedAt }))}
        userId={ctx.user.id}
        slug={slug}
        updatedAt={dept.updatedAt}
        roles={roles}
        cancelHref={`/admin/departments/${slug}`}
        roleEditor={
          <ItemEditDialog
            kind="codes"
            groups={[{ key: 'STAFF_ROLE', name: '직분' }]}
            items={editItems}
            permissions={ctx.permissions}
            title="직분 편집"
            noun="직분"
          />
        }
        initial={{
          ages: dept.ages,
          tagline: dept.tagline,
          intro: dept.intro,
          extra: dept.extra,
          photos: dept.photos,
          staff: dept.staff.map(s => ({ key: s.id, ...s })),
          worship: worshipRows.map(r => ({
            key: r.id,
            id: r.id,
            day: r.day,
            name: r.name,
            startsAt: r.startsAt,
            place: r.place,
            note: r.note,
          })),
        }}
      />
    </>
  );
};
