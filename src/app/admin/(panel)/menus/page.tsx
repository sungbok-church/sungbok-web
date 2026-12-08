import { videoMenuShown } from '@/shared/config/siteMenu';
import { VideoMenuRowActions } from '@/domains/admin/components/features/VideoMenuRowActions';
import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { loadMyGroups } from '@/domains/admin/api/server/myGroups.server';
import { can, NAV_HIDDEN } from '@/domains/admin/lib/adminNav';
import {
  IfCan,
  ScreenHeader,
  ScreenHistory,
} from '@/domains/admin/components/features/AdminSession';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { MenuTree } from '@/domains/admin/components/widgets/MenuTree';
import type { SortableRow } from '@/domains/admin/components/widgets/SortableRows';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Alert, AlertDescription } from '@/shared/components/ui/alert';
import { Card, CardContent, CardHeader } from '@/shared/components/ui/card';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { SITE_CHILD_MAX, SITE_TOP_MAX } from '@/domains/admin/lib/siteMenuLimits';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { LockIcon } from 'lucide-react';

// 머리(제목 · 변경 이력)는 미리 만든 틀로 누르는 즉시, 안내 · 두 탭의 메뉴 줄은 서버에서 오는 대로(Deferred — ADR 0027)
export const instant = true;

type MenuRow = {
  id: string;
  area: 'ADMIN' | 'SITE';
  key: string;
  parent_id: string | null;
  label: string | null;
  default_label: string;
  path: string | null;
  is_active: boolean;
  is_locked: boolean;
  kind: 'BUILTIN' | 'VIDEO';
  child_kinds: ('BUILTIN' | 'VIDEO')[];
  updated_at: string;
  video_categories: { video_playlists: { playlist_id: string }[] }[];
};

const toRow = (m: MenuRow, editable: boolean): SortableRow => ({
  id: m.id,
  label: m.label ?? '',
  defaultLabel: m.default_label,
  isActive: m.is_active,
  locked: m.is_locked,
  updatedAt: m.updated_at,
  // 관리자에서 더한 영상 분류(ADR 0034) — 이름을 누르면 수정 화면(이름 · 지우기 — 카테고리는 «예배 영상»), 줄 끝 «⋯»
  ...(m.kind === 'VIDEO' && {
    href: `/admin/menus/video/${m.id}/edit`,
    // 재생목록이 없어 홈페이지 메뉴에 아직 안 보이는 분류(siteNavLoad 와 같은 판정)
    note: videoMenuShown(m) ? '영상' : '영상 · 재생목록 없음(숨김)',
    ...(editable && {
      actions: (
        <VideoMenuRowActions
          id={m.id}
          name={m.label ?? m.default_label}
          updatedAt={m.updated_at}
          locked={m.is_locked}
        />
      ),
    }),
  }),
  ...(m.area === 'SITE' && {
    lockedNote: '홈 화면이 가리키는 메뉴라 끌 수 없습니다.',
    // 대메뉴는 한 줄에 여섯 개가 로고와 함께 놓인다(DB check 와 같다)
    maxLength: m.parent_id === null ? SITE_TOP_MAX : SITE_CHILD_MAX,
  }),
});

// 메뉴 관리(설계 6.5) — 관리자 메뉴 · 홈페이지 메뉴의 이름 · 사용 여부 · 순서(두 탭). 홈페이지 메뉴는 저장하면 공개 사이트의
// 헤더 · 휴대폰 메뉴 · 페이지 제목에 바로 반영되고, 끈 메뉴의 주소는 없는 페이지가 된다. 예배 메뉴에는 영상 분류를 더하고
// (재생목록 연결 — /admin/menus/video), 더한 분류는 이름을 눌러 고치거나 지운다(ADR 0034).
export default function AdminMenusPage() {
  return (
    <>
      <ScreenHeader
        menuKey="menus"
        fallback="메뉴 관리"
        actions={
          <IfCan menuKey="menus" action="HISTORY">
            <ScreenHistory menuKey="menus" fallback="메뉴 관리" table="menus" />
          </IfCan>
        }
      />
      <Deferred content={menuBody()} fallback={<MenusBodySkeleton />} />
    </>
  );
}

