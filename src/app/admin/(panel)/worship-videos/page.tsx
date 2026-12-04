import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { loadVideoSections } from '@/domains/admin/api/server/worshipVideos.server';
import { ScreenHeader } from '@/domains/admin/components/features/AdminSession';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { ListBodySkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { formatAdminTime } from '@/domains/admin/lib/adminTime';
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
// 분류를 더하거나 이름을 바꾸는 곳은 «메뉴 관리».
export default function AdminWorshipVideosPage() {
  return (
    <>
      <ScreenHeader menuKey="worship-videos" fallback="예배 영상" />
      <Deferred content={sectionTable()} fallback={<ListBodySkeleton />} />
    </>
  );
}

const sectionTable = async () => {
  const supabase = await createSupabaseServerClient();
  const [, sections] = await Promise.all([
    requirePermission('worship-videos', 'READ'),
    loadVideoSections(supabase),
  ]);
  // 분류마다 받아 둔 영상 수(한 줄 = 한 영상 — 두 카테고리에 든 영상도 한 번)
  const counts = await Promise.all(
    sections.map(async s => {
      const { count } = await supabase
        .from('youtube_videos')
        .select('video_id', { count: 'exact', head: true })
        .eq('page', s.slug);
      return count ?? 0;
    })
  );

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
            </TableRow>
          </TableHeader>
          <TableBody>
            {sections.map((s, i) => (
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
                <TableCell className="text-right tabular-nums">{counts[i]}편</TableCell>
                <TableCell className="text-muted-foreground hidden sm:table-cell">
                  {formatAdminTime(s.updatedAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
};
