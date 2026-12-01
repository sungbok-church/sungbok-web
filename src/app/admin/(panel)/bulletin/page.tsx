import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { readListDefaults } from '@/domains/admin/api/server/listDefaults.server';
import {
  AdminTable,
  type TableRowData,
} from '@/domains/admin/components/features/AdminList/AdminTable';
import { ListToolbar } from '@/domains/admin/components/features/AdminList/ListToolbar';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { IfCan, ScreenHeader } from '@/domains/admin/components/features/AdminSession';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { ListBodySkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { ListThumb } from '@/domains/admin/components/features/ListThumb';
import { ListTitle } from '@/domains/admin/components/features/ListTitle';
import {
  CONTENT_STATUS_OPTIONS,
  ContentStatusMark,
} from '@/domains/admin/components/features/StatusBadge';
import {
  coverFile,
  LIST_COVER,
  LIST_COVER_TABLE,
  type ListFile,
} from '@/domains/admin/lib/listThumb';
import { ContentRowActions } from '@/domains/admin/components/widgets/ContentRowActions';
import { can } from '@/domains/admin/lib/adminNav';
import { seoulToday } from '@/domains/admin/lib/content';
import { type ListSpec, parseListQuery, rangeOf } from '@/domains/admin/lib/listQuery';
import { issueLongDate } from '@/domains/news/api/bulletinList';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent } from '@/shared/components/ui/card';
import { PlusIcon } from 'lucide-react';

// 머리(제목 · «주보 올리기»)는 미리 만든 틀로 누르는 즉시, 검색 막대 · 줄은 서버에서 오는 대로(Deferred — ADR 0027)
export const instant = true;

const PATH = '/admin/bulletin';
/** 주보가 시작된 해(기존 사이트에서 옮긴 첫 호 2025-03-02) */
const FIRST_YEAR = 2025;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// 주보 목록(설계 6.10 «화면 흐름 표준 › 목록») — 최신 주일부터. 검색어 칸은 없다(글자가 없는 그림 글). 조건: 연도 · 상태 · 삭제된 항목.
export default function AdminBulletinPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <ScreenHeader
        menuKey="bulletin"
        fallback="주보"
        actions={
          <IfCan menuKey="bulletin" action="CREATE">
            <Button nativeButton={false} render={<Link href={`${PATH}/new`} />}>
              <PlusIcon data-icon="inline-start" />
              주보 올리기
            </Button>
          </IfCan>
        }
      />
      <Deferred content={bulletinList(searchParams)} fallback={<ListBodySkeleton />} />
    </>
  );
}

