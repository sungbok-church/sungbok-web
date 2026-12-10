import 'server-only';

import type { Database } from '@/shared/api/supabase/database.types';
import type { SupabaseClient } from '@supabase/supabase-js';

// 찾아오시는 길 읽기(관리자, 2026-12-07) — 한 줄뿐인 설정(singleton, reference.sql 이 만든다). 고치기만 한다.
// 폼은 칸의 글자 그대로를 쓴다(빈 칸은 빈 글자, 여러 줄 칸은 줄바꿈 그대로).

export type ChurchLocationValues = {
  address: string;
  addressDetail: string;
  phone: string;
  phoneHours: string;
  fax: string;
  email: string;
  parking: string;
  transit: string;
};

export type AdminChurchLocation = {
  id: string;
  values: ChurchLocationValues;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
};

export const loadAdminChurchLocation = async (
  client: SupabaseClient<Database>
): Promise<AdminChurchLocation | null> => {
  const { data } = await client
    .from('church_location')
    .select(
      'id, address, address_detail, phone, phone_hours, fax, email, parking, transit, created_at, created_by, updated_at, updated_by'
    )
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    values: {
      address: data.address,
      addressDetail: data.address_detail ?? '',
      phone: data.phone,
      phoneHours: data.phone_hours ?? '',
      fax: data.fax ?? '',
      email: data.email ?? '',
      parking: data.parking ?? '',
      transit: data.transit ?? '',
    },
    createdAt: data.created_at,
    createdBy: data.created_by,
    updatedAt: data.updated_at,
    updatedBy: data.updated_by,
  };
};
