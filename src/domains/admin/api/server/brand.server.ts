import 'server-only';

import type { Database } from '@/shared/api/supabase/database.types';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { FileItem } from '../../lib/input/fileInput';
import { toFileItems } from './bulletin.server';

// 로고 · 파비콘 읽기(관리자, 2026-12-01) — 한 줄뿐인 설정(singleton, reference.sql 이 만든다). 고치기만 한다.

export type AdminBrand = {
  id: string;
  logo: FileItem[];
  showName: boolean;
  faviconFrom: 'LOGO' | 'OWN';
  favicon: FileItem[];
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
};

type Files = { files: Parameters<typeof toFileItems>[0] } | null;
const FILES = 'files(path, kind, width, height, bytes, original_name, alt, sort, variants)';

export const loadAdminBrand = async (
  client: SupabaseClient<Database>
): Promise<AdminBrand | null> => {
  const { data } = await client
    .from('site_brand')
    .select(
      `id, show_name, favicon_from, created_at, created_by, updated_at, updated_by, logo:file_lists!site_brand_logo_list_id_fkey(${FILES}), favicon:file_lists!site_brand_favicon_list_id_fkey(${FILES})`
    )
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    logo: toFileItems((data.logo as Files)?.files ?? []),
    showName: data.show_name,
    faviconFrom: data.favicon_from === 'LOGO' ? 'LOGO' : 'OWN',
    favicon: toFileItems((data.favicon as Files)?.files ?? []),
    createdAt: data.created_at,
    createdBy: data.created_by,
    updatedAt: data.updated_at,
    updatedBy: data.updated_by,
  };
};
