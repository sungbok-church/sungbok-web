import SermonLibrary from '@/domains/worship-video/components/widgets/SermonLibrary';
import { loadSiteNav } from '@/shared/api/siteNavLoad.server';

type Props = { params: Promise<{ page: string }> };

// 빌드 때 지금 켜진 예배 분류를 모두 만든다(Cache Components 는 빈 목록이 안 된다 — 메뉴를 못 읽어도 코드의 주일예배는 있다).
// 관리자가 나중에 더한 분류는 처음 열릴 때 만들어 둔다.
export const generateStaticParams = async () =>
  ((await loadSiteNav()).find(s => s.slug === 'worship')?.children ?? []).map(c => ({
    page: c.slug,
  }));

// 예배 분류 하나의 영상 목록 — 최신 한 편 + 검색 · 칩 · 정렬이 되는 목록. 영상은 그 분류에 연결한 유튜브 재생목록에서 온다
// (관리자 «메뉴 관리» › 예배 › 분류, ADR 0034). 미리 그려 두고, 영상 목록의 서버 캐시(10분마다 확인)가 바뀌면 다시 그린다(ADR 0024).
export default async function Page({ params }: Props) {
  const { page } = await params;
  return <SermonLibrary page={page} />;
}
