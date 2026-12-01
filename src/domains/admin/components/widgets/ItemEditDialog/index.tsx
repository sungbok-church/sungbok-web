import { loadAdminContext } from '@/domains/admin/api/server/adminContext.server';
import { can } from '@/domains/admin/lib/adminNav';
import { readDeletable, readItems } from '@/domains/admin/components/widgets/ItemGroups';
import type { ItemKind } from '@/domains/admin/components/widgets/ItemGroups/itemKinds';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';

import { ItemEditDialogClient } from './ItemEditDialogClient';

/**
 * 고르는 목록(분류 · 시트지 묶음 · 직분)을 쓰는 자리에서 고치는 창 — «분류 관리» · «코드 관리» 메뉴를 대신한다
 * (2026-11-30 사용자). 그 묶음의 줄을 읽어 [○○ 편집] 단추와 창을 그린다. 권한은 지금처럼 «분류 관리» · «코드 관리»
 * 메뉴의 권한이다(메뉴는 왼쪽 목록에서만 숨기고 권한의 그릇으로 남는다 — DB 의 행 권한 규칙이 그 메뉴를 본다).
 * 고칠 권한이 하나도 없으면 단추를 그리지 않는다. 영문 값은 보이지 않고 서버가 이름으로 정한다.
 */
export const ItemEditDialog = async ({
  kind,
  groups,
  title,
  noun,
}: {
  kind: ItemKind;
  /** 창에서 고칠 묶음(둘 이상이면 창 안에 탭) */
  groups: { key: string; name: string }[];
  /** 단추 · 창 제목(«분류 편집», «묶음 편집», «직분 편집») */
  title: string;
  /** «분류» · «묶음» · «직분» */
  noun: string;
}) => {
  const ctx = await loadAdminContext();
  const canCreate = can(ctx.permissions, kind, 'CREATE');
  const editable = can(ctx.permissions, kind, 'UPDATE');
  const canDelete = can(ctx.permissions, kind, 'DELETE');
  if (!canCreate && !editable && !canDelete) return null;

  const supabase = await createSupabaseServerClient();
  const byGroup = await readItems(supabase, kind);
  const items = groups.flatMap(g => byGroup.get(g.key) ?? []);
  const deletable = canDelete ? await readDeletable(supabase, kind, items) : new Set<string>();

  return (
    <ItemEditDialogClient
      kind={kind}
      title={title}
      noun={noun}
      canCreate={canCreate}
      editable={editable}
      canDelete={canDelete}
      groups={groups.map(g => ({
        ...g,
        rows: (byGroup.get(g.key) ?? []).map(item => ({
          id: item.id,
          label: item.label,
          isActive: item.isActive,
          updatedAt: item.updatedAt,
          deletable: deletable.has(item.id),
        })),
      }))}
    />
  );
};