/** 검색 막대 · 줄 — 권한을 확인하고(없으면 «없음») 조건대로 읽어 그린다 */
const bulletinList = async (searchParams: SearchParams) => {
  // 로그인 쿠키를 먼저 읽고 나서 지금 시각을 읽는다(Cache Components — 요청 값을 읽기 전에 시각을 읽으면 미리 그리기 오류)
  const supabase = await createSupabaseServerClient();
  const sp = await searchParams;
  // 요청마다 지금 시각 기준 — 한 번 읽어 아래에서 같이 쓴다
  const now = new Date().toISOString();
  const thisYear = Number(seoulToday(Date.parse(now)).slice(0, 4));
  const years = Array.from({ length: thisYear + 1 - FIRST_YEAR + 1 }, (_, i) =>
    String(thisYear + 1 - i)
  );
  const spec: ListSpec = {
    sorts: ['date'],
    defaultSort: 'date',
    defaultDir: 'desc',
    filters: { year: years, status: CONTENT_STATUS_OPTIONS.map(o => o.value) },
    searchInUrl: false,
  };
  const query = parseListQuery(sp, spec, await readListDefaults());
  let req = supabase
    .from('bulletins')
    .select(`id, date, status, deleted_at, ${LIST_COVER}`, {
      count: 'exact',
    })
    .order(query.sort, { ascending: query.dir === 'asc' })
    // 표지는 묶음의 첫 장 하나만 읽는다(장수는 pages 가 센다)
    .order('sort', { referencedTable: LIST_COVER_TABLE })
    .limit(1, { referencedTable: LIST_COVER_TABLE })
    .range(...rangeOf(query.page, query.size));
  req = query.trash ? req.not('deleted_at', 'is', null) : req.is('deleted_at', null);
  const { year, status } = query.filters;
  if (year) req = req.gte('date', `${year}-01-01`).lt('date', `${Number(year) + 1}-01-01`);
  if (status === 'DRAFT' || status === 'PUBLISHED') req = req.eq('status', status);
  // 권한 확인과 함께 읽는다 — 권한이 없으면 404 로 끊고 읽은 값은 버린다(막는 것은 RLS)
  const [ctx, { data, count }] = await Promise.all([requirePermission('bulletin', 'READ'), req]);
  const canCreate = can(ctx.permissions, 'bulletin', 'CREATE');
  // 줄 끝 «⋯» 작업 메뉴(ContentRowActions — 수정 · 휴지통으로 · 복구)
  const canUpdate = can(ctx.permissions, 'bulletin', 'UPDATE');
  const canTrash = can(ctx.permissions, 'bulletin', 'DELETE');

  const rows: TableRowData[] = (data ?? []).map(b => {
    const href = `${PATH}/${b.id}`;
    const { cover, count: pages } = coverFile(
      b.cover as { files: ListFile[] } | null,
      b.pages as { files: { count: number }[] } | null
    );
    // 상태는 공개가 아닐 때만(임시저장 · 휴지통)
    const status = <ContentStatusMark status={b.status} deletedAt={b.deleted_at} compact />;
    const titleOf = (link?: string) => (
      <ListTitle href={link} title={issueLongDate(b.date)} status={status} />
    );
    return {
      id: b.id,
      href,
      cells: {
        actions: (
          <ContentRowActions
            kind={'bulletin'}
            id={b.id}
            subject={`${issueLongDate(b.date)} 주보`}
            editHref={`${PATH}/${b.id}/edit`}
            trashed={b.deleted_at !== null}
            canUpdate={canUpdate}
            canTrash={canTrash}
          />
        ),
        thumb: <ListThumb kind="image" file={cover} />,
        date: titleOf(href),
        pages: <span className="tabular-nums">{pages}장</span>,
      },
      card: (
        <Card size="sm">
          <CardContent className="flex items-center gap-3">
            <ListThumb kind="image" file={cover} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              {titleOf()}
              <span className="text-muted-foreground text-xs tabular-nums">{pages}장</span>
            </div>
          </CardContent>
        </Card>
      ),
    };
  });

  return (
    <>
      <ListToolbar
        userId={ctx.user.id}
        query={query}
        spec={spec}
        trashable={can(ctx.permissions, 'bulletin', 'DELETE')}
        filters={[
          { name: 'year', label: '연도', options: years.map(y => ({ value: y, label: `${y}년` })) },
          { name: 'status', label: '상태', options: CONTENT_STATUS_OPTIONS },
        ]}
      />
      <AdminTable
        query={query}
        spec={spec}
        total={count ?? 0}
        rows={rows}
        columns={[
          { key: 'thumb', header: '썸네일', srOnly: true, className: 'w-24' },
          { key: 'date', header: '주일', sortField: 'date' },
          { key: 'pages', header: '장수', className: 'w-20' },
          { key: 'actions', header: '작업', srOnly: true, className: 'w-12 text-right' },
        ]}
        empty={{
          title: query.trash ? '휴지통이 비었습니다' : '주보가 없습니다',
          create:
            canCreate && !query.trash
              ? { href: `${PATH}/new`, label: '첫 주보 올리기' }
              : undefined,
        }}
      />
    </>
  );
};
