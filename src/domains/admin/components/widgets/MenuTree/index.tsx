'use client';

import { reorderMenus, updateMenu } from '@/domains/admin/api/actions/menuActions';
import {
  SortableArea,
  SortableItem,
  SortHandle,
} from '@/domains/admin/components/features/SortableArea';
import { type SortableRow, SortableRows } from '@/domains/admin/components/widgets/SortableRows';
import { useAdminAction } from '@/domains/admin/hooks/useAdminAction';
import { reorder } from '@/shared/lib/reorder';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Switch } from '@/shared/components/ui/switch';
import { ArrowDownIcon, ArrowUpIcon, LockIcon, PlusIcon } from 'lucide-react';
import { IntentLink } from '@/domains/admin/components/features/IntentLink';
import { useRouter } from 'next/navigation';
import { useOptimistic } from 'react';

export type MenuTop = {
  row: SortableRow;
  /** 하위 메뉴 줄(그리는 것만) */
  children: SortableRow[];
  /** 하위 중 그리지 않는 줄(분류 관리 · 코드 관리 — NAV_HIDDEN) — 순서 저장 때 맨 뒤에 붙인다 */
  hiddenIds: string[];
  /** 이 메뉴 밑에 분류를 더하는 화면(예배 — 영상 분류, ADR 0034). 없으면 [분류 더하기] 를 그리지 않는다 */
  addHref?: string;
};

const nameOf = (r: SortableRow) => r.label || r.defaultLabel || '';

/**
 * 메뉴 관리의 나무 모양(2026-11-30 사용자) — 대메뉴 한 덩어리마다 머리 줄(끌기 · 화살표 · 이름 · 켜기) 아래에 하위 메뉴를
 * 들여 쓴다. 대메뉴를 끄면 밑의 줄이 흐려지고 잠긴다(«아래도 함께 닫힘» 을 글 없이 보인다). 이름은 붙박이 — 메뉴 하나는
 * 코드로 만든 페이지 하나다. 순서는 같은 상위 안에서만, 끌기 · 화살표 모두 무리 전체를 한 번에 저장(reorder_rows).
 */
export const MenuTree = ({
  tops,
  editable,
  toggleable,
  caption,
}: {
  tops: MenuTop[];
  /** 순서를 바꿀 수 있나(메뉴 수정 권한) */
  editable: boolean;
  /** 켜고 끌 수 있나(«전체 관리» 만 — guard_menus) */
  toggleable: boolean;
  /** 낭독기의 무리 이름(«관리자 대메뉴») */
  caption: string;
}) => {
  const router = useRouter();
  const { pending, run } = useAdminAction();
  const [ids, setIds] = useOptimistic(tops.map(t => t.row.id));
  const [active, setActive] = useOptimistic(
    Object.fromEntries(tops.map(t => [t.row.id, t.row.isActive])) as Record<string, boolean>
  );
  const byId = new Map(tops.map(t => [t.row.id, t]));
  const ordered = ids.flatMap(id => byId.get(id) ?? []);

  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= ids.length) return;
    const next = reorder(ids, from, to);
    run(
      async () => {
        setIds(next);
        return reorderMenus({ ids: next });
      },
      result => {
        if (!result.ok) router.refresh();
      }
    );
  };
  const toggle = (row: SortableRow, on: boolean) =>
    run(
      async () => {
        setActive(prev => ({ ...prev, [row.id]: on }));
        return updateMenu({ id: row.id, updatedAt: row.updatedAt, label: row.label, isActive: on });
      },
      result => {
        if (!result.ok) router.refresh();
      }
    );

  return (
    <SortableArea
      ids={ids}
      nameOf={id => nameOf(byId.get(id)?.row ?? ({} as SortableRow))}
      onMove={move}
      disabled={!editable || pending}
    >
      <ol aria-label={caption} className="m-0 flex list-none flex-col gap-4 p-0">
        {ordered.map((top, i) => {
          const name = nameOf(top.row);
          const on = active[top.row.id] ?? top.row.isActive;
          return (
            <SortableItem key={top.row.id} id={top.row.id} className="bg-card rounded-xl border">
              <div className={cn('flex items-center gap-1 p-3', !on && 'opacity-60')}>
                <SortHandle label={`${name} 순서 옮기기`} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`${name} 위로`}
                  disabled={!editable || i === 0}
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowUpIcon />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`${name} 아래로`}
                  disabled={!editable || i === ordered.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDownIcon />
                </Button>
                <span className="ml-1 flex-1 font-semibold">{name}</span>
                {top.row.locked ? (
                  <Badge variant="neutral">
                    <LockIcon aria-hidden />
                    항상 켜짐
                  </Badge>
                ) : (
                  <Switch
                    checked={on}
                    disabled={!toggleable || pending}
                    aria-label={`${name} 사용`}
                    onCheckedChange={next => toggle(top.row, next)}
                  />
                )}
              </div>
              {top.children.length > 0 && (
                // 대메뉴가 꺼져 있으면 하위는 흐리게 · 잠금(켜도 홈페이지 · 왼쪽 메뉴에 보이지 않는다)
                <div className={cn('border-t py-3 pr-3 pl-10', !on && 'opacity-50')}>
                  <SortableRows
                    kind="menus"
                    caption={`${name} 메뉴`}
                    rows={top.children}
                    hiddenIds={top.hiddenIds}
                    editable={editable && on}
                    toggleable={toggleable && on}
                    nameEditable={false}
                    headless
                  />
                  {top.addHref && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3"
                      nativeButton={false}
                      render={<IntentLink href={top.addHref} />}
                    >
                      <PlusIcon data-icon="inline-start" />
                      분류 더하기
                    </Button>
                  )}
                </div>
              )}
            </SortableItem>
          );
        })}
      </ol>
    </SortableArea>
  );
};
