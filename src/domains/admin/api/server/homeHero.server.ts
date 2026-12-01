import 'server-only';

import type { Database } from '@/shared/api/supabase/database.types';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { FileItem } from '../../lib/input/fileInput';
import { toFileItems } from './bulletin.server';

// 홈 히어로 읽기(관리자, 설계 6.12) — 여러 모습(2026-12-01 시안 B): 목록(모습마다 한 줄)과 한 모습.

export type AdminHomeHero = {
  id: string;
  name: string;
  /** «기본» — 기간이 걸린 모습이 없을 때 홈에 보이는 모습(늘 하나) */
  isDefault: boolean;
  /** 보이는 기간(서울 날짜) — «기본» 은 없다 */
  showFrom: string | null;
  showUntil: string | null;
  kind: 'PHOTO' | 'YOUTUBE';
  videoId: string | null;
  /** 청년 예배 영상(홈 LP 턴테이블) — 늘 있다 */
  youthVideoId: string;
  /** LP 영상 위 글자 · 채널 칩(칩이 없으면 둘 다 null) */
  youthEyebrow: string;
  youthTitle: string;
  youthChannelLabel: string | null;
  youthChannelHref: string | null;
  photo: FileItem[];
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
};

const COLUMNS =
  'id, name, is_default, show_from, show_until, kind, youtube_video_id, youth_video_id, youth_eyebrow, youth_title, youth_channel_label, youth_channel_href, created_at, created_by, updated_at, updated_by, photo:file_lists(files(path, kind, width, height, bytes, original_name, alt, sort, variants))';

const toAdminHomeHero = (data: Record<string, unknown>): AdminHomeHero => {
  const d = data as {
    id: string;
    name: string;
    is_default: boolean;
    show_from: string | null;
    show_until: string | null;
    kind: 'PHOTO' | 'YOUTUBE';
    youtube_video_id: string | null;
    youth_video_id: string;
    youth_eyebrow: string;
    youth_title: string;
    youth_channel_label: string | null;
    youth_channel_href: string | null;
    created_at: string;
    created_by: string | null;
    updated_at: string;
    updated_by: string | null;
    photo: { files: Parameters<typeof toFileItems>[0] } | null;
  };
  return {
    id: d.id,
    name: d.name,
    isDefault: d.is_default,
    showFrom: d.show_from,
    showUntil: d.show_until,
    kind: d.kind,
    videoId: d.youtube_video_id,
    youthVideoId: d.youth_video_id,
    youthEyebrow: d.youth_eyebrow,
    youthTitle: d.youth_title,
    youthChannelLabel: d.youth_channel_label,
    youthChannelHref: d.youth_channel_href,
    photo: toFileItems(d.photo?.files ?? []),
    createdAt: d.created_at,
    createdBy: d.created_by,
    updatedAt: d.updated_at,
    updatedBy: d.updated_by,
  };
};

/** 모습 목록 — «기본» 먼저, 그다음 기간이 늦은 것 · 최근에 고친 것 */
export const loadAdminHomeHeroes = async (
  client: SupabaseClient<Database>
): Promise<AdminHomeHero[]> => {
  const { data } = await client.from('home_hero').select(COLUMNS).order('updated_at', {
    ascending: false,
  });
  return ((data ?? []) as Record<string, unknown>[])
    .map(toAdminHomeHero)
    .sort(
      (a, b) =>
        Number(b.isDefault) - Number(a.isDefault) ||
        (b.showFrom ?? '').localeCompare(a.showFrom ?? '')
    );
};

/** 한 모습 */
export const loadAdminHomeHero = async (
  client: SupabaseClient<Database>,
  id: string
): Promise<AdminHomeHero | null> => {
  const { data } = await client.from('home_hero').select(COLUMNS).eq('id', id).maybeSingle();
  return data ? toAdminHomeHero(data as Record<string, unknown>) : null;
};
