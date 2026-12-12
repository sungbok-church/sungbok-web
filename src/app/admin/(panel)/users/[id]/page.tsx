import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { can } from '@/domains/admin/lib/adminNav';
import { rowActorNameMap } from '@/domains/admin/api/server/auditRows.server';
import { DEPARTMENTS } from '@/domains/admin/lib/departments';
import { canEditUser } from '@/domains/admin/lib/userAccess';
import { notificationSummary } from '@/domains/admin/lib/notifications';
import { type DetailItem, DetailList } from '@/domains/admin/components/features/Detail/DetailList';
import { ListNav } from '@/domains/admin/components/features/Detail/ListNav';
import { RecordMeta } from '@/domains/admin/components/features/Detail/RecordMeta';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { DetailScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { StatusBadge } from '@/domains/admin/components/features/StatusBadge';
import { UserDetailActions } from '@/domains/admin/components/widgets/UserDetailActions';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent } from '@/shared/components/ui/card';
import { PencilIcon } from 'lucide-react';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { actorLabel } from '@/domains/admin/lib/actorLabel';

// 머리(제목 · 상태 · 단추)부터 항목마다 달라 화면 전체를 서버에서 오는 대로 그린다 — 오기 전에는 상세 뼈대(Deferred — ADR 0027)
export const instant = true;

type Params = Promise<{ id: string }>;

const PATH = '/admin/users';

// 사용자 상세(보기) — 설계 6.10 «화면 흐름 표준 › 상세». 머리(이름 · 상태 · 이메일) · 짧은 값 목록(그룹 · 담당 부서 …) ·
// 맨 아래 수정 시각. 머리에 있는 값은 본문에서 되풀이하지 않는다. 고치려면 [수정].
export default function AdminUserDetailPage({ params }: { params: Params }) {
  return <Deferred content={userDetail(params)} fallback={<DetailScreenSkeleton />} />;
}

/** 화면 전체(머리 · 상세) — 권한을 확인하고(없으면 «없음») 읽어 그린다 */
const userDetail = async (params: Params) => {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createSupabaseServerClient();

  // 권한 확인과 함께 읽는다 — users/page.tsx 와 같다
  const [ctx, { data: profile }, { data: canManage }, { data: deletable }, names] =
    await Promise.all([
      requirePermission('users', 'READ'),
      supabase
        .from('profiles')
        .select(
          'id, name, email, department, is_active, must_change_password, notify_email, notify_kinds, created_at, created_by, updated_at, updated_by, user_groups(groups(id, name, is_system, is_active))'
        )
        .eq('id', id)
        .maybeSingle(),
      supabase.rpc('can_manage_user', { p_target: id }),
      // 한 번도 쓰지 않은 계정이면 «더 보기» 에 [삭제](삭제 권한 + 관리할 수 있는 계정 — DB 가 판정)
      supabase.rpc('deletable', { p_table: 'profiles', p_ids: [id] }),
      // 등록 · 수정한 사람 이름 — 본문과 동시에(본문을 읽은 뒤 따로 부르면 왕복이 한 번 더)
      rowActorNameMap(supabase, 'profiles', id),
    ]);
  if (!profile) return <MissingItem back={{ href: PATH, label: '목록으로' }} />;
  // 다른 사람은 관리할 수 있을 때만 고친다(설계 6.4 — 남의 그룹 사람 · 내 부서 범위 밖은 DB 가 막는다). 자기 자신은 이름을 고친다
  const canEdit = canEditUser({
    canUpdate: can(ctx.permissions, 'users', 'UPDATE'),
    isSelf: profile.id === ctx.user.id,
    canManage: canManage === true,
  });
  const groups = (profile.user_groups ?? []).flatMap(ug => (ug.groups ? [ug.groups] : []));

  const canSeeGroups = can(ctx.permissions, 'groups', 'READ');
  const facts: DetailItem[] = [
    {
      label: '그룹',
      value:
        groups.length === 0 ? (
          <span className="text-muted-foreground">없음 — 아무 메뉴도 쓸 수 없습니다</span>
        ) : (
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {groups.map(g => (
              <li key={g.id} className="flex items-center gap-1">
                <Badge
                  variant="outline"
                  render={canSeeGroups ? <Link href={`/admin/groups/${g.id}`} /> : undefined}
                >
                  {g.name}
                </Badge>
                {g.is_system && <Badge variant="accent">모든 권한</Badge>}
                <StatusBadge active={g.is_active} onlyOff />
              </li>
            ))}
          </ul>
        ),
    },
    {
      label: '담당 부서',
      value: profile.department
        ? (DEPARTMENTS.find(d => d.value === profile.department)?.label ?? profile.department)
        : '모든 부서',
    },
    // 켠 알림 — 받을 주소는 따로 적었을 때만
    {
      label: '알림 메일',
      value:
        profile.notify_kinds.length > 0 && profile.notify_email
          ? `${notificationSummary(profile.notify_kinds)} → ${profile.notify_email}`
          : notificationSummary(profile.notify_kinds),
    },
    // 비밀번호는 바꿔야 할 때만(«정상» 은 적지 않는다)
    ...(profile.must_change_password
      ? [{ label: '비밀번호', value: '다음 로그인 때 변경해야 함' }]
      : []),
  ];

  return (
    <>
      <PageHeader
        title={profile.name}
        badge={<StatusBadge active={profile.is_active} />}
        description={profile.email}
        actions={
          <>
            <ListNav listPath={PATH} id={profile.id} />
            {canEdit && (
              <Button
                variant="accent"
                nativeButton={false}
                render={<Link href={`${PATH}/${profile.id}/edit`} />}
              >
                <PencilIcon data-icon="inline-start" />
                수정
              </Button>
            )}
            {/* 비밀번호 초기화 · 끄기/켜기 · 변경 이력은 «더 보기» 메뉴 하나로 */}
            <UserDetailActions
              userId={profile.id}
              email={profile.email}
              name={profile.name}
              isActive={profile.is_active}
              canManage={canManage === true}
              canHistory={can(ctx.permissions, 'users', 'HISTORY')}
              canDelete={(deletable ?? []).includes(profile.id)}
            />
          </>
        }
      />

      <Card className="max-w-3xl">
        <CardContent>
          <DetailList items={facts} />
        </CardContent>
      </Card>

      <RecordMeta
        createdAt={profile.created_at}
        createdBy={actorLabel(names, profile.created_by)}
        updatedAt={profile.updated_at}
        updatedBy={actorLabel(names, profile.updated_by)}
      />
    </>
  );
};
