import { MissingItem } from '@/domains/admin/components/features/MissingItem';
import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { rowActorNameMap } from '@/domains/admin/api/server/auditRows.server';
import { readListDefaults } from '@/domains/admin/api/server/listDefaults.server';
import { loadNewsVideo } from '@/domains/admin/api/server/newsVideo.server';
import {
  AdminTable,
  type TableRowData,
} from '@/domains/admin/components/features/AdminList/AdminTable';
import { ListToolbar } from '@/domains/admin/components/features/AdminList/ListToolbar';
import { ListNav } from '@/domains/admin/components/features/Detail/ListNav';
import { DetailWithPreview } from '@/domains/admin/components/features/Detail/DetailWithPreview';
import { RecordMeta } from '@/domains/admin/components/features/Detail/RecordMeta';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { IfCan, ScreenHeader } from '@/domains/admin/components/features/AdminSession';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { PermissionGate } from '@/domains/admin/components/features/PermissionGate';
import {
  DetailScreenSkeleton,
  FormScreenSkeleton,
  ListBodySkeleton,
} from '@/domains/admin/components/features/ScreenSkeleton';
import {
  CONTENT_STATUS_OPTIONS,
  ContentStatusBadge,
  ContentStatusMark,
} from '@/domains/admin/components/features/StatusBadge';
import { ItemEditDialog } from '@/domains/admin/components/widgets/ItemEditDialog';
import { readItems } from '@/domains/admin/components/widgets/ItemGroups';
import { ListThumb } from '@/domains/admin/components/features/ListThumb';
import { ListTitle } from '@/domains/admin/components/features/ListTitle';
import { ContentRowActions } from '@/domains/admin/components/widgets/ContentRowActions';
import { ContentDetailActions } from '@/domains/admin/components/widgets/ContentDetailActions';
import { NewsVideoForm } from '@/domains/admin/components/widgets/NewsVideoForm';
import {
  type NewsVideoNewData,
  NewsVideoNewForm,
} from '@/domains/admin/components/widgets/NewsVideoForm/NewsVideoNewForm';
import { can } from '@/domains/admin/lib/adminNav';
import { dotDate, isCalendarDate, seoulToday } from '@/shared/lib/seoulDate';
import { type ListSpec, orIlike, parseListQuery, rangeOf } from '@/domains/admin/lib/listQuery';
import { defaultNewsDate, NEWS_FEEDS, type NewsFeedKey } from '@/domains/admin/lib/newsFeed';
import { getCategoryBook } from '@/shared/api/codeBook.server';
import { categoryOptions } from '@/shared/api/codeBook';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent } from '@/shared/components/ui/card';
import { ExternalLinkIcon, PencilIcon, PlusIcon } from 'lucide-react';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { z } from 'zod';
import { actorLabel } from '@/domains/admin/lib/actorLabel';

// 주일광고 · 성복의 뜰 화면(패키지 B2) — 두 메뉴가 같은 부품을 쓰고, 페이지(app/admin/(panel)/<메뉴>/…)는 메뉴만 넘긴다.
// 페이지마다 권한 확인과 데이터 읽기를 함께 시작한다(권한이 없으면 404 — 막는 것은 RLS).

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const FIRST_YEAR = 2024;

/**
 * 목록 — 최신 날짜부터. 조건: 분류 · 상태 · 연도 · 삭제된 항목, 검색어는 제목.
 * 머리(제목 · «새 ○○»)는 미리 만든 틀로 누르는 즉시, 검색 막대 · 줄은 서버에서 오는 대로(Deferred — ADR 0027).
 * 화면(page)은 동기 함수여야 틀에 들어간다 — 이 부품을 기다리지 않고 그대로 돌려준다.
 */
export const NewsVideoListScreen = ({
  feed,
  searchParams,
}: {
  feed: NewsFeedKey;
  searchParams: SearchParams;
}) => {
  const cfg = NEWS_FEEDS[feed];
  return (
    <>
      <ScreenHeader
        menuKey={cfg.menuKey}
        fallback={cfg.label}
        actions={
          <IfCan menuKey={cfg.menuKey} action="CREATE">
            <Button nativeButton={false} render={<Link href={`${cfg.adminPath}/new`} />}>
              <PlusIcon data-icon="inline-start" />
              영상 올리기
            </Button>
          </IfCan>
        }
      />
      <Deferred content={newsVideoList(feed, searchParams)} fallback={<ListBodySkeleton />} />
    </>
  );
};

