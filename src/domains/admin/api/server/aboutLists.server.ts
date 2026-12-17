import 'server-only';

import { memberRoleId } from '@/domains/about/api/staff';
import type { Database } from '@/shared/api/supabase/database.types';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { FileItem } from '../../lib/input/fileInput';
import { toFileItems } from '../../lib/fileItems';
import { entriesToText } from '../../lib/historyText';

// 섬기는 이들 · 양육·훈련 · 연혁(2026-12-17) 읽기(관리자, 2026-12-07) — 한 줄씩(singleton, reference.sql 이 만든다). 고치기만 한다. 폼의 줄로
// 바꾼다(줄마다 key — 화면에서 줄을 가르는 값, 저장하지 않는다). 모양이 틀린 줄은 뺀다(공개 화면과 같은 규칙).
// 섬기는 이들의 직분은 공통코드 STAFF_ROLE(2026-12-08) — 탭은 켜진 직분(코드 순서)과, 꺼졌어도 명단이 가리키는 직분.

/** 직분 탭 — 공통코드 STAFF_ROLE 한 줄(꺼진 것은 명단이 가리킬 때만 온다) */
export type StaffRoleTab = { id: string; label: string; active: boolean };

export type StaffMemberRow = {
  key: string;
  /** 직분 — 공통코드 STAFF_ROLE 의 id */
  roleId: string;
  name: string;
  /** 담당 — 줄바꿈으로 나눈 글자 */
  duties: string;
  photo: FileItem[];
  /** 처음 홈페이지에서 옮긴 레포 사진 이름(올린 사진이 없을 때 쓰인다) */
  legacy: string | null;
};

export type CourseRow = { key: string; name: string; weeks: string; description: string };
export type StageRow = { key: string; title: string; courses: CourseRow[] };

/** 연혁 한 해 — 연도는 글자, 내용은 «날짜 내용» 여러 줄 글(둘째 줄은 «-», historyText) */
export type HistoryYearRow = { key: string; year: string; joined: boolean; content: string };
export type HistoryPageRow = {
  key: string;
  photo: FileItem[];
  /** 벽을 찍은 레포 사진 이름(올린 사진이 없을 때 쓰인다) */
  legacy: string | null;
  /** 시대(«1979 — 2000») — 비면 안 보인다 */
  era: string;
  alt: string;
  years: HistoryYearRow[];
};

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
): Promise<(Meta & { members: StaffMemberRow[]; roles: StaffRoleTab[] }) | null> => {
  const [{ data }, { data: codes }] = await Promise.all([
    client
      .from('staff_page')
      .select(
        'id, members, created_at, created_by, updated_at, updated_by, photos:file_lists(files(path, kind, width, height, bytes, original_name, alt, sort, variants))'
      )
      .maybeSingle(),
    client
      .from('codes')
      .select('id, label, is_active')
      .eq('group_key', 'STAFF_ROLE')
      .order('sort')
      .order('created_at'),
  ]);
  if (!data) return null;
  const known = new Set((codes ?? []).map(c => c.id));
  const files = toFileItems(data.photos?.files ?? []);
  const members = (Array.isArray(data.members) ? (data.members as unknown[]).filter(obj) : [])
    .filter(o => known.has(memberRoleId(o)) && text(o.name))
    .map((o, i) => {
      const photo = files.find(f => f.path === o.photo);
      return {
        // 직분이 들어간 key — 임시 보관을 불러와도 다른 직분의 줄과 겹치지 않게
        key: `${memberRoleId(o)}-${i}`,
        roleId: memberRoleId(o),
        name: text(o.name),
        duties: (Array.isArray(o.duties) ? o.duties : [])
          .filter(d => typeof d === 'string')
          .join('\n'),
        photo: photo ? [photo] : [],
        legacy: typeof o.legacy === 'string' ? o.legacy : null,
      };
    });
  const used = new Set(members.map(m => m.roleId));
  const roles = (codes ?? [])
    .filter(c => c.is_active || used.has(c.id))
    .map(c => ({ id: c.id, label: c.label, active: c.is_active }));
  return { ...meta(data), members, roles };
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

export const loadAdminHistory = async (
  client: SupabaseClient<Database>
): Promise<(Meta & { pages: HistoryPageRow[] }) | null> => {
  const { data } = await client
    .from('history_page')
    .select(
      'id, pages, created_at, created_by, updated_at, updated_by, photos:file_lists(files(path, kind, width, height, bytes, original_name, alt, sort, variants))'
    )
    .maybeSingle();
  if (!data) return null;
  const files = toFileItems(data.photos?.files ?? []);
  const pages = (Array.isArray(data.pages) ? (data.pages as unknown[]).filter(obj) : []).map(
    (p, i) => {
      const photo = files.find(f => f.path === p.photo);
      return {
        key: `page-${i}`,
        photo: photo ? [photo] : [],
        legacy: typeof p.legacy === 'string' ? p.legacy : null,
        era: text(p.era),
        alt: text(p.alt),
        years: (Array.isArray(p.years) ? (p.years as unknown[]).filter(obj) : []).map((y, j) => ({
          key: `year-${i}-${j}`,
          year: Number.isInteger(y.year) ? String(y.year) : '',
          joined: y.joined === true,
          content: entriesToText(
            (Array.isArray(y.entries) ? (y.entries as unknown[]).filter(obj) : []).map(e => ({
              date: text(e.date),
              text: text(e.text),
              note: text(e.note),
            }))
          ),
        })),
      };
    }
  );
  return { ...meta(data), pages };
};
