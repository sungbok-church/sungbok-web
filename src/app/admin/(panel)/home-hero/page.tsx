import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { readListDefaults } from '@/domains/admin/api/server/listDefaults.server';
import {
  AdminTable,
  type TableRowData,
} from '@/domains/admin/components/features/AdminList/AdminTable';
import { ListToolbar } from '@/domains/admin/components/features/AdminList/ListToolbar';
import { IfCan, ScreenHeader } from '@/domains/admin/components/features/AdminSession';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { ListThumb } from '@/domains/admin/components/features/ListThumb';
import { ListTitle } from '@/domains/admin/components/features/ListTitle';
import { ListBodySkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { HomeHeroActions } from '@/domains/admin/components/widgets/HomeHeroActions';
import { can } from '@/domains/admin/lib/adminNav';
import { formatAdminTime } from '@/domains/admin/lib/adminTime';
import { type ListSpec, orIlike, parseListQuery, rangeOf } from '@/domains/admin/lib/listQuery';
import { pickHomeHero } from '@/domains/home/api/homeHero';
import { seoulToday } from '@/shared/lib/seoulDate';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent } from '@/shared/components/ui/card';
import { PlusIcon } from 'lucide-react';

// 머리(제목 · 새로 만들기)는 미리 만든 틀로 누르는 즉시, 검색 막대 · 줄은 서버에서 오는 대로(Deferred — ADR 0027)
export const instant = true;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const PATH = '/admin/home-hero';

/** «상태» 고르기 — 기본(늘) · 기간(정한 때만) · 준비 중(보이지 않음) */
const STATE_OPTIONS = [
  { value: 'DEFAULT', label: '기본' },
  { value: 'PERIOD', label: '기간' },
  { value: 'READY', label: '준비 중' },
];

// 홈 히어로(2026-12-01 사용자 — 시안 B: 여러 모습을 만들어 두고 하나만 홈에). 다른 목록과 같은 공용 부품(사용자 — 검색 ·
// 몇 개씩 · 쪽 넘김): 검색어는 이름, 조건은 상태(기본 · 기간 · 준비 중), 정렬은 마지막 수정 · 이름. 줄을 누르면 그 모습 보기,
// 줄 끝 «작업»: 기본으로 · 복제 · 지우기. «지금 홈에 보임» 은 공개 홈과 같은 규칙(pickHomeHero)으로 모든 줄에서 고른다.
export default function AdminHomeHeroListPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <ScreenHeader
        menuKey="home-hero"
        fallback="첫 화면"
        actions={
          <IfCan menuKey="home-hero" action="CREATE">
            <Button nativeButton={false} render={<Link href={`${PATH}/new`} />}>
              <PlusIcon data-icon="inline-start" />새 모습 만들기
            </Button>
          </IfCan>
        }
      />
      <Deferred content={heroList(searchParams)} fallback={<ListBodySkeleton />} />
    </>
  );
}

const heroList = async (searchParams: SearchParams) => {
  // 로그인 쿠키를 먼저 읽고 나서 지금 시각을 읽는다(Cache Components)
  const supabase = await createSupabaseServerClient();
  const sp = await searchParams;
  const spec: ListSpec = {
    sorts: ['updated_at', 'name'],
    defaultSort: 'updated_at',
    defaultDir: 'desc',
    filters: { state: STATE_OPTIONS.map(o => o.value) },
  };
  const query = parseListQuery(sp, spec, await readListDefaults());
  let req = supabase
    .from('home_hero')
    .select(
      'id, name, is_default, show_from, show_until, kind, youtube_video_id, updated_at, photo:file_lists(files(path, kind, width, height, sort, variants))',
      { count: 'exact' }
    )
    .order(query.sort, { ascending: query.dir === 'asc' })
    .order('sort', { referencedTable: 'photo.files' })
    .limit(1, { referencedTable: 'photo.files' })
    .order('id', { ascending: false })
    .range(...rangeOf(query.page, query.size));
  if (query.q) req = req.or(orIlike(['name'], query.q));
  const { state } = query.filters;
  if (state === 'DEFAULT') req = req.eq('is_default', true);
  if (state === 'PERIOD') req = req.not('show_from', 'is', null);
  if (state === 'READY') req = req.eq('is_default', false).is('show_from', null);
  // «지금 홈에 보임» 은 걸러진 쪽이 아니라 모든 모습에서 고른다(공개 홈과 같게)
  const [ctx, { data, count }, { data: all }] = await Promise.all([
    requirePermission('home-hero', 'READ'),
    req,
    supabase.from('home_hero').select('id, is_default, show_from, show_until'),
  ]);
  const today = seoulToday(new Date());
  const live = pickHomeHero(all ?? [], today)?.id;
  const allowed = {
    canCreate: can(ctx.permissions, 'home-hero', 'CREATE'),
    canUpdate: can(ctx.permissions, 'home-hero', 'UPDATE'),
    canDelete: can(ctx.permissions, 'home-hero', 'DELETE'),
  };

  const rows: TableRowData[] = (data ?? []).map(h => {
    const href = `${PATH}/${h.id}`;
    const file = h.photo?.files[0] ?? null;
    const thumb =
      h.kind === 'YOUTUBE' && h.youtube_video_id ? (
        <ListThumb kind="youtube" videoId={h.youtube_video_id} />
      ) : (
        <ListThumb kind="image" file={file} />
      );
    const when = h.is_default
      ? '기본 — 기간 모습이 없을 때 보임'
      : h.show_from && h.show_until
        ? // 끝난 기간은 다시 보이지 않는다 — «지남» 으로 앞으로 올 기간과 가른다
          `${h.show_from} ~ ${h.show_until}${h.show_until < today ? ' · 지남' : ''}`
        : '준비 중 — 보이지 않음';
    const titleOf = (link?: string) => (
      <ListTitle
        href={link}
        title={h.name}
        status={h.id === live ? <Badge variant="success">지금 홈에 보임</Badge> : undefined}
      />
    );
    return {
      id: h.id,
      href,
      cells: {
        thumb,
        title: titleOf(href),
        when: <span className="text-muted-foreground">{when}</span>,
        updated: (
          <span className="text-muted-foreground tabular-nums">
            {formatAdminTime(h.updated_at)}
          </span>
        ),
        actions: (
          <HomeHeroActions
            id={h.id}
            name={h.name}
            isDefault={h.is_default}
            updatedAt={h.updated_at}
            {...allowed}
          />
        ),
      },
      card: (
        <Card size="sm">
          <CardContent className="flex items-center gap-3">
            {thumb}
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              {titleOf()}
              <span className="text-muted-foreground text-xs">{when}</span>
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
        searchPlaceholder="이름"
        filters={[{ name: 'state', label: '상태', options: STATE_OPTIONS }]}
      />
      <AdminTable
        query={query}
        spec={spec}
        total={count ?? 0}
        rows={rows}
        columns={[
          { key: 'thumb', header: '썸네일', srOnly: true, className: 'w-24' },
          { key: 'title', header: '이름', sortField: 'name' },
          { key: 'when', header: '보이는 때' },
          {
            key: 'updated',
            header: '마지막 수정',
            sortField: 'updated_at',
            className: 'hidden md:table-cell',
          },
          { key: 'actions', header: '작업', srOnly: true, className: 'w-12 text-right' },
        ]}
        empty={{
          title: '모습이 없습니다',
          create: allowed.canCreate ? { href: `${PATH}/new`, label: '새 모습 만들기' } : undefined,
        }}
      />
    </>
  );
};