/** 목록의 검색 막대 · 줄 — 권한을 확인하고(없으면 «없음») 조건대로 읽어 그린다 */
const newsVideoList = async (feed: NewsFeedKey, searchParams: SearchParams) => {
  const cfg = NEWS_FEEDS[feed];
  // 로그인 쿠키를 먼저 읽고 나서 지금 시각을 읽는다(Cache Components)
  const supabase = await createSupabaseServerClient();
  const [sp, book] = await Promise.all([searchParams, getCategoryBook()]);
  const now = new Date().toISOString();
  const thisYear = Number(seoulToday(Date.parse(now)).slice(0, 4));
  const years = Array.from({ length: thisYear + 1 - FIRST_YEAR + 1 }, (_, i) =>
    String(thisYear + 1 - i)
  );
  const categories = categoryOptions(book, cfg.categoryGroup);
  const spec: ListSpec = {
    sorts: ['date'],
    defaultSort: 'date',
    defaultDir: 'desc',
    filters: {
      category: categories.map(c => c.value),
      status: CONTENT_STATUS_OPTIONS.map(o => o.value),
      year: years,
    },
  };
  const query = parseListQuery(sp, spec, await readListDefaults());
  let req = supabase
    .from('news_videos')
    .select('id, title, date, status, video_id, deleted_at, categories(label)', {
      count: 'exact',
    })
    .eq('feed', cfg.feed)
    .order(query.sort, { ascending: query.dir === 'asc' })
    .order('created_at', { ascending: false })
    // 마지막 동점 깨기 — 같은 값이 쪽 경계에 걸려도 쪽마다 같은 순서(겹치거나 빠지지 않게)
    .order('id', { ascending: false })
    .range(...rangeOf(query.page, query.size));
  req = query.trash ? req.not('deleted_at', 'is', null) : req.is('deleted_at', null);
  const { category, status, year } = query.filters;
  if (query.q) req = req.or(orIlike(['title'], query.q));
  if (category) req = req.eq('category_id', category);
  if (status === 'DRAFT' || status === 'PUBLISHED') req = req.eq('status', status);
  if (year) req = req.gte('date', `${year}-01-01`).lt('date', `${Number(year) + 1}-01-01`);
  // «분류 편집» 창의 줄도 목록과 함께 읽는다(창 부품이 따로 읽으면 목록이 그것을 기다린다 — ItemEditDialog)
  const [ctx, { data, count }, editItems] = await Promise.all([
    requirePermission(cfg.menuKey, 'READ'),
    req,
    readItems(supabase, 'categories', [cfg.categoryGroup]),
  ]);
  const canCreate = can(ctx.permissions, cfg.menuKey, 'CREATE');
  // 줄 끝 «⋯» 작업 메뉴(ContentRowActions — 수정 · 휴지통으로 · 복구)
  const canUpdate = can(ctx.permissions, cfg.menuKey, 'UPDATE');
  const canTrash = can(ctx.permissions, cfg.menuKey, 'DELETE');

  const rows: TableRowData[] = (data ?? []).map(v => {
    const href = `${cfg.adminPath}/${v.id}`;
    const label = v.categories?.label ?? '';
    // 상태는 공개가 아닐 때만(임시저장 · 휴지통)
    const status = <ContentStatusMark status={v.status} deletedAt={v.deleted_at} compact />;
    const titleOf = (link?: string) => (
      <ListTitle
        href={link}
        title={v.title}
        eyebrow={label}
        meta={[dotDate(v.date)]}
        status={status}
      />
    );
    const thumb = <ListThumb kind="youtube" videoId={v.video_id} />;
    return {
      id: v.id,
      href,
      cells: {
        actions: (
          <ContentRowActions
            kind={feed}
            id={v.id}
            subject={v.title}
            editHref={`${cfg.adminPath}/${v.id}/edit`}
            trashed={v.deleted_at !== null}
            canUpdate={canUpdate}
            canTrash={canTrash}
          />
        ),
        thumb,
        title: titleOf(href),
      },
      card: (
        <Card size="sm">
          <CardContent className="flex items-center gap-3">
            {thumb}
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
        trashable={can(ctx.permissions, cfg.menuKey, 'DELETE')}
        searchPlaceholder="제목"
        filters={[
          { name: 'category', label: '분류', options: categories },
          { name: 'status', label: '상태', options: CONTENT_STATUS_OPTIONS },
          { name: 'year', label: '연도', options: years.map(y => ({ value: y, label: `${y}년` })) },
        ]}
        actions={
          // 분류 편집 — «분류 관리» 메뉴 대신 이 목록에서(2026-11-30 사용자)
          <ItemEditDialog
            kind="categories"
            groups={[{ key: cfg.categoryGroup, name: '분류' }]}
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
          { key: 'thumb', header: '썸네일', srOnly: true, className: 'w-32' },
          { key: 'title', header: '날짜 · 제목', sortField: 'date' },
          { key: 'actions', header: '작업', srOnly: true, className: 'w-12 text-right' },
        ]}
        empty={{
          title: query.trash ? '휴지통이 비었습니다' : `${cfg.label} 글이 없습니다`,
          create:
            canCreate && !query.trash
              ? { href: `${cfg.adminPath}/new`, label: `첫 ${cfg.label} 올리기` }
              : undefined,
        }}
      />
    </>
  );
};

/** 새 글에 서버가 채우는 것 — 사용자 · 분류 · 분류 더하기 권한 · 날짜(?date= · 없으면 주일광고 이번 주일 · 성복의 뜰 오늘) */
const loadNewsVideoNew = async (
  feed: NewsFeedKey,
  searchParams: SearchParams
): Promise<NewsVideoNewData> => {
  const cfg = NEWS_FEEDS[feed];
  const [ctx, sp, book] = await Promise.all([
    // 권한을 확인한 뒤에만 내보낸다(없으면 «없음»)
    requirePermission(cfg.menuKey, 'CREATE'),
    searchParams,
    getCategoryBook(),
  ]);
  const asked = typeof sp.date === 'string' && isCalendarDate(sp.date) ? sp.date : null;
  return {
    userId: ctx.user.id,
    categories: categoryOptions(book, cfg.categoryGroup),
    canAddCategory: can(ctx.permissions, 'categories', 'CREATE'),
    // 요청마다 지금 시각 기준(로그인 쿠키를 읽은 뒤)
    date: asked ?? defaultNewsDate(feed, seoulToday(new Date().getTime())),
  };
};

/**
 * 새 글 — 미리 만든 틀로 누르는 즉시 보이고 바로 쓴다(ADR 0027). 제목 · 폼은 틀에, 서버에서 받을 것은 약속으로 넘겨 오는 대로
 * 채우고(분류가 하나뿐이면 골라 둔다), 권한 확인은 Suspense 안의 PermissionGate 가 한다(없으면 «없음»).
 * 화면(page)은 동기 함수여야 틀에 들어간다 — 이 부품을 기다리지 않고 그대로 돌려준다.
 */
export const NewsVideoNewScreen = ({
  feed,
  searchParams,
}: {
  feed: NewsFeedKey;
  searchParams: SearchParams;
}) => (
  <>
    <PageHeader title={`새 ${NEWS_FEEDS[feed].label}`} />
    <Suspense fallback={null}>
      <PermissionGate menuKey={NEWS_FEEDS[feed].menuKey} action="CREATE" />
    </Suspense>
    <NewsVideoNewForm feed={feed} data={loadNewsVideoNew(feed, searchParams)} />
  </>
);

const idOrNotFound = async (params: Promise<{ id: string }>) => {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  return id;
};

/**
 * 상세 — 머리: [목록] · 이전/다음 · [복제해서 새로 쓰기] · (공개면) [사이트에서 보기] · [수정] · «더 보기».
 * 머리부터 글마다 달라 화면 전체를 서버에서 오는 대로 그린다 — 오기 전에는 상세 뼈대(Deferred — ADR 0027).
 * 화면(page)은 동기 함수여야 틀에 들어간다 — 이 부품을 기다리지 않고 그대로 돌려준다.
 */
export const NewsVideoDetailScreen = ({
  feed,
  params,
}: {
  feed: NewsFeedKey;
  params: Promise<{ id: string }>;
}) => <Deferred content={newsVideoDetail(feed, params)} fallback={<DetailScreenSkeleton />} />;

/** 상세 화면 전체(머리 · 값) — 권한을 확인하고(없으면 «없음») 읽어 그린다 */
const newsVideoDetail = async (feed: NewsFeedKey, params: Promise<{ id: string }>) => {
  const cfg = NEWS_FEEDS[feed];
  const id = await idOrNotFound(params);
  const supabase = await createSupabaseServerClient();
  const [ctx, video, names] = await Promise.all([
    requirePermission(cfg.menuKey, 'READ'),
    loadNewsVideo(supabase, feed, id),
    // 등록 · 수정한 사람 이름 — 본문과 동시에(본문을 읽은 뒤 따로 부르면 왕복이 한 번 더)
    rowActorNameMap(supabase, 'news_videos', id),
  ]);
  if (!video) return <MissingItem back={{ href: `/admin/${cfg.menuKey}`, label: '목록으로' }} />;
  const live = video.status === 'PUBLISHED' && !video.trashed && video.videoId;

  return (
    <>
      <PageHeader
        title={video.title}
        badge={<ContentStatusBadge status={video.status} deletedAt={video.deletedAt} />}
        actions={
          <>
            <ListNav listPath={cfg.adminPath} id={video.id} />
            <ContentDetailActions
              kind={feed}
              id={video.id}
              subject={video.title}
              trashed={video.trashed}
              permissions={ctx.permissions}
            >
              {live && (
                <Button
                  variant="outline"
                  nativeButton={false}
                  render={
                    <a
                      href={`${cfg.publicPath}/${video.videoId}`}
                      target="_blank"
                      rel="noreferrer"
                    />
                  }
                >
                  <ExternalLinkIcon data-icon="inline-start" />
                  사이트에서 보기
                </Button>
              )}
              {!video.trashed && can(ctx.permissions, cfg.menuKey, 'UPDATE') && (
                <Button
                  variant="accent"
                  nativeButton={false}
                  render={<Link href={`${cfg.adminPath}/${video.id}/edit`} />}
                >
                  <PencilIcon data-icon="inline-start" />
                  수정
                </Button>
              )}
            </ContentDetailActions>
          </>
        }
      />

      <DetailWithPreview
        title={video.title}
        // 영상이 없으면(임시저장) 공개 화면을 그릴 수 없다 — 안내 한 줄, 설명은 «기록» 에
        payload={
          video.videoId
            ? {
                menu: feed,
                values: {
                  title: video.title,
                  categoryLabel: video.categoryLabel,
                  date: video.date,
                  videoId: video.videoId,
                  description: video.description ?? '',
                },
              }
            : null
        }
        empty="영상 주소가 없어 공개 화면을 그릴 수 없습니다."
        items={[
          { label: '분류', value: video.categoryLabel },
          {
            label: '날짜',
            value: video.dateFrom === 'UPLOAD' ? `${video.date} (업로드)` : video.date,
          },
          {
            label: '영상',
            value: video.videoId ? (
              <a
                href={`https://www.youtube.com/watch?v=${video.videoId}`}
                target="_blank"
                rel="noreferrer"
                className="underline-offset-4 hover:underline"
              >
                youtu.be/{video.videoId}
              </a>
            ) : (
              '없음'
            ),
          },
          // 영상이 있으면 설명은 미리보기(공개 화면)에 보인다
          ...(!video.videoId && video.description
            ? [
                {
                  label: '설명',
                  value: <span className="whitespace-pre-line">{video.description}</span>,
                },
              ]
            : []),
        ]}
        meta={
          <RecordMeta
            createdAt={video.createdAt}
            createdBy={actorLabel(names, video.createdBy)}
            updatedAt={video.updatedAt}
            updatedBy={actorLabel(names, video.updatedBy)}
          />
        }
      />
    </>
  );
};

/**
 * 수정 — 휴지통에 든 글은 고치지 않는다(복구한 뒤에).
 * 폼은 원래 값이 있어야 그릴 수 있어 화면 전체를 서버에서 오는 대로 그린다 — 오기 전에는 폼 뼈대(Deferred — ADR 0027).
 */
export const NewsVideoEditScreen = ({
  feed,
  params,
}: {
  feed: NewsFeedKey;
  params: Promise<{ id: string }>;
}) => <Deferred content={newsVideoEdit(feed, params)} fallback={<FormScreenSkeleton />} />;

/** 수정 화면 전체(머리 · 폼) — 권한을 확인하고(없으면 «없음») 읽어 그린다 */
const newsVideoEdit = async (feed: NewsFeedKey, params: Promise<{ id: string }>) => {
  const cfg = NEWS_FEEDS[feed];
  const id = await idOrNotFound(params);
  const supabase = await createSupabaseServerClient();
  const [ctx, video, book] = await Promise.all([
    requirePermission(cfg.menuKey, 'UPDATE'),
    loadNewsVideo(supabase, feed, id),
    getCategoryBook(),
  ]);
  if (!video) return <MissingItem back={{ href: `/admin/${cfg.menuKey}`, label: '목록으로' }} />;
  if (video.trashed)
    return (
      <MissingItem
        reason="trashed"
        back={{ href: `/admin/${cfg.menuKey}/${id}`, label: '상세로' }}
      />
    );
  return (
    <>
      <PageHeader title={video.title} />
      <NewsVideoForm
        key={video.updatedAt}
        feed={feed}
        userId={ctx.user.id}
        categories={categoryOptions(book, cfg.categoryGroup, video.categoryId)}
        canAddCategory={can(ctx.permissions, 'categories', 'CREATE')}
        initial={{
          title: video.title,
          categoryId: video.categoryId,
          date: video.date,
          video: video.videoId ?? '',
          description: video.description,
        }}
        editing={{
          id: video.id,
          updatedAt: video.updatedAt,
          status: video.status,
          dateFrom: video.dateFrom,
        }}
      />
    </>
  );
};
