import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { loadVideoSections } from '@/domains/admin/api/server/worshipVideos.server';
import { IfCan, ScreenHeader } from '@/domains/admin/components/features/AdminSession';
import { ChannelRefreshButton } from '@/domains/admin/components/features/PlaylistPicker/ChannelRefreshButton';
import { VideoMenuRowActions } from '@/domains/admin/components/features/VideoMenuRowActions';
import { can } from '@/domains/admin/lib/adminNav';
import { Button } from '@/shared/components/ui/button';
import { PlusIcon, RefreshCwIcon } from 'lucide-react';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { ListBodySkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { formatAdminTime, formatShortTime } from '@/domains/admin/lib/adminTime';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { Card, CardContent } from '@/shared/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';

// 머리(제목)는 미리 만든 틀로 누르는 즉시, 분류 표는 서버에서 오는 대로(Deferred — ADR 0027)
export const instant = true;

// 예배 영상(ADR 0034) — 영상 분류 표(다음세대 부서 목록과 같은 모양). 분류 이름을 누르면 그 분류 보기(고치기는 보기의 [수정]).
// [분류 더하기] · 줄 끝 «⋯»(수정 · 삭제)는 메뉴 관리의 분류 화면으로 가고, 끝나면 여기로 돌아온다(2026-12-07 사용자).
export default function AdminWorshipVideosPage() {
  return (
    <>
      <ScreenHeader
        menuKey="worship-videos"
        fallback="예배 영상"
        actions={
          <>
            {/* 채널 재생목록 — 받은 시각과 [새로 고침](카테고리에 넣을 재생목록 고르기가 쓰는 DB 사본) */}
            <IfCan menuKey="worship-videos" action="UPDATE">
              {/* Deferred — <Suspense> 로 두면 받은 시각이 0.3초 늦게 끼어들었다(React 의 자리 표시 규칙, 2026-12-08). 단추 자리는 같은
                  모양의 비활성 단추로 잡아 둔다(줄이 밀리지 않게) */}
              <Deferred
                content={channelSync()}
                fallback={
                  <Button variant="outline" disabled>
                    <RefreshCwIcon data-icon="inline-start" />
                    재생목록 새로 고침
                  </Button>
                }
              />
            </IfCan>
            {/* 분류는 메뉴 관리의 분류 화면에서 만든다(한 곳) — 만들면 바로 그 분류의 카테고리 화면으로 돌아온다 */}
            <IfCan menuKey="menus" action="UPDATE">
              <Button
                nativeButton={false}
                render={<Link href="/admin/menus/video/new?parent=worship&from=worship-videos" />}
              >
                <PlusIcon data-icon="inline-start" />
                분류 더하기
              </Button>
            </IfCan>
          </>
        }
      />
      <Deferred content={sectionTable()} fallback={<ListBodySkeleton />} />
    </>
  );
}

const sectionTable = async () => {
  const supabase = await createSupabaseServerClient();
  const [ctx, sections] = await Promise.all([
    requirePermission('worship-videos', 'READ'),
    loadVideoSections(supabase),
  ]);
  // 분류 이름 · 지우기는 메뉴 관리 권한(분류 화면이 거기 있다)
  const menuEditable = can(ctx.permissions, 'menus', 'UPDATE');
  // 분류마다 받아 둔 영상 수(한 줄 = 한 영상 — 두 카테고리에 든 영상도 한 번). 분류마다 세지 않고 DB 함수 한 번에
  const { data: counted } = await supabase.rpc('youtube_video_counts', {
    p_pages: sections.map(s => s.slug),
  });
  const countOf = new Map((counted ?? []).map(c => [c.page, c.videos]));

  return (
    <Card>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>분류</TableHead>
              <TableHead className="text-right">카테고리</TableHead>
              <TableHead className="text-right">영상</TableHead>
              <TableHead className="hidden sm:table-cell">마지막 수정</TableHead>
              {menuEditable && (
                <TableHead className="w-12">
                  <span className="sr-only">작업</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sections.map(s => (
              <TableRow key={s.id}>
                <TableCell>
                  <Link
                    href={`/admin/worship-videos/${s.slug}`}
                    className="font-medium underline-offset-4 hover:underline"
                  >
                    {s.name}
                  </Link>
                </TableCell>
                <TableCell className="text-right tabular-nums">{s.categories.length}개</TableCell>
                <TableCell className="text-right tabular-nums">
                  {countOf.get(s.slug) ?? 0}편
                </TableCell>
                <TableCell className="text-muted-foreground hidden sm:table-cell">
                  {formatAdminTime(s.updatedAt)}
                </TableCell>
                {menuEditable && (
                  <TableCell>
                    <VideoMenuRowActions
                      id={s.id}
                      name={s.name}
                      updatedAt={s.menuUpdatedAt}
                      locked={s.locked}
                      from="worship-videos"
                    />
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
};

/** 머리의 «재생목록 12-07 09:11 받음 [재생목록 새로 고침]» — 매일 새벽 받고, 유튜브에 방금 만든 재생목록이 없을 때 누른다 */
const channelSync = async () => {
  const supabase = await createSupabaseServerClient();
  // 받은 시각 하나만 — 재생목록 전체를 읽지 않는다(매일 받기 · [새로 고침]이 모든 줄을 같은 시각으로 바꾼다)
  const { data } = await supabase
    .from('youtube_channel_playlists')
    .select('synced_at')
    .order('synced_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  const syncedAt = data?.synced_at ?? null;
  return (
    <>
      <span className="text-muted-foreground hidden self-center text-sm sm:inline">
        {syncedAt
          ? `재생목록 ${formatShortTime(syncedAt, new Date().toISOString())} 받음`
          : '재생목록 받기 전'}
      </span>
      <ChannelRefreshButton variant="outline" label="재생목록 새로 고침" />
    </>
  );
};
