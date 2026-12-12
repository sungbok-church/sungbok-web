'use client';

import { readDeletableItems } from '@/domains/admin/api/actions/itemActions';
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
import { subjectJosa } from '@/shared/lib/josa';
import { Settings2Icon } from 'lucide-react';
import { useOnHide } from '@/shared/lib/hooks/useOnHide';
import { useEffect, useMemo, useState } from 'react';

type Group = { key: string; name: string; rows: Omit<SortableRow, 'deletable'>[] };
const NONE: ReadonlySet<string> = new Set();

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
  const [open, setOpen] = useState(false);
  const round = useOnHide(() => setOpen(false));
  // 지울 수 있는 줄(DB 의 deletable) — 목록을 그릴 때마다 묻지 않고 창이 열릴 때 묻는다. 창 안에서 더하거나 지우면 줄 id 가
  // 바뀌므로 그때 다시 묻는다. groups 값 자체로 보지 않는다 — 묻는 요청(Server Action)이 끝날 때마다 화면이 새로 와 groups 가
  // 새 값이 되므로, 그걸로 다시 물으면 끝없이 묻는다(2026-12-08 로컬에서 확인). 답은 그 답을 물은 줄 id 에만 쓴다 — 새 줄 목록이
  // 오면 답이 올 때까지 [삭제] 를 숨긴다. [삭제] 칸은 너비가 정해져 있어 단추가 나중에 나타나도 줄이 움직이지 않는다
  const idsKey = groups.flatMap(g => g.rows.map(r => r.id)).join(',');
  const [answer, setAnswer] = useState<{ for: string; ids: ReadonlySet<string> } | null>(null);
  useEffect(() => {
    if (!open || !canDelete) return;
    let alive = true;
    const ids = idsKey ? idsKey.split(',') : [];
    void readDeletableItems({ kind, ids }).then(result => {
      if (alive && result.ok) setAnswer({ for: idsKey, ids: new Set(result.data) });
    });
    return () => {
      alive = false;
    };
  }, [open, canDelete, kind, idsKey]);
  const deletable = answer?.for === idsKey ? answer.ids : NONE;
  // 줄 목록은 줄이나 답이 바뀔 때만 새로 — SortableRows 가 «다시 읽은 줄 목록이 왔는가» 를 같은 값인지로 본다
  const rowsByGroup = useMemo(
    () =>
      new Map(
        groups.map(g => [g.key, g.rows.map(r => ({ ...r, deletable: deletable.has(r.id) }))])
      ),
    [groups, deletable]
  );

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
        rows={rowsByGroup.get(g.key) ?? []}
        empty={
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>{`아직 ${noun}${subjectJosa(noun)} 없습니다`}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        }
      />
    </div>
  );
  return (
    <Dialog key={round} open={open} onOpenChange={setOpen}>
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
