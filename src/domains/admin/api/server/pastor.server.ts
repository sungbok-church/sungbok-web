import 'server-only';

import type { PastorRole } from '@/domains/about/api/pastors';
import type { Database } from '@/shared/api/supabase/database.types';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { FileItem } from '../../lib/input/fileInput';
import { toFileItems } from '../../lib/fileItems';

// 원로 · 담임목사 한 사람 읽기(관리자, 2026-12-07) — 두 줄 고정(reference.sql 이 만든다). 고치기만 한다.

export type PastorValues = {
  name: string;
  salutation: string;
  headline: string;
  greeting: string;
  photo: FileItem[];
  sign: FileItem[];
};

export type AdminPastor = {
  id: string;
  role: PastorRole;
  values: PastorValues;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
};

const FILES = 'files(path, kind, width, height, bytes, original_name, alt, sort, variants)';

export const loadAdminPastor = async (
  client: SupabaseClient<Database>,
  role: PastorRole
): Promise<AdminPastor | null> => {
  const { data } = await client
    .from('pastors')
    .select(
      `id, role, name, salutation, headline, greeting, created_at, created_by, updated_at, updated_by, photo:file_lists!pastors_photo_list_id_fkey(${FILES}), sign:file_lists!pastors_sign_list_id_fkey(${FILES})`
    )
    .eq('role', role)
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    role,
    values: {
      name: data.name,
      salutation: data.salutation,
      headline: data.headline,
      greeting: data.greeting,
      photo: toFileItems(data.photo?.files ?? []),
      sign: toFileItems(data.sign?.files ?? []),
    },
    createdAt: data.created_at,
    createdBy: data.created_by,
    updatedAt: data.updated_at,
    updatedBy: data.updated_by,
  };
};