/** 안내 · 두 탭의 메뉴 줄 — 권한을 확인하고(없으면 «없음») 메뉴를 읽어 그린다 */
const menuBody = async () => {
  const supabase = await createSupabaseServerClient();
  // 권한 확인과 함께 읽는다(DB 왕복 한 번 줄이기) — 권한이 없으면 404 로 끊고 읽은 값은 버린다(막는 것은 DB 의 RLS)
  // 켜기 · 끄기는 «전체 관리» 만(guard_menus) — 권한 확인 뒤 이어서 읽되 메뉴 읽기와는 함께
  const context = requirePermission('menus', 'READ');
  const [ctx, { fullAdmin }, { data }] = await Promise.all([
    context,
    context.then(c => loadMyGroups(c.user.id)),
    supabase
      .from('menus')
      .select(
        'id, area, key, parent_id, label, default_label, path, is_active, is_locked, kind, child_kinds, updated_at, video_categories(video_playlists(playlist_id))'
      )
      .order('sort')
      .order('created_at'),
  ]);
  const rows = (data ?? []) as MenuRow[];
  const editable = can(ctx.permissions, 'menus', 'UPDATE');
  const toggleable = editable && fullAdmin;

  return (
    <div className="flex flex-col gap-6">
      {editable && !fullAdmin && (
        <Alert>
          <LockIcon aria-hidden />
          <AlertDescription>메뉴 켜기 · 끄기는 «전체 관리» 만 합니다.</AlertDescription>
        </Alert>
      )}
      {/* 홈페이지가 먼저(2026-12-07 사용자 — 자주 고치는 쪽) */}
      <Tabs defaultValue="SITE">
        <TabsList>
          <TabsTrigger value="SITE">홈페이지</TabsTrigger>
          <TabsTrigger value="ADMIN">관리자</TabsTrigger>
        </TabsList>
        {(['SITE', 'ADMIN'] as const).map(area => (
          <TabsContent key={area} value={area} className="flex flex-col gap-6">
            <AreaMenus
              area={area}
              menus={rows.filter(m => m.area === area)}
              editable={editable}
              toggleable={toggleable}
            />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
};

/** 탭 · 메뉴 줄을 읽는 동안의 뼈대 — 탭 머리, 대메뉴 카드(이름 · 한 줄 안내 · 줄) */
const MenusBodySkeleton = () => (
  <div role="status" aria-label="불러오는 중" className="flex flex-col gap-6">
    <Skeleton className="h-9 w-44" />
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-4 w-56 max-w-full" />
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </CardContent>
    </Card>
  </div>
);

/**
 * 하위 메뉴 줄 — 홈페이지 메뉴는 켜진 하위가 하나 남으면 그것을 끌 수 없게 한다(다 끄면 공개 화면에서 대메뉴도 빠지는데
 * 대메뉴 스위치는 켜진 채로 보여 화면과 공개 결과가 어긋난다 — 대메뉴를 끄면 된다).
 */
/** 관리자 메뉴 중 왼쪽 메뉴에 그리지 않는 것(분류 관리 · 코드 관리) */
const hidden = (area: 'ADMIN' | 'SITE', m: MenuRow) => area === 'ADMIN' && NAV_HIDDEN.has(m.key);

const childRows = (
  area: 'ADMIN' | 'SITE',
  children: MenuRow[],
  editable: boolean
): SortableRow[] => {
  const lastOn = area === 'SITE' && children.filter(c => c.is_active).length === 1;
  return children.map(c =>
    lastOn && c.is_active
      ? { ...toRow(c, editable), locked: true, lockedNote: '하나 남은 하위 메뉴는 끌 수 없습니다.' }
      : toRow(c, editable)
  );
};

/**
 * 한 영역의 메뉴 — 나무 모양(MenuTree): 대메뉴 덩어리마다 머리 줄 아래 하위 메뉴(같은 상위 안에서만 옮긴다).
 * 관리자 메뉴의 대메뉴는 묶음 머리(주소 없음), 홈페이지 메뉴의 대메뉴는 주소가 있다(하위가 있으면 켜진 첫 하위로 넘어간다).
 * 이름은 붙박이(2026-11-30 사용자 — 메뉴 하나는 코드로 만든 페이지 하나). 분류 관리 · 코드 관리는 그리지 않는다(NAV_HIDDEN).
 */
function AreaMenus({
  area,
  menus,
  editable,
  toggleable,
}: {
  area: 'ADMIN' | 'SITE';
  menus: MenuRow[];
  editable: boolean;
  toggleable: boolean;
}) {
  // 왼쪽 메뉴에 그리지 않는 대메뉴(첫 화면 — «홈» 화면에서 들어간다)도 뺀다 — 여기서 끄면 그 화면의 권한이 모두 막힌다
  const tops = menus.filter(m => m.parent_id === null && !hidden(area, m));
  return (
    <MenuTree
      caption={area === 'SITE' ? '홈페이지 대메뉴' : '관리자 대메뉴'}
      editable={editable}
      toggleable={toggleable}
      tops={tops.map(top => {
        const kids = menus.filter(m => m.parent_id === top.id);
        return {
          row: toRow(top, editable),
          children: childRows(
            area,
            kids.filter(m => !hidden(area, m)),
            editable
          ),
          hiddenIds: kids.filter(m => hidden(area, m)).map(m => m.id),
          // 이 메뉴 밑에 화면에서 분류를 더할 수 있으면(예배 = 영상 분류) [분류 더하기]
          ...(editable &&
            top.child_kinds.includes('VIDEO') && {
              addHref: `/admin/menus/video/new?parent=${encodeURIComponent(top.key)}`,
            }),
        };
      })}
    />
  );
}
