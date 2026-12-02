import { loadAdminNav, requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { loadWorshipGroups, type WorshipEditRow } from '@/domains/admin/api/server/worship.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { HistorySheet } from '@/domains/admin/components/features/HistorySheet';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { DetailScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { can, screenLabel } from '@/domains/admin/lib/adminNav';
import { formatAdminTime } from '@/domains/admin/lib/adminTime';
import { formatKoTime, WORSHIP_DAY_LABEL } from '@/domains/home/api/worshipSchedule';
import { DEPARTMENT_INFO } from '@/domains/next-generation/config/departmentInfo';
import { DEPARTMENT_SLUGS, fromDbSlug } from '@/domains/next-generation/config/departmentSlug';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card';
import { Empty, EmptyHeader, EmptyTitle } from '@/shared/components/ui/empty';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';
import { ExternalLinkIcon, PencilIcon } from 'lucide-react';

// 줄을 서버에서 읽어야 해 화면 전체가 오는 대로(Deferred — ADR 0027)
export const instant = true;

// 예배 시간표 보기(2026-12-01 사용자 — 바로 고치지 않고 지금 공개된 시간표를 먼저, [수정] 으로 고친다). 장년 · 부서 무리마다
// 표 하나. 부서 범위가 정해진 사람은 자기 부서 무리만.
export default function AdminWorshipPage() {
  return <Deferred content={worshipView()} fallback={<DetailScreenSkeleton />} />;
}

const worshipView = async () => {
  const supabase = await createSupabaseServerClient();
  const [ctx, nav, limit, groups] = await Promise.all([
    requirePermission('worship', 'READ'),
    loadAdminNav(),
    supabase.rpc('my_department_limit'),
    loadWorshipGroups(supabase),
  ]);
  const mine = limit.data ? fromDbSlug(limit.data) : null;
  const list = [
    ...(mine ? [] : [{ key: 'adult', title: '장년 예배', rows: groups.adult }]),
    ...DEPARTMENT_SLUGS.filter(s => !mine || s === mine).map(s => ({
      key: s,
      title: `${DEPARTMENT_INFO[s].name} 예배`,
      rows: groups.departments[s],
    })),
  ];

  return (
    <>
      <PageHeader
        title={screenLabel(nav, 'worship', '예배 시간표')}
        actions={
          <>
            <Button
              variant="outline"
              nativeButton={false}
              render={<a href="/location#worship-times" target="_blank" rel="noreferrer" />}
            >
              <ExternalLinkIcon data-icon="inline-start" />
              사이트에서 보기
            </Button>
            {/* 예배 줄 전체의 이력 — 부서 수정 화면의 «예배» 구역에서 고친 것도 여기 남는다 */}
            {can(ctx.permissions, 'worship', 'HISTORY') && (
              <HistorySheet
                table="worship_services"
                subject={screenLabel(nav, 'worship', '예배 시간표')}
              />
            )}
            {can(ctx.permissions, 'worship', 'UPDATE') && (
              <Button
                variant="accent"
                nativeButton={false}
                render={<Link href="/admin/worship/edit" />}
              >
                <PencilIcon data-icon="inline-start" />
                수정
              </Button>
            )}
          </>
        }
      />
      <div className="flex flex-col gap-4">
        {list.map(g => (
          <WorshipGroupView key={g.key} title={g.title} rows={g.rows} />
        ))}
      </div>
    </>
  );
};

/** 무리 하나 — 요일 · 시각 · 예배 · 장소 · 안내 */
const WorshipGroupView = ({ title, rows }: { title: string; rows: WorshipEditRow[] }) => {
  const last = rows.reduce<string | null>(
    (a, r) => (!a || r.updatedAt > a ? r.updatedAt : a),
    null
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>
          {rows.length}개{last ? ` · 마지막 수정 ${formatAdminTime(last)}` : ''}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>예배가 없습니다</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>요일</TableHead>
                <TableHead>시각</TableHead>
                <TableHead>예배</TableHead>
                <TableHead>장소</TableHead>
                <TableHead>안내</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(r => (
                <TableRow key={r.id}>
                  <TableCell>{WORSHIP_DAY_LABEL[r.day]}</TableCell>
                  <TableCell className="tabular-nums">{formatKoTime(r.startsAt)}</TableCell>
                  <TableCell className="font-medium">{r.name}</TableCell>
                  <TableCell>{r.place}</TableCell>
                  <TableCell className="text-muted-foreground">{r.note || '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};
