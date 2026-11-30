'use client';

import { RequiredMark } from '@/domains/admin/components/features/AdminForm';
import {
  MAX_WORSHIP_ROWS,
  WORSHIP_DAY_CODES,
  type WorshipRowInput,
  worshipRowErrors,
} from '@/domains/admin/lib/input/worshipInput';
import { WORSHIP_DAY_LABEL } from '@/domains/home/api/worshipSchedule';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/components/ui/button';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
  FieldLegend,
} from '@/shared/components/ui/field';
import { Input } from '@/shared/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { PlusIcon, XIcon } from 'lucide-react';

/** 화면의 한 줄 — key 는 줄을 가르는 값(저장하지 않는다) */
export type WorshipEditorRow = WorshipRowInput & { key: string };

const DAYS = WORSHIP_DAY_CODES.map(value => ({ value, label: WORSHIP_DAY_LABEL[value] }));

export const newWorshipRow = (name = ''): WorshipEditorRow => ({
  key: `new-${crypto.randomUUID()}`,
  id: null,
  day: 'SUNDAY',
  name,
  startsAt: '',
  place: '',
  note: '',
});

/**
 * 예배 줄 고치기(2026-11-30 시안) — 요일 · 예배 이름 · 시각 · 장소 · 비고, 더하기 · 빼기. 순서는 손으로 바꾸지 않는다 — 공개 표가
 * 요일마다 시각 순으로 저절로 놓는다. 넓은 화면(table)은 칸 이름을 맨 위 한 줄에만 보이고, 줄마다는 낭독기에만 남긴다.
 * 좁은 자리(compact — 부서 수정 화면)는 줄마다 칸 이름을 보인다. 값은 부르는 쪽이 쥔다(저장도 부르는 쪽).
 */
