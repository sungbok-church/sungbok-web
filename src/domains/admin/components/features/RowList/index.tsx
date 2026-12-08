'use client';

import {
  SortableArea,
  SortableItem,
  SortHandle,
} from '@/domains/admin/components/features/SortableArea';
import { Button } from '@/shared/components/ui/button';
import { FieldGroup, FieldLegend, FieldSet } from '@/shared/components/ui/field';
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, XIcon } from 'lucide-react';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

import { objectJosa } from '@/shared/lib/josa';

/**
 * 줄 목록(새가족 안내의 등록 절차 · 과정, 섬기는 이들, 양육·훈련의 과정) — 줄마다 번호 · 끌어 옮기기 · 위 · 아래 · 빼기, 아래에 [더하기]. 옮기거나 뺀 뒤에는 포커스를
 * 이웃 단추로 옮기고(누른 단추가 꺼지거나 사라져 화면 맨 위로 빠지지 않게) 결과를 낭독기에 알린다(다음세대 담당자와 같다).
 */
export const RowList = <T extends { key: string }>({
  rows,
  nameOf,
  noun,
  labelOf = i => String(i + 1),
  firstFieldId,
  idPrefix,
  addLabel,
  max,
  allowEmpty = false,
  disabled,
  onMove,
  onRemove,
  onAdd,
  error,
  children,
}: {
  rows: T[];
  /** 끌어 옮길 때 낭독기가 부르는 줄 이름(비면 «N번째 …») */
  nameOf: (row: T) => string;
  /** «단계» · «주» — 단추 이름(«2번째 단계 위로») */
  noun: string;
  /** 줄 머리의 번호(«1» · «1주») — 공개 화면과 같은 이름 */
  labelOf?: (index: number) => string;
  /** 줄의 첫 칸 id — 더한 뒤 그리로 포커스 */
  firstFieldId: (key: string) => string;
  idPrefix: string;
  addLabel: string;
  /** 줄 수 한도 — 다 차면 [더하기] 를 숨긴다 */
  max: number;
  /** 마지막 한 줄도 뺄 수 있는가(기본은 한 줄은 남긴다) */
  allowEmpty?: boolean;
  disabled: boolean;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
  onAdd: () => void;
  error: ReactNode;
  /** 한 줄의 칸 */
  children: (row: T, index: number) => ReactNode;
}) => {
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const focusNext = useRef<string | null>(null);
  const [note, setNote] = useState({ text: '', seq: 0 });
  const refOf = (key: string) => (el: HTMLButtonElement | null) => {
    if (el) buttons.current.set(key, el);
    else buttons.current.delete(key);
  };
  useLayoutEffect(() => {
    const key = focusNext.current;
    if (!key) return;
    focusNext.current = null;
    // 더한 뒤 — 새 줄의 첫 칸으로(12줄째면 [더하기] 가 사라져 포커스가 화면 맨 위로 빠지지 않게)
    const target =
      key === 'added'
        ? document.getElementById(firstFieldId(rows[rows.length - 1].key))
        : key === 'add'
          ? document.getElementById(`${idPrefix}-add`)
          : buttons.current.get(key);
    target?.focus();
  }, [rows, idPrefix, firstFieldId]);
  const say = (text: string) => setNote(n => ({ text, seq: n.seq + 1 }));
  const last = rows.length - 1;

  return (
    <FieldGroup>
      <SortableArea
        ids={rows.map(r => r.key)}
        nameOf={key => {
          const at = rows.findIndex(r => r.key === key);
          return (rows[at] && nameOf(rows[at])) || `${at + 1}번째 ${noun}`;
        }}
        onMove={(i, j) => {
          focusNext.current = `${rows[i].key}:grip`;
          onMove(i, j);
        }}
        disabled={disabled}
      >
        {rows.map((row, i) => (
          <SortableItem key={row.key} id={row.key} as="div">
            <FieldSet className="bg-card rounded-lg border p-4">
              {/* 칸 이름이 줄마다 같다 — 낭독기가 몇 번째 줄의 칸인지 알게 */}
              <FieldLegend variant="label" className="sr-only">
                {i + 1}번째 {noun}
              </FieldLegend>
              <div className="flex items-center justify-between gap-2">
                <span aria-hidden className="text-sm font-medium tabular-nums">
                  {labelOf(i)}
                </span>
                <div className="flex gap-1">
                  <SortHandle
                    label={`${i + 1}번째 ${noun} 순서 옮기기`}
                    buttonRef={refOf(`${row.key}:grip`)}
                  />
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`${i + 1}번째 ${noun} 위로`}
                    disabled={i === 0 || disabled}
                    ref={refOf(`${row.key}:up`)}
                    onClick={() => {
                      focusNext.current = `${row.key}:${i - 1 === 0 ? 'down' : 'up'}`;
                      say(`${i + 1}번째 ${noun}${objectJosa(noun)} ${i}번째로`);
                      onMove(i, i - 1);
                    }}
                  >
                    <ArrowUpIcon />
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`${i + 1}번째 ${noun} 아래로`}
                    disabled={i === last || disabled}
                    ref={refOf(`${row.key}:down`)}
                    onClick={() => {
                      focusNext.current = `${row.key}:${i + 1 === last ? 'up' : 'down'}`;
                      say(`${i + 1}번째 ${noun}${objectJosa(noun)} ${i + 2}번째로`);
                      onMove(i, i + 1);
                    }}
                  >
                    <ArrowDownIcon />
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="destructive"
                    aria-label={`${i + 1}번째 ${noun} 빼기`}
                    // 한 줄은 남긴다(공개 창이 비지 않게 — 저장도 한 줄 이상)
                    disabled={(!allowEmpty && rows.length === 1) || disabled}
                    ref={refOf(`${row.key}:remove`)}
                    onClick={() => {
                      const rest = rows.filter((_, k) => k !== i);
                      const next = rest[Math.min(i, rest.length - 1)];
                      focusNext.current = next && rest.length > 1 ? `${next.key}:remove` : 'add';
                      say(`${i + 1}번째 ${noun}${objectJosa(noun)} 뺐습니다`);
                      onRemove(i);
                    }}
                  >
                    <XIcon />
                  </Button>
                </div>
              </div>
              {children(row, i)}
            </FieldSet>
          </SortableItem>
        ))}
      </SortableArea>
      {error}
      <p aria-live="polite" className="sr-only">
        <span key={note.seq}>{note.text}</span>
      </p>
      {rows.length < max && (
        <Button
          id={`${idPrefix}-add`}
          type="button"
          variant="outline"
          className="self-start"
          disabled={disabled}
          onClick={() => {
            focusNext.current = 'added';
            onAdd();
          }}
        >
          <PlusIcon data-icon="inline-start" />
          {addLabel}
        </Button>
      )}
    </FieldGroup>
  );
};
