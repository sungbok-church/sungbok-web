import 'server-only';

import {
  type GuideStep,
  type GuideWeek,
  guideSteps,
  guideWeeks,
} from '@/domains/home/api/newcomerGuide';
import type { Database } from '@/shared/api/supabase/database.types';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { FileItem } from '../../lib/input/fileInput';
import { toFileItems } from '../../lib/fileItems';

// 새가족 안내 읽기(관리자, 2026-12-07) — 한 줄뿐인 설정(singleton, reference.sql 이 만든다). 고치기만 한다.

export type AdminNewcomerGuide = {
  id: string;
  bg: FileItem[];
  eyebrow: string;
  heading: string;
  lead: string;
  steps: GuideStep[];
  weeks: GuideWeek[];
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
};

export const loadAdminNewcomerGuide = async (
  client: SupabaseClient<Database>
): Promise<AdminNewcomerGuide | null> => {
  const { data } = await client
    .from('newcomer_guide')
    .select(
      'id, eyebrow, heading, lead, steps, weeks, created_at, created_by, updated_at, updated_by, bg:file_lists(files(path, kind, width, height, bytes, original_name, alt, sort, variants))'
    )
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    bg: toFileItems(data.bg?.files ?? []),
    eyebrow: data.eyebrow,
    heading: data.heading,
    lead: data.lead,
    steps: guideSteps(data.steps),
    weeks: guideWeeks(data.weeks),
    createdAt: data.created_at,
    createdBy: data.created_by,
    updatedAt: data.updated_at,
    updatedBy: data.updated_by,
  };
};
