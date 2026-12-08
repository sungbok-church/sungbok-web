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
import { coverFile, LIST_COVER, LIST_COVER_TABLE } from '@/domains/admin/lib/listThumb';
import { ItemEditDialog } from '@/domains/admin/components/widgets/ItemEditDialog';
import { readItems } from '@/domains/admin/components/widgets/ItemGroups';
import { ContentRowActions } from '@/domains/admin/components/widgets/ContentRowActions';
import { can } from '@/domains/admin/lib/adminNav';
import { formatAdminTime } from '@/domains/admin/lib/adminTime';
import { type ListSpec, orIlike, parseListQuery, rangeOf } from '@/domains/admin/lib/listQuery';
import { categoryOptions } from '@/shared/api/codeBook';
import { getCategoryBook } from '@/shared/api/codeBook.server';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent } from '@/shared/components/ui/card';
import { PlusIcon } from 'lucide-react';
import { dotDate } from '@/shared/lib/seoulDate';

// 머리(제목 · «앨범 올리기»)는 미리 만든 틀로 누르는 즉시, 검색 막대 · 줄은 서버에서 오는 대로(Deferred — ADR 0027)
export const instant = true;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const PATH = '/admin/album';
/** «분류 편집» 창이 고칠 묶음 */
const EDIT_GROUPS = [{ key: 'ALBUM_CATEGORY', name: '분류' }];

// 교회앨범 목록(설계 6.10) — 최신 등록부터(공개 화면과 같은 순서). 조건: 분류 · 상태 · 삭제된 항목, 검색어는 제목.
export default function AdminAlbumPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <ScreenHeader
        menuKey="album"
        fallback="교회앨범"
        actions={
          <IfCan menuKey="album" action="CREATE">
            <Button nativeButton={false} render={<Link href={`${PATH}/new`} />}>
              <PlusIcon data-icon="inline-start" />
              앨범 올리기
            </Button>
          </IfCan>
        }
      />
      <Deferred content={albumList(searchParams)} fallback={<ListBodySkeleton />} />
    </>
  );
}

/** 검색 막대 · 줄 — 권한을 확인하고(없으면 «없음») 조건대로 읽어 그린다 */
const albumList = async (searchParams: SearchParams) => {
  const supabase = await createSupabaseServerClient();
  const [sp, book] = await Promise.all([searchParams, getCategoryBook()]);
  const categories = categoryOptions(book, 'ALBUM_CATEGORY');
  const spec: ListSpec = {
    sorts: ['created_at'],
    defaultSort: 'created_at',
    defaultDir: 'desc',
    filters: {
      category: categories.map(c => c.value),
      status: CONTENT_STATUS_OPTIONS.map(o => o.value),
    },
  };
  const query = parseListQuery(sp, spec, await readListDefaults());
  let req = supabase
    .from('albums')
    .select(`id, title, status, deleted_at, created_at, categories(label), ${LIST_COVER}`, {
      count: 'exact',
    })
    .order(query.sort, { ascending: query.dir === 'asc' })
    // 표지는 묶음의 첫 장 하나만 읽는다(장수는 pages 가 센다)
    .order('sort', { referencedTable: LIST_COVER_TABLE })
    .limit(1, { referencedTable: LIST_COVER_TABLE })
    .order('id', { ascending: false })
    .range(...rangeOf(query.page, query.size));
  req = query.trash ? req.not('deleted_at', 'is', null) : req.is('deleted_at', null);
  const { category, status } = query.filters;
  if (query.q) req = req.or(orIlike(['title'], query.q));
  if (category) req = req.eq('category_id', category);
  if (status === 'DRAFT' || status === 'PUBLISHED') req = req.eq('status', status);
  // «분류 편집» 창의 줄도 목록과 함께 읽는다(창 부품이 따로 읽으면 목록이 그것을 기다린다 — ItemEditDialog)
  const [ctx, { data, count }, editItems] = await Promise.all([
    requirePermission('album', 'READ'),
    req,
    readItems(
      supabase,
      'categories',
      EDIT_GROUPS.map(g => g.key)
    ),
  ]);
  const canCreate = can(ctx.permissions, 'album', 'CREATE');
  // 줄 끝 «⋯» 작업 메뉴(ContentRowActions — 수정 · 휴지통으로 · 복구)
  const canUpdate = can(ctx.permissions, 'album', 'UPDATE');
  const canTrash = can(ctx.permissions, 'album', 'DELETE');

  const rows: TableRowData[] = (data ?? []).map(a => {
    const href = `${PATH}/${a.id}`;
    const label = a.categories?.label ?? '';
    const { cover, count: images } = coverFile(a.cover, a.pages);
    // 상태는 공개가 아닐 때만(임시저장 · 휴지통)
    const status = <ContentStatusMark status={a.status} deletedAt={a.deleted_at} compact />;
    const titleOf = (link?: string) => (
      <ListTitle
        href={link}
        title={a.title}
        eyebrow={label}
        meta={[dotDate(formatAdminTime(a.created_at).slice(0, 10))]}
        status={status}
      />
    );
    return {
      id: a.id,
      href,
      cells: {
        actions: (
          <ContentRowActions
            kind={'album'}
            id={a.id}
            subject={a.title}
            editHref={`${PATH}/${a.id}/edit`}
            trashed={a.deleted_at !== null}
            canUpdate={canUpdate}
            canTrash={canTrash}
          />
        ),
        thumb: <ListThumb kind="image" file={cover} />,
        title: titleOf(href),
        images: <span className="tabular-nums">{images}장</span>,
      },
      card: (
        <Card size="sm">
          <CardContent className="flex items-center gap-3">
            <ListThumb kind="image" file={cover} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              {titleOf()}
              <span className="text-muted-foreground text-xs tabular-nums">{images}장</span>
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
        trashable={can(ctx.permissions, 'album', 'DELETE')}
        searchPlaceholder="제목"
        filters={[
          { name: 'category', label: '분류', options: categories },
          { name: 'status', label: '상태', options: CONTENT_STATUS_OPTIONS },
        ]}
        actions={
          <ItemEditDialog
            kind="categories"
            groups={EDIT_GROUPS}
            items={editItems}
            permissions={ctx.permissions}
            title="분류 편집"
            noun="분류"
          />
        }
      />
      <AdminTable
        query={query}
        spec={spec}
        total={count ?? 0}
        rows={rows}
        columns={[
          { key: 'thumb', header: '썸네일', srOnly: true, className: 'w-24' },
          { key: 'title', header: '올린 날 · 제목', sortField: 'created_at' },
          { key: 'images', header: '장수', className: 'w-20' },
          { key: 'actions', header: '작업', srOnly: true, className: 'w-12 text-right' },
        ]}
        empty={{
          title: query.trash ? '휴지통이 비었습니다' : '앨범이 없습니다',
          create:
            canCreate && !query.trash
              ? { href: `${PATH}/new`, label: '첫 앨범 올리기' }
              : undefined,
        }}
      />
    </>
  );
};
