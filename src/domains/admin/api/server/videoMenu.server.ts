// 영상 분류 등록 · 수정 화면이 읽는 값(메뉴 관리 › 분류 — 이름 · 영문 주소, ADR 0034). 서버 전용.
import 'server-only'; // 화면(클라이언트) 코드가 가져다 쓰면 빌드가 실패한다

import type { VideoMenuValues } from '@/domains/admin/components/widgets/VideoMenuForm';
import type { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';

type Db = Awaited<ReturnType<typeof createSupabaseServerClient>>;

/** 분류를 더할 상위 메뉴 — 영상 분류를 허용한 홈페이지 대메뉴만(아니면 null) */
export const loadVideoParent = async (db: Db, key: string) => {
  const { data } = await db
    .from('menus')
    .select('key, path, child_kinds')
    .eq('area', 'SITE')
    .eq('key', key)
    .is('parent_id', null)
    .maybeSingle();
  return data?.path && data.child_kinds.includes('VIDEO')
    ? { key: data.key, path: data.path }
    : null;
};

/** 고칠 영상 분류 — 이름 · 영문 주소 · 잠김. 없거나 영상 분류가 아니면 null */
export const loadVideoMenu = async (db: Db, id: string): Promise<VideoMenuValues | null> => {
  // 주소의 id 가 uuid 모양이 아니면 DB 오류(오류 화면) 대신 없는 화면으로
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const { data, error } = await db
    .from('menus')
    .select('id, parent_id, path, label, default_label, is_locked, updated_at')
    .eq('id', id)
    .eq('kind', 'VIDEO')
    .maybeSingle();
  if (error) throw new Error(`영상 분류를 읽지 못했습니다: ${error.message}`);
  if (!data?.path || !data.parent_id) return null;
  // 상위 메뉴는 따로 — 메뉴 표가 자기 자신을 가리키는 두 칸 키라 한 번에 묶어 읽기가 모호하다
  const { data: parent, error: parentError } = await db
    .from('menus')
    .select('key, path')
    .eq('id', data.parent_id)
    .maybeSingle();
  if (parentError) throw new Error(`상위 메뉴를 읽지 못했습니다: ${parentError.message}`);
  if (!parent?.path) return null;
  return {
    id: data.id,
    updatedAt: data.updated_at,
    parent: parent.key,
    parentPath: parent.path,
    slug: data.path.split('/').at(-1) ?? '',
    label: data.label ?? data.default_label,
    locked: data.is_locked,
  };
};
