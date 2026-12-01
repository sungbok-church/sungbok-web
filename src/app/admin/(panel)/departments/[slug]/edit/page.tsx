import { ItemEditDialog } from '@/domains/admin/components/widgets/ItemEditDialog';
import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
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
  const [ctx, limit, dept, worship] = await Promise.all([
    requirePermission('departments', 'READ'),
    supabase.rpc('my_department_limit'),
    loadDepartment(supabase, slug),
    loadWorshipGroups(supabase),
  ]);
  // 조회만이면 보기 화면으로(홈 히어로 · 예배 시간표와 같다)
  if (!can(ctx.permissions, 'departments', 'UPDATE')) redirect(`/admin/departments/${slug}`);
  const worshipRows = worship.departments[slug];
  if ((limit.data && limit.data !== toDbSlug(slug)) || !dept) notFound();
  const roles = await loadStaffRoles(
    supabase,
    dept.staff.map(s => s.roleId)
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
