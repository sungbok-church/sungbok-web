import { newsRepository } from '@/domains/news/api/newsRepository';
import { AlbumPage } from '@/domains/news/components/widgets/AlbumPage';
import type { Metadata } from 'next';
import { oneBuildParam } from '@/shared/lib/buildParams';
import { notFound } from 'next/navigation';
import { toAlbumRef } from '@/domains/news/api/newsModel';
import { pageMetadata, photoOgImage } from '@/shared/lib/seo';

type Props = { params: Promise<{ id: string }> };

// 앨범 화면에서 항목을 고르면 여기로 옮긴다(공유 · 새로고침 주소이기도 하다). 빌드 때는 최신 한 건만 만들고 나머지는
// 처음 열릴 때 만든다(ADR 0024 — Cache Components 는 빈 목록이 안 된다, oneBuildParam)
export const generateStaticParams = () =>
  oneBuildParam('id', async () => (await newsRepository.albums())[0]?.id);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const album = (await newsRepository.albums()).find(a => a.id === id);
  const path = `/news/album/${id}`;
  if (!album) return pageMetadata({ title: '교회앨범 | 성복교회', path });
  return pageMetadata({
    title: `${album.title} | 교회앨범 | 성복교회`,
    description: `${album.category} · 사진 ${album.images.length}장 — 성복교회 교회앨범`,
    path,
    image: photoOgImage(album.images[0], album.title),
  });
}

// 앨범 한 건 — 별도 상세 화면이 아니라 같은 화면(AlbumPage)이 이 앨범을 고른 채 그린다. 없는 id 는 404.
export default async function Page({ params }: Props) {
  const { id } = await params;
  const albums = await newsRepository.albums();
  const album = albums.find(a => a.id === id);
  if (!album) notFound();
  // 목록은 표지 · 장수만, 사진 전부는 이 앨범만 보낸다(최적화 R5 — 앨범이 쌓여도 화면이 커지지 않게)
  return <AlbumPage albums={albums.map(toAlbumRef)} album={album} basePath="/news/album" />;
}
