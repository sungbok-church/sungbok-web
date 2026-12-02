import { newsRepository } from '@/domains/news/api/newsRepository';
import { AlbumPage } from '@/domains/news/components/widgets/AlbumPage';
import { toAlbumRef } from '@/domains/news/api/newsModel';

// 교회앨범(C안 «목록 + 미리보기») — 행사를 고르면 화보가 옆에 보인다. 고르면 그 앨범의 페이지(./id)로 옮긴다(기록을 쌓지 않음 — useDetailSelect).
export default async function Page() {
  // 목록은 표지 · 장수만, 사진 전부는 처음 보이는 앨범만 보낸다(최적화 R5)
  const albums = await newsRepository.albums();
  return (
    <AlbumPage albums={albums.map(toAlbumRef)} album={albums[0] ?? null} basePath="/news/album" />
  );
}
