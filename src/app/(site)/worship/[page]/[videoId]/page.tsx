import { videoPageTitle } from '@/domains/worship-video/api/videoMetadata.server';
import { fetchSermonLibrary } from '@/domains/worship-video/api/worshipVideo.server';
import { loadSiteNav } from '@/shared/api/siteNavLoad.server';
import { menuLabel } from '@/shared/config/siteMenu';
import { oneBuildParam } from '@/shared/lib/buildParams';
import SermonWatch from '@/domains/worship-video/components/widgets/SermonWatch';
import type { Metadata } from 'next';

type Props = { params: Promise<{ page: string; videoId: string }> };

// 빌드 때는 분류마다 최신 영상 한 편만 만든다(Cache Components 는 빈 목록이 안 된다 — oneBuildParam). 나머지는 처음 열릴 때
// 만들어 두고 그 뒤로는 저장된 것을 준다. 목록 페이지(../page.tsx)와 같은 서버 캐시(10분마다 확인)를 쓴다(ADR 0024).
export const generateStaticParams = ({ params }: { params: { page: string } }) =>
  oneBuildParam('videoId', async () => (await fetchSermonLibrary(params.page))[0]?.id);

// 분류(page) · 영상(videoId) 둘 다 주소에서 오는 페이지라 빌드가 «아무 주소에나 쓰는 틀»(섹션 머리가 지금 주소를 읽는다 —
// SectionShell 의 usePathname)을 미리 그릴 수 없다 — 그 틀 없이 요청 때 그린다(만든 페이지는 그대로 저장해 둔다)
export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page, videoId } = await params;
  const label = menuLabel(await loadSiteNav(), `/worship/${page}`) ?? '예배';
  return { title: await videoPageTitle(page, videoId, label) };
}

// 영상 한 편 — 유튜브 플레이어 · 설명란 · 목록. 목록 페이지(/worship/<분류>)에서 영상을 누르면 여기로 와 바로 재생된다.
export default async function Page({ params }: Props) {
  const { page, videoId } = await params;
  return <SermonWatch page={page} videoId={videoId} />;
}
