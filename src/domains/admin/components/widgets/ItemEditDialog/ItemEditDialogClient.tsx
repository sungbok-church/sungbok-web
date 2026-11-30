'use client';

import { ItemCreateForm } from '@/domains/admin/components/widgets/ItemGroups/ItemCreateForm';
import type { ItemKind } from '@/domains/admin/components/widgets/ItemGroups/itemKinds';
import { type SortableRow, SortableRows } from '@/domains/admin/components/widgets/SortableRows';
import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/components/ui/dialog';
import { Empty, EmptyHeader, EmptyTitle } from '@/shared/components/ui/empty';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { Settings2Icon } from 'lucide-react';

type Group = { key: string; name: string; rows: SortableRow[] };

/** [○○ 편집] 창 — 새 이름 더하기 · 이름 · 순서(끌기 + 화살표) · 숨기기(사용 끄기) · 한 번도 안 쓴 줄 지우기. 바로 저장된다 */
export const ItemEditDialogClient = ({
  kind,
  title,
  noun,
  groups,
  canCreate,
  editable,
  canDelete,
}: {
  kind: ItemKind;
  title: string;
  noun: string;
  groups: Group[];
  canCreate: boolean;
  editable: boolean;
  canDelete: boolean;
}) => {
  // 창은 목록 도구 막대(검색 폼) 안에서 열린다 — portal 이어도 React 의 제출 이벤트는 나무를 따라 바깥 폼까지 올라가
  // 검색이 실행된다. 창 안의 제출(«더하기»)은 여기서 멈춘다
  const body = (g: Group) => (
    <div className="flex flex-col gap-4" onSubmit={e => e.stopPropagation()}>
      {canCreate && <ItemCreateForm kind={kind} groupKey={g.key} autoValue />}
      <SortableRows
        kind={kind}
        caption={`${g.name} ${noun}`}
        editable={editable}
        deleteColumn={canDelete}
        rows={g.rows}
        empty={
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>아직 {noun}가 없습니다</EmptyTitle>
            </EmptyHeader>
          </Empty>
        }
      />
    </div>
  );
  return (
    <Dialog>
      <DialogTrigger render={<Button type="button" variant="outline" />}>
        <Settings2Icon data-icon="inline-start" />
        {title}
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {groups.length > 1 ? (
          <Tabs defaultValue={groups[0].key}>
            <TabsList>
              {groups.map(g => (
                <TabsTrigger key={g.key} value={g.key}>
                  {g.name}
                </TabsTrigger>
              ))}
            </TabsList>
            {groups.map(g => (
              <TabsContent key={g.key} value={g.key}>
                {body(g)}
              </TabsContent>
            ))}
          </Tabs>
        ) : (
          groups[0] && body(groups[0])
        )}
      </DialogContent>
    </Dialog>
  );
};
