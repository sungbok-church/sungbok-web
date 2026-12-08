import 'server-only';

import type { Database } from '@/shared/api/supabase/database.types';
import type { SupabaseClient } from '@supabase/supabase-js';

import { toFileItems } from '../../lib/fileItems';
import type { FileItem } from '../../lib/input/fileInput';
import type { OtherBulletins } from '../../lib/uploadChecks';

export type AdminBulletin = {
  id: string;
  date: string;
  status: 'DRAFT' | 'PUBLISHED';
  trashed: boolean;
  /** 휴지통에 넣은 시각(휴지통 표시의 «완전 삭제» 날) */
  deletedAt: string | null;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
  /** 쪽 — 순서대로, 폼이 그대로 쓰는 모양 */
  pages: FileItem[];
};

/** 주보 한 호(휴지통에 든 것 포함)와 쪽을 한 번에 읽는다 — 로그인한 사람의 세션(RLS: 주보 조회 권한) */
export const loadBulletin = async (
  client: SupabaseClient<Database>,
  id: string
): Promise<AdminBulletin | null> => {
  const { data } = await client
    .from('bulletins')
    .select(
      'id, date, status, deleted_at, created_at, created_by, updated_at, updated_by, file_lists(files(path, kind, width, height, bytes, original_name, alt, sort, variants))'
    )
    .eq('id', id)
    .maybeSingle();
  if (!data) return null;
  const list = data.file_lists;
  return {
    id: data.id,
    date: data.date,
    status: data.status,
    trashed: data.deleted_at !== null,
    deletedAt: data.deleted_at,
    createdAt: data.created_at,
    createdBy: data.created_by,
    updatedAt: data.updated_at,
    updatedBy: data.updated_by,
    pages: toFileItems(list?.files ?? []),
  };
};

/** «올리기 전 확인» 이 받는 다른 주보 수 — 주마다 하나라 약 5년 */
const OTHER_BULLETINS = 260;

/**
 * «올리기 전 확인» 이 쓰는 다른 주보(휴지통 제외)의 날짜 · 장수 — 같은 날 주보 · 지난주 장수. 고치는 주보는 뺀다. 최근 주보부터
 * 정해 둔 수까지만 읽고, 다 차면 받은 범위의 첫날(since)을 함께 준다(그보다 이른 날은 화면이 «같은 날» 을 판단하지 않는다 —
 * bulletinNeighbors). 읽지 못하면 null
 */
export const loadOtherBulletins = async (
  client: SupabaseClient<Database>,
  excludeId?: string
): Promise<OtherBulletins | null> => {
  const q = client
    .from('bulletins')
    .select('date, file_lists(files(count))')
    .is('deleted_at', null);
  const { data, error } = await (excludeId ? q.neq('id', excludeId) : q)
    .order('date', { ascending: false })
    .limit(OTHER_BULLETINS);
  // 읽지 못하면 null — 화면은 «같은 날 주보» 를 판단하지 않는다(맞음으로 잘못 보이지 않게)
  if (error || !data) return null;
  return {
    list: data.map(b => ({
      date: b.date,
      pages: b.file_lists?.files?.[0]?.count ?? 0,
    })),
    since: data.length < OTHER_BULLETINS ? null : (data.at(-1)?.date ?? null),
  };
};
