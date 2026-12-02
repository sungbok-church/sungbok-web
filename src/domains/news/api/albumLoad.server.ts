// 공개 교회앨범 읽기(설계 6.9) — DB 의 «공개 + 휴지통 아님» 앨범을 공개 키로, 서버에서만 읽는다. 최신 등록이 위.
// 서버 캐시('use cache')에 두고 태그(ALBUMS_TAG)를 단다 — 관리자가 저장하면 updateTag 로 바로 바뀐다(주보와 같다 — bulletinLoad.server).
import 'server-only'; // 화면(클라이언트) 코드가 가져다 쓰면 빌드가 실패한다

import { loadForPage } from '@/shared/api/loadForPage.server';
import { failureCacheLife, settle, unwrap } from '@/shared/api/settled.server';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { createSupabaseReadClient } from '@/shared/api/supabase/readClient.server';
import { bySort } from '@/shared/lib/uploadedPhoto';
import { cacheLife, cacheTag } from 'next/cache';

import type { Album } from './news.types';
import { ALBUMS_TAG } from './newsTags';
import { toAlbum } from './newsModel';

type FileRow = {
  path: string;
  kind: string;
  width: number | null;
  height: number | null;
  sort: number;
  variants: unknown;
};
type Row = {
  slug: string;
  title: string;
  categories: { label: string } | null;
  file_lists: { files: FileRow[] } | null;
};

/** DB 의 행 → 공개 화면의 앨범(주소 id 는 번호, 그림은 순서대로). 그림이 없는 앨범은 싣지 않는다 */
export const toAlbums = (rows: readonly Row[], baseUrl: string): Album[] =>
  rows.flatMap(r => {
    const album = toAlbum(
      { id: r.slug, title: r.title, category: r.categories?.label ?? '' },
      bySort(r.file_lists?.files ?? []),
      baseUrl
    );
    return album.images.length > 0 ? [album] : [];
  });

const readAlbums = async (): Promise<Album[]> => {
  const env = readSupabaseEnv();
  const client = env ? createSupabaseReadClient() : null;
  if (!env || !client) return [];
  const { data, error } = await client
    .from('albums')
    .select(
      'slug, title, categories(label), file_lists(files(path, kind, width, height, sort, variants))'
    )
    .eq('status', 'PUBLISHED')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false });
  if (error) throw new Error(`교회앨범을 읽지 못했습니다: ${error.message}`);
  return toAlbums(data ?? [], env.url);
};

// stale 300 — 30 이면 빠른 이동용 틀(App Shell)에서 빠진다(주보와 같다)
const cachedAlbums = async () => {
  'use cache';
  cacheTag(ALBUMS_TAG);
  const settled = await settle(readAlbums);
  cacheLife(settled.ok ? { stale: 300, revalidate: 60 } : failureCacheLife(settled));
  return settled;
};

/** 공개 교회앨범 — 최신 등록이 위. DB 를 못 읽으면 운영에서는 직전 페이지를 유지하고, 빌드 · 개발에서는 빈 목록 */
export const loadAlbums = async (): Promise<Album[]> =>
  (await loadForPage(async () => unwrap(await cachedAlbums()))) ?? [];
