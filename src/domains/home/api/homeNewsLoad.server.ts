// 홈 «교회 소식» 읽기(설계 2026-12-07 3.3) — 성복의 뜰 · 교회앨범의 최신 공개 글을 공개 키로, 서버에서만 읽는다.
// 서버 캐시에 두 곳의 태그(성복의 뜰 video-page-garden · 교회앨범 albums)를 달아 관리자가 저장하면 바로 바뀐다.
// DB 를 못 읽으면 운영에서는 직전 홈을 유지하고, 빌드 · 개발에서는 구역을 그리지 않는다(loadForPage).
import 'server-only'; // 화면(클라이언트) 코드가 가져다 쓰면 빌드가 실패한다

import { toAlbums } from '@/domains/news/api/albumLoad.server';
import { ALBUMS_TAG } from '@/domains/news/api/newsTags';
import { videoPageTag } from '@/domains/worship-video/api/videoTags';
import { loadForPage } from '@/shared/api/loadForPage.server';
import { failureCacheLife, settle, unwrap } from '@/shared/api/settled.server';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { createSupabaseReadClient } from '@/shared/api/supabase/readClient.server';
import { seoulDate } from '@/shared/lib/seoulDate';
import { youtubeThumbUrl } from '@/shared/lib/youtube';
import { cacheLife, cacheTag } from 'next/cache';

import { toHomeNews, type HomeNewsData, type HomeNewsItem } from './homeNews';

type AlbumRow = Parameters<typeof toAlbums>[0][number] & { created_at: string };
type GardenRow = {
  title: string;
  date: string;
  video_id: string;
  thumbnail: string | null;
  /** 큰 표지(등록할 때 확인 — 있으면 maxresdefault). thumbnail 은 늘 hqdefault 라 헤드라인에 늘리면 흐리다 */
  poster: string | null;
  categories: { label: string } | null;
};

/** 앞에서 몇 개씩 읽을지 — 화면은 섞어서 5개(헤드라인 1 + 카드 4)를 쓴다 */
const TAKE = 5;

/** DB 의 행 → 섞기 전의 글. 교회앨범 날짜는 등록일의 서울 날짜, 그림 없는 앨범은 뺀다 */
export const toHomeNewsItems = (
  albums: readonly AlbumRow[],
  garden: readonly GardenRow[],
  baseUrl: string
): HomeNewsItem[] => [
  ...albums.flatMap((row): HomeNewsItem[] => {
    const cover = toAlbums([row], baseUrl)[0]?.images[0];
    const date = seoulDate(row.created_at);
    return cover && date
      ? [
          {
            title: row.title,
            category: row.categories?.label ?? '',
            date,
            image: { type: 'photo', photo: cover },
            href: `/news/album/${row.slug}`,
          },
        ]
      : [];
  }),
  ...garden.map((row): HomeNewsItem => ({
    title: row.title,
    category: row.categories?.label ?? '',
    date: row.date,
    image: {
      type: 'youtube',
      src: row.poster ?? row.thumbnail ?? youtubeThumbUrl(row.video_id, 'hqdefault'),
    },
    href: `/news/garden/${row.video_id}`,
  })),
];

const readHomeNews = async (): Promise<HomeNewsData | null> => {
  const env = readSupabaseEnv();
  const client = env ? createSupabaseReadClient() : null;
  if (!env || !client) return null;
  const [albums, garden] = await Promise.all([
    client
      .from('albums')
      .select(
        'slug, title, created_at, categories(label), file_lists(files(path, kind, width, height, sort, variants))'
      )
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      // 표지 한 장만(그림 중 첫 장) — 앨범의 사진 전부를 받지 않는다
      .eq('file_lists.files.kind', 'IMAGE')
      .order('sort', { referencedTable: 'file_lists.files' })
      .limit(1, { referencedTable: 'file_lists.files' })
      .limit(TAKE),
    client
      .from('news_videos')
      .select('title, date, video_id, thumbnail, poster, categories(label)')
      .eq('feed', 'GARDEN')
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null)
      .not('video_id', 'is', null)
      .order('date', { ascending: false })
      .order('id', { ascending: false })
      .limit(TAKE),
  ]);
  if (albums.error) throw new Error(`교회앨범을 읽지 못했습니다: ${albums.error.message}`);
  if (garden.error) throw new Error(`성복의 뜰을 읽지 못했습니다: ${garden.error.message}`);
  const items = toHomeNewsItems(
    albums.data ?? [],
    (garden.data ?? []).flatMap(r => (r.video_id ? [{ ...r, video_id: r.video_id }] : [])),
    env.url
  );
  return toHomeNews(items);
};

// stale 300 — 30 이면 빠른 이동용 틀(App Shell)에서 빠진다(주보 · 홈 히어로와 같다)
const cachedHomeNews = async () => {
  'use cache';
  cacheTag(ALBUMS_TAG, videoPageTag('garden'));
  const settled = await settle(readHomeNews);
  cacheLife(settled.ok ? { stale: 300, revalidate: 60 } : failureCacheLife(settled));
  return settled;
};

/** 홈 교회 소식 — 글이 없거나 DB 를 처음부터 못 읽으면 null(구역을 그리지 않는다) */
export const loadHomeNews = async (): Promise<HomeNewsData | null> =>
  (await loadForPage(async () => unwrap(await cachedHomeNews()))) ?? null;
