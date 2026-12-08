import 'server-only';

import { STAFF_ROLES, type StaffRole } from '@/domains/about/api/staff';
import type { Database } from '@/shared/api/supabase/database.types';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { FileItem } from '../../lib/input/fileInput';
import { toFileItems } from '../../lib/fileItems';

// 섬기는 이들 · 양육·훈련 읽기(관리자, 2026-12-07) — 한 줄씩(singleton, reference.sql 이 만든다). 고치기만 한다. 폼의 줄로
// 바꾼다(줄마다 key — 화면에서 줄을 가르는 값, 저장하지 않는다). 모양이 틀린 줄은 뺀다(공개 화면과 같은 규칙).

export type StaffMemberRow = {
  key: string;
  role: StaffRole;
  name: string;
  /** 담당 — 줄바꿈으로 나눈 글자 */
  duties: string;
  photo: FileItem[];
  /** 처음 홈페이지에서 옮긴 레포 사진 이름(올린 사진이 없을 때 쓰인다) */
  legacy: string | null;
};

export type CourseRow = { key: string; name: string; weeks: string; description: string };
export type StageRow = { key: string; title: string; courses: CourseRow[] };

type Meta = {
  id: string;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
};
const meta = (d: {
  id: string;
  created_at: string;
  created_by: string | null;
  updated_at: string;
  updated_by: string | null;
}): Meta => ({
  id: d.id,
  createdAt: d.created_at,
  createdBy: d.created_by,
  updatedAt: d.updated_at,
  updatedBy: d.updated_by,
});
const obj = (o: unknown): o is Record<string, unknown> => !!o && typeof o === 'object';
const text = (v: unknown) => (typeof v === 'string' ? v : '');

export const loadAdminStaff = async (
  client: SupabaseClient<Database>
): Promise<(Meta & { members: StaffMemberRow[] }) | null> => {
  const { data } = await client
    .from('staff_page')
    .select(
      'id, members, created_at, created_by, updated_at, updated_by, photos:file_lists(files(path, kind, width, height, bytes, original_name, alt, sort, variants))'
    )
    .maybeSingle();
  if (!data) return null;
  const files = toFileItems(data.photos?.files ?? []);
  const members = (Array.isArray(data.members) ? (data.members as unknown[]).filter(obj) : [])
    .filter(o => STAFF_ROLES.includes(o.role as StaffRole) && text(o.name))
    .map((o, i) => {
      const photo = files.find(f => f.path === o.photo);
      return {
        // 직함이 들어간 key — 임시 보관을 불러와도 다른 직함의 줄과 겹치지 않게
        key: `${String(o.role)}-${i}`,
        role: o.role as StaffRole,
        name: text(o.name),
        duties: (Array.isArray(o.duties) ? o.duties : [])
          .filter(d => typeof d === 'string')
          .join('\n'),
        photo: photo ? [photo] : [],
        legacy: typeof o.legacy === 'string' ? o.legacy : null,
      };
    });
  return { ...meta(data), members };
};

export const loadAdminTraining = async (
  client: SupabaseClient<Database>
): Promise<(Meta & { stages: StageRow[] }) | null> => {
  const { data } = await client
    .from('training_page')
    .select('id, stages, created_at, created_by, updated_at, updated_by')
    .maybeSingle();
  if (!data) return null;
  const stages = (Array.isArray(data.stages) ? (data.stages as unknown[]).filter(obj) : []).map(
    (s, i) => ({
      key: `stage-${i}`,
      title: text(s.title),
      courses: (Array.isArray(s.courses) ? (s.courses as unknown[]).filter(obj) : []).map(
        (c, j) => ({
          key: `course-${i}-${j}`,
          name: text(c.name),
          weeks: Number.isInteger(c.weeks) ? String(c.weeks) : '',
          description: text(c.description),
        })
      ),
    })
  );
  return { ...meta(data), stages };
};
