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
import { ItemEditDialog } from '@/domains/admin/components/widgets/ItemEditDialog';
import { readItems } from '@/domains/admin/components/widgets/ItemGroups';
import { ContentRowActions } from '@/domains/admin/components/widgets/ContentRowActions';
import { can } from '@/domains/admin/lib/adminNav';
import { type ListSpec, orIlike, parseListQuery, rangeOf } from '@/domains/admin/lib/listQuery';
import { RESOURCE_SECTION_KEYS, SECTION_CONFIG } from '@/domains/admin/lib/resourceSection';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent } from '@/shared/components/ui/card';
import { PlusIcon } from 'lucide-react';
import { whenLabel } from '@/domains/resources/api/resourceList';

// 머리(제목 · «시트지 올리기»)는 미리 만든 틀로 누르는 즉시, 검색 막대 · 줄은 서버에서 오는 대로(Deferred — ADR 0027)
export const instant = true;

/** «묶음 편집» 창이 고칠 묶음 */
const EDIT_GROUPS = [
  { key: 'RESOURCE_SUNDAY', name: '주일 강해' },
  { key: 'RESOURCE_SERIES', name: '시리즈' },
  { key: 'RESOURCE_SEASONAL', name: '가정 · 명절 · 절기' },
];

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const PATH = '/admin/resources';
const SECTION_OPTIONS = RESOURCE_SECTION_KEYS.map(k => ({
  value: k,
  label: SECTION_CONFIG[k].label,
}));

// 설교 시트지 목록(설계 6.10) — 최신 날짜부터(날짜 없는 자료는 뒤). 조건: 분류 · 상태 · 삭제된 항목, 검색어는 제목 · 본문.
export default function AdminResourcesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <ScreenHeader
        menuKey="resources"
        fallback="설교 시트지"
        actions={
          <IfCan menuKey="resources" action="CREATE">
            <Button nativeButton={false} render={<Link href={`${PATH}/new`} />}>
              <PlusIcon data-icon="inline-start" />
              시트지 올리기
            </Button>
          </IfCan>
        }
      />
      <Deferred content={resourceList(searchParams)} fallback={<ListBodySkeleton />} />
    </>
  );
}

/** 검색 막대 · 줄 — 권한을 확인하고(없으면 «없음») 조건대로 읽어 그린다 */
const resourceList = async (searchParams: SearchParams) => {
  const supabase = await createSupabaseServerClient();
  const sp = await searchParams;
  const spec: ListSpec = {
    sorts: ['date'],
    defaultSort: 'date',
    defaultDir: 'desc',
    filters: {
      section: RESOURCE_SECTION_KEYS,
      status: CONTENT_STATUS_OPTIONS.map(o => o.value),
    },
  };
  const query = parseListQuery(sp, spec, await readListDefaults());
  let req = supabase
    .from('resources')
    .select(
      'id, title, passage, section, episode, date, year, status, deleted_at, categories(label)',
      { count: 'exact' }
    )
    .order(query.sort, { ascending: query.dir === 'asc', nullsFirst: false })
    .order('created_at', { ascending: false })
    // 마지막 동점 깨기 — 같은 값이 쪽 경계에 걸려도 쪽마다 같은 순서(겹치거나 빠지지 않게)
    .order('id', { ascending: false })
    .range(...rangeOf(query.page, query.size));
  req = query.trash ? req.not('deleted_at', 'is', null) : req.is('deleted_at', null);
  const { section, status } = query.filters;
  if (query.q) req = req.or(orIlike(['title', 'passage'], query.q));
  if (section === 'SUNDAY' || section === 'SERIES' || section === 'SEASONAL')
    req = req.eq('section', section);
  if (status === 'DRAFT' || status === 'PUBLISHED') req = req.eq('status', status);
  // «묶음 편집» 창의 줄도 목록과 함께 읽는다(창 부품이 따로 읽으면 목록이 그것을 기다린다 — ItemEditDialog)
  const [ctx, { data, count }, editItems] = await Promise.all([
    requirePermission('resources', 'READ'),
    req,
    readItems(
      supabase,
      'categories',
      EDIT_GROUPS.map(g => g.key)
    ),
  ]);
  const canCreate = can(ctx.permissions, 'resources', 'CREATE');
  // 줄 끝 «⋯» 작업 메뉴(ContentRowActions — 수정 · 휴지통으로 · 복구)
  const canUpdate = can(ctx.permissions, 'resources', 'UPDATE');
  const canTrash = can(ctx.permissions, 'resources', 'DELETE');

  const rows: TableRowData[] = (data ?? []).map(r => {
    const href = `${PATH}/${r.id}`;
    const series = r.categories?.label ?? '';
    const group = `${series}${r.episode ? ` ${r.episode}회` : ''}`;
    const when = whenLabel(r.date, r.year) || null;
    // 상태는 공개가 아닐 때만(임시저장 · 휴지통)
    const status = <ContentStatusMark status={r.status} deletedAt={r.deleted_at} compact />;
    // 공개 시트지 목록처럼 — 묶음 · 회차, 날짜 · 분류, 제목, 본문
    const titleOf = (link?: string) => (
      <ListTitle
        href={link}
        title={r.title}
        eyebrow={group}
        meta={[when, SECTION_CONFIG[r.section].label]}
        status={status}
        sub={r.passage}
      />
    );
    return {
      id: r.id,
      href,
      cells: {
        actions: (
          <ContentRowActions
            kind={'resources'}
            id={r.id}
            subject={r.title}
            editHref={`${PATH}/${r.id}/edit`}
            trashed={r.deleted_at !== null}
            canUpdate={canUpdate}
            canTrash={canTrash}
          />
        ),
        thumb: <ListThumb kind="file" />,
        title: titleOf(href),
      },
      card: (
        <Card size="sm">
          <CardContent className="flex items-center gap-3">
            <ListThumb kind="file" />
            {titleOf()}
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
        trashable={can(ctx.permissions, 'resources', 'DELETE')}
        searchPlaceholder="제목 · 본문"
        filters={[
          { name: 'section', label: '분류', options: SECTION_OPTIONS },
          { name: 'status', label: '상태', options: CONTENT_STATUS_OPTIONS },
        ]}
        actions={
          // 묶음 편집 — 분류(주일 강해 · 시리즈 · 가정·명절·절기)마다 탭
          <ItemEditDialog
            kind="categories"
            groups={EDIT_GROUPS}
            items={editItems}
            permissions={ctx.permissions}
            title="묶음 편집"
            noun="묶음"
          />
        }
      />
      <AdminTable
        query={query}
        spec={spec}
        total={count ?? 0}
        rows={rows}
        columns={[
          { key: 'thumb', header: '썸네일', srOnly: true, className: 'w-14' },
          { key: 'title', header: '날짜 · 제목', sortField: 'date' },
          { key: 'actions', header: '작업', srOnly: true, className: 'w-12 text-right' },
        ]}
        empty={{
          title: query.trash ? '휴지통이 비었습니다' : '시트지가 없습니다',
          create:
            canCreate && !query.trash
              ? { href: `${PATH}/new`, label: '첫 시트지 올리기' }
              : undefined,
        }}
      />
    </>
  );
};
