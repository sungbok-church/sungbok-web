import 'server-only';

import type { Database } from '@/shared/api/supabase/database.types';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { FileItem } from '../../lib/input/fileInput';
import { toFileItems } from '../../lib/fileItems';

// 홈 화면 읽기(관리자, 2026-12-07) — 한 줄뿐인 설정(singleton, reference.sql 이 만든다). 고치기만 한다.

export type AdminHomePage = {
  id: string;
  mottoEyebrow: string;
  mottoText: string;
  mottoAccent: string | null;
  mottoVerse: string | null;
  strip: FileItem[];
  youthVideoId: string;
  youthEyebrow: string;
  youthTitle: string;
  youthChannelLabel: string | null;
  youthChannelHref: string | null;
  youthWhen: string | null;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
};

export const loadAdminHomePage = async (
  client: SupabaseClient<Database>
): Promise<AdminHomePage | null> => {
  const { data } = await client
    .from('home_page')
    .select(
      'id, motto_eyebrow, motto_text, motto_accent, motto_verse, youth_video_id, youth_eyebrow, youth_title, youth_channel_label, youth_channel_href, youth_when, created_at, created_by, updated_at, updated_by, strip:file_lists(files(path, kind, width, height, bytes, original_name, alt, sort, variants))'
    )
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    mottoEyebrow: data.motto_eyebrow,
    mottoText: data.motto_text,
    mottoAccent: data.motto_accent,
    mottoVerse: data.motto_verse,
    strip: toFileItems(data.strip?.files ?? []),
    youthVideoId: data.youth_video_id,
    youthEyebrow: data.youth_eyebrow,
    youthTitle: data.youth_title,
    youthChannelLabel: data.youth_channel_label,
    youthChannelHref: data.youth_channel_href,
    youthWhen: data.youth_when,
    createdAt: data.created_at,
    createdBy: data.created_by,
    updatedAt: data.updated_at,
    updatedBy: data.updated_by,
  };
};
