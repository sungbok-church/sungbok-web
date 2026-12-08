import { can, type Permission } from '@/domains/admin/lib/adminNav';
import type { Item } from '@/domains/admin/components/widgets/ItemGroups';
import type { ItemKind } from '@/domains/admin/components/widgets/ItemGroups/itemKinds';

import { ItemEditDialogClient } from './ItemEditDialogClient';

/**
 * 고르는 목록(분류 · 시트지 묶음 · 직분)을 쓰는 자리에서 고치는 창 — «분류 관리» · «코드 관리» 메뉴를 대신한다
 * (2026-11-30 사용자). 그 묶음의 줄을 읽어 [○○ 편집] 단추와 창을 그린다. 권한은 지금처럼 «분류 관리» · «코드 관리»
 * 메뉴의 권한이다(메뉴는 왼쪽 목록에서만 숨기고 권한의 그릇으로 남는다 — DB 의 행 권한 규칙이 그 메뉴를 본다).
 * 고칠 권한이 하나도 없으면 단추를 그리지 않는다.
 * 창의 줄(readItems)과 권한은 부르는 화면이 목록과 같은 Promise.all 에서 읽어 넘긴다 — 이 부품이 따로 읽으면 목록보다 늦게 와서
 * 목록 전체가 그것을 기다렸다(처음 들어올 때는 뼈대 + React 의 0.3초 규칙으로 0.35초, 다시 읽을 때는 한 번 더 차례로 읽기 —
 * 2026-12-08 실측 · 리뷰). 그래서 이 부품은 아무것도 기다리지 않는다. 영문 값은 보이지 않고 서버가 이름으로 정한다.
 */
export const ItemEditDialog = ({
  kind,
  groups,
  title,
  noun,
  items,
  permissions,
}: {
  kind: ItemKind;
  /** 창에서 고칠 묶음(둘 이상이면 창 안에 탭) */
  groups: { key: string; name: string }[];
  /** 단추 · 창 제목(«분류 편집», «묶음 편집», «직분 편집») */
  title: string;
  /** «분류» · «묶음» · «직분» */
  noun: string;
  /** 그 묶음들의 줄 — readItems(supabase, kind, 묶음 key 들)를 목록과 함께 읽어 넘긴다 */
  items: Map<string, Item[]>;
  /** 로그인한 사람의 권한(화면이 이미 읽은 ctx.permissions) */
  permissions: Permission[];
}) => {
  const canCreate = can(permissions, kind, 'CREATE');
  const editable = can(permissions, kind, 'UPDATE');
  const canDelete = can(permissions, kind, 'DELETE');
  if (!canCreate && !editable && !canDelete) return null;
  const byGroup = items;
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
        })),
      }))}
    />
  );
};