export const WorshipRowsEditor = ({
  idPrefix,
  caption,
  rows,
  onChange,
  showErrors,
  disabled,
  layout = 'table',
  newName,
}: {
  idPrefix: string;
  /** 낭독기의 무리 이름(«장년 예배», «청년부 예배») */
  caption: string;
  rows: WorshipEditorRow[];
  onChange: (rows: WorshipEditorRow[]) => void;
  /** 저장을 눌러 본 뒤 — 칸 아래에 오류를 단다 */
  showErrors: boolean;
  disabled?: boolean;
  layout?: 'table' | 'compact';
  /** [예배 더하기] 로 생긴 줄의 처음 이름(부서 화면 — 부서 이름) */
  newName?: string;
}) => {
  const table = layout === 'table';
  const set = (i: number, k: keyof WorshipRowInput) => (v: string) =>
    onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const rowLabel = cn(table && 'lg:sr-only');
  const cols = 'lg:grid-cols-[7rem_minmax(0,1fr)_8.5rem_minmax(0,1fr)_7rem_auto]';

  return (
    <FieldGroup className={cn(table ? 'gap-0' : 'gap-3')}>
      {table && rows.length > 0 && (
        <div
          aria-hidden
          className={cn(
            'text-muted-foreground hidden gap-3 border-b px-1 pb-2 text-xs font-medium lg:grid',
            cols
          )}
        >
          <span>요일</span>
          <span>예배 이름</span>
          <span>시각</span>
          <span>장소</span>
          <span>비고</span>
          <span className="w-9" />
        </div>
      )}
      {rows.map((r, i) => {
        const errors = showErrors ? worshipRowErrors(r) : {};
        const id = (k: string) => `${idPrefix}-${r.key}-${k}`;
        const label = r.name.trim() || `${i + 1}번째 예배`;
        return (
          <FieldSet
            key={r.key}
            className={cn(
              'grid gap-3',
              table
                ? cn('border-b px-1 py-3 lg:items-start', cols)
                : 'grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] rounded-lg border p-3'
            )}
          >
            {/* 칸 이름(요일 · 시각 …)이 줄마다 같다 — 낭독기가 몇 번째 예배의 칸인지 알게 */}
            <FieldLegend variant="label" className="sr-only">
              {caption} {i + 1}번째
            </FieldLegend>
            <Field
              data-invalid={!!errors.day || undefined}
              className={cn(!table && 'col-start-1 row-start-1')}
            >
              <FieldLabel htmlFor={id('day')} className={rowLabel}>
                요일 <RequiredMark />
              </FieldLabel>
              <Select
                items={DAYS}
                value={r.day}
                disabled={disabled}
                onValueChange={next => next && set(i, 'day')(String(next))}
              >
                <SelectTrigger id={id('day')} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false} align="start">
                  <SelectGroup>
                    {DAYS.map(d => (
                      <SelectItem key={d.value} value={d.value}>
                        {d.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {errors.day && <FieldError>{errors.day}</FieldError>}
            </Field>
            <Field
              data-invalid={!!errors.name || undefined}
              className={cn(!table && 'col-start-1 row-start-2')}
            >
              <FieldLabel htmlFor={id('name')} className={rowLabel}>
                예배 이름 <RequiredMark />
              </FieldLabel>
              <Input
                id={id('name')}
                value={r.name}
                maxLength={30}
                disabled={disabled}
                aria-invalid={!!errors.name || undefined}
                onChange={e => set(i, 'name')(e.target.value)}
              />
              {errors.name && <FieldError>{errors.name}</FieldError>}
            </Field>
            <Field
              data-invalid={!!errors.startsAt || undefined}
              className={cn(!table && 'col-start-2 row-start-1')}
            >
              <FieldLabel htmlFor={id('time')} className={rowLabel}>
                시각 <RequiredMark />
              </FieldLabel>
              <Input
                id={id('time')}
                type="time"
                value={r.startsAt}
                disabled={disabled}
                aria-invalid={!!errors.startsAt || undefined}
                onChange={e => set(i, 'startsAt')(e.target.value)}
              />
              {errors.startsAt && <FieldError>{errors.startsAt}</FieldError>}
            </Field>
            <Field
              data-invalid={!!errors.place || undefined}
              className={cn(!table && 'col-start-2 row-start-2')}
            >
              <FieldLabel htmlFor={id('place')} className={rowLabel}>
                장소 <RequiredMark />
              </FieldLabel>
              <Input
                id={id('place')}
                value={r.place}
                maxLength={50}
                disabled={disabled}
                aria-invalid={!!errors.place || undefined}
                onChange={e => set(i, 'place')(e.target.value)}
              />
              {errors.place && <FieldError>{errors.place}</FieldError>}
            </Field>
            <Field
              data-invalid={!!errors.note || undefined}
              className={cn(!table && 'col-start-1 row-start-3')}
            >
              <FieldLabel htmlFor={id('note')} className={rowLabel}>
                비고
              </FieldLabel>
              <Input
                id={id('note')}
                value={r.note}
                maxLength={30}
                disabled={disabled}
                aria-invalid={!!errors.note || undefined}
                onChange={e => set(i, 'note')(e.target.value)}
              />
              {errors.note && <FieldError>{errors.note}</FieldError>}
            </Field>
            <Button
              type="button"
              size="icon"
              variant="destructive"
              className={cn(!table && 'col-start-3 row-start-1 self-end')}
              aria-label={`${label} 빼기`}
              disabled={disabled}
              onClick={() => onChange(rows.filter((_, j) => j !== i))}
            >
              <XIcon />
            </Button>
          </FieldSet>
        );
      })}
      {rows.length < MAX_WORSHIP_ROWS && (
        <Button
          type="button"
          variant="outline"
          className={cn('self-start', table && rows.length > 0 && 'mt-3')}
          disabled={disabled}
          onClick={() => onChange([...rows, newWorshipRow(newName)])}
        >
          <PlusIcon data-icon="inline-start" />
          예배 더하기
        </Button>
      )}
    </FieldGroup>
  );
};
