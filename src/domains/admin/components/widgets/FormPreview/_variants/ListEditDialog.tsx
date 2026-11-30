'use client';

// 시안 — 고르는 목록(직분 · 묶음 · 분류)을 쓰는 자리에서 고치는 창. «분류 관리» · «코드 관리» 메뉴를 대신한다.
// 줄마다: 순서(⠿ 손잡이 끌기 · 화살표) · 이름 · 쓰는 글 수 · [숨기기] · (아무도 안 쓰면) 지우기. 영문 값 · 공개 주소 값은 보이지 않는다(저장할 때
// 저절로 정한다 — 분류는 이름을 로마자로 한 번). 저장하지 않는다(시안).
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/components/ui/dialog';
import { FieldError } from '@/shared/components/ui/field';
import { Input } from '@/shared/components/ui/input';
import { cn } from '@/shared/lib/utils';
import { PlusIcon, Settings2Icon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';

import { SortableList } from './Sortable';

export type ListItem = {
  key: string;
  label: string;
  active: boolean;
  /** 이 항목을 고른 곳의 수 — 0 이면 지울 수 있다 */
  used: number;
  /** 공개 주소 값(분류만) — 화면에 보이지 않는다 */
  slug?: string;
};

export const ListEditDialog = ({
  noun,
  usedUnit,
  items,
  onSave,
}: {
  /** 직분 · 묶음 · 분류 */
  noun: string;
  /** «3명» · «12개» 의 단위 */
  usedUnit: string;
  items: ListItem[];
  onSave: (items: ListItem[]) => void;
  /** (예전 칸 — 이제 주소 값은 보이지 않는다) */
  showSlug?: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(items);
  const [name, setName] = useState('');
  const names = draft.map(d => d.label.trim());
  const dupNew = name.trim() !== '' && names.includes(name.trim());
  const dupRow = (i: number) =>
    draft[i].label.trim() !== '' && names.indexOf(draft[i].label.trim()) !== i;
  const invalid = draft.some((d, i) => !d.label.trim() || dupRow(i));

  const update = (i: number, patch: Partial<ListItem>) =>
    setDraft(prev => prev.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const add = () => {
    if (!name.trim() || dupNew) return;
    setDraft(prev => [
      ...prev,
      { key: `n${Date.now()}`, label: name.trim(), active: true, used: 0 },
    ]);
    setName('');
  };

  return (
    <Dialog
      open={open}
      onOpenChange={o => {
        setOpen(o);
        if (o) setDraft(items);
      }}
    >
      <DialogTrigger render={<Button type="button" variant="outline" size="sm" />}>
        <Settings2Icon data-icon="inline-start" />
        {noun} 편집
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{noun} 편집</DialogTitle>
        </DialogHeader>
        <div className="max-h-[55vh] overflow-y-auto">
          <SortableList
            items={draft}
            idOf={d => d.key}
            nameOf={d => d.label}
            onReorder={setDraft}
            className="flex flex-col gap-1"
          >
            {(d, i, handle) => (
              <div className="bg-background flex flex-col gap-1">
                <div className="flex items-center gap-1.5">
                  {handle}
                  <Input
                    aria-label={`${i + 1}번째 ${noun} 이름`}
                    value={d.label}
                    aria-invalid={dupRow(i) || !d.label.trim() || undefined}
                    onChange={e => update(i, { label: e.target.value })}
                    className={cn('min-w-0 flex-1', !d.active && 'text-muted-foreground')}
                  />
                  {!d.active && <Badge variant="secondary">숨김</Badge>}
                  <span className="text-muted-foreground w-10 shrink-0 text-right text-xs tabular-nums">
                    {d.used}
                    {usedUnit}
                  </span>
                  {d.used > 0 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="w-16 shrink-0"
                      onClick={() => update(i, { active: !d.active })}
                    >
                      {d.active ? '숨기기' : '보이기'}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      className="w-16 shrink-0"
                      aria-label={`${d.label} 지우기`}
                      onClick={() => setDraft(prev => prev.filter((_, j) => j !== i))}
                    >
                      <Trash2Icon />
                    </Button>
                  )}
                </div>
                {dupRow(i) && <FieldError className="pl-10">이미 있는 이름입니다.</FieldError>}
              </div>
            )}
          </SortableList>
        </div>
        <div className="flex flex-col gap-1">
          <div className="flex gap-2">
            <Input
              aria-label={`새 ${noun} 이름`}
              value={name}
              placeholder={`새 ${noun} 이름`}
              aria-invalid={dupNew || undefined}
              onChange={e => setName(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  add();
                }
              }}
            />
            <Button type="button" variant="outline" onClick={add} disabled={!name.trim() || dupNew}>
              <PlusIcon data-icon="inline-start" />
              더하기
            </Button>
          </div>
          {dupNew && <FieldError>이미 있는 이름입니다.</FieldError>}
        </div>
        <p className="text-muted-foreground m-0 text-xs">
          이미 쓰고 있는 {noun}는 지울 수 없어 숨기기만 됩니다.
        </p>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            취소
          </Button>
          <Button
            type="button"
            disabled={invalid}
            onClick={() => {
              onSave(draft);
              setOpen(false);
            }}
          >
            저장
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
