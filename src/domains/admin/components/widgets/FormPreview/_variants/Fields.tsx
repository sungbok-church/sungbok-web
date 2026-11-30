'use client';

// 시안 공통 칸 — 실제 폼이 쓰는(또는 쓸) 부품 모양을 흉내 낸다. 저장하지 않는다(시안 전용, 확정 뒤 폴더째 지운다).
//   · SelectField — 공통코드 · 고정 목록에서 고르기(직분 · 분류 · 묶음 · 요일)
//   · DateField — 스타터(next-shadcn-dashboard-starter)의 date-picker-field 와 같은 Popover + Calendar
//   · PdfField — 실제 FileListField 모양(파일 줄 + 점선 «파일 고르기»). 고른 파일은 이름만 바꾼다
//   · YoutubeField — 주소를 넣으면 유튜브 썸네일(공개 화면이 쓰는 것과 같은 그림)을 곁에 보인다
//   · WorshipRows — 예배 요일 · 시간 · 장소 줄(부서 화면 · 예배 시간표 화면이 같은 값을 고친다)
import { RequiredMark } from '@/domains/admin/components/features/AdminForm';
import { youthPoster } from '@/domains/home/components/widgets/RecentSermons/youthEmbed';
import { parseYoutubeVideoId } from '@/domains/resources/api/resourceInput';
import { YoutubeThumb } from '@/shared/components/features/YoutubeThumb';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Calendar } from '@/shared/components/ui/calendar';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/shared/components/ui/field';
import { Input } from '@/shared/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { cn } from '@/shared/lib/utils';
import { format, parseISO } from 'date-fns';
import { ko } from 'date-fns/locale';
import { CalendarIcon, FileTextIcon, PlusIcon, XIcon } from 'lucide-react';
import { type ReactNode, useRef, useState } from 'react';

import { WORSHIP_DAYS, type WorshipRow } from './data';

type Option = { value: string; label: string };
const toOptions = (list: readonly (string | Option)[]): Option[] =>
  list.map(v => (typeof v === 'string' ? { value: v, label: v } : v));

export const SelectField = ({
  id,
  label,
  options,
  defaultValue,
  required,
  placeholder,
  className,
  hideLabel,
  onValueChange,
  description,
  action,
}: {
  id: string;
  label: string;
  /** 글자만 주면 값 = 글자. 목록을 고칠 수 있는 칸은 {value(내부 번호), label} */
  options: readonly (string | Option)[];
  /** 칸 아래 단추(목록 편집 등) */
  action?: ReactNode;
  defaultValue: string;
  required?: boolean;
  placeholder?: string;
  className?: string;
  hideLabel?: boolean;
  onValueChange?: (v: string) => void;
  description?: string;
}) => {
  const items = toOptions(options);
  const [value, setValue] = useState<string | null>(defaultValue || null);
  return (
    <Field className={className}>
      <FieldLabel htmlFor={id} className={cn(hideLabel && 'sr-only')}>
        {label}
        {required && <RequiredMark />}
      </FieldLabel>
      <Select
        items={items}
        value={value}
        onValueChange={next => {
          setValue(next ? String(next) : null);
          if (next) onValueChange?.(String(next));
        }}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder={placeholder ?? label} />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} align="start">
          <SelectGroup>
            {items.map(o => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {description && <FieldDescription>{description}</FieldDescription>}
      {action && <div className="flex">{action}</div>}
    </Field>
  );
};

/** 'YYYY-MM-DD' 를 주고받는다(DB 의 date 칸과 같은 모양) */
export const DateField = ({
  id,
  label,
  defaultValue,
  className,
  onValueChange,
  required,
  invalid,
  children,
}: {
  id: string;
  label: string;
  defaultValue: string;
  className?: string;
  onValueChange?: (v: string) => void;
  required?: boolean;
  invalid?: boolean;
  /** 칸 아래 안내 · 오류 */
  children?: ReactNode;
}) => {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const date = value ? parseISO(value) : undefined;
  return (
    <Field className={className} data-invalid={invalid || undefined}>
      <FieldLabel htmlFor={id}>
        {label}
        {required && <RequiredMark />}
      </FieldLabel>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              id={id}
              variant="outline"
              aria-invalid={invalid || undefined}
              className={cn('w-full justify-start font-normal', !date && 'text-muted-foreground')}
            />
          }
        >
          <CalendarIcon data-icon="inline-start" />
          {date ? format(date, 'yyyy년 M월 d일 (EEE)', { locale: ko }) : '날짜 고르기'}
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            locale={ko}
            selected={date}
            defaultMonth={date}
            onSelect={d => {
              const next = d ? format(d, 'yyyy-MM-dd') : '';
              setValue(next);
              onValueChange?.(next);
              setOpen(false);
            }}
            autoFocus
          />
        </PopoverContent>
      </Popover>
      {children}
    </Field>
  );
};

export const PdfField = ({
  id,
  label,
  file,
  onChange,
}: {
  id: string;
  label: string;
  file: { name: string; size: string } | null;
  onChange?: (file: { name: string; size: string } | null) => void;
}) => {
  const [current, setCurrentState] = useState(file);
  const setCurrent = (f: { name: string; size: string } | null) => {
    setCurrentState(f);
    onChange?.(f);
  };
  const input = useRef<HTMLInputElement>(null);
  const labelId = `${id}-label`;
  return (
    <Field>
      <FieldLabel id={labelId} htmlFor={id}>
        {label}
      </FieldLabel>
      <div className="flex flex-col gap-2">
        {current && (
          <div className="flex items-center gap-2 rounded-md border p-2 pl-3 text-sm">
            <FileTextIcon />
            <span className="min-w-0 truncate">{current.name}</span>
            <span className="text-muted-foreground ml-auto shrink-0 tabular-nums">
              {current.size}
            </span>
            <Button
              type="button"
              size="icon-sm"
              variant="destructive"
              aria-label={`${current.name} 빼기`}
              onClick={() => setCurrent(null)}
            >
              <XIcon />
            </Button>
          </div>
        )}
        {!current && (
          <div className="flex items-center justify-center rounded-lg border border-dashed p-4">
            <Button
              id={id}
              type="button"
              variant="outline"
              aria-labelledby={`${labelId} ${id}`}
              onClick={() => input.current?.click()}
            >
              <PlusIcon data-icon="inline-start" />
              파일 고르기
            </Button>
            <input
              ref={input}
              type="file"
              accept="application/pdf,.hwp,.hwpx"
              aria-hidden
              className="sr-only"
              tabIndex={-1}
              onChange={e => {
                const f = e.target.files?.[0];
                if (f) setCurrent({ name: f.name, size: `${(f.size / 1024 / 1024).toFixed(1)}MB` });
                e.target.value = '';
              }}
            />
          </div>
        )}
      </div>
      <FieldDescription>PDF 를 올리면 쪽 그림을 저절로 만듭니다.</FieldDescription>
    </Field>
  );
};

export const YoutubeField = ({
  id,
  label,
  value,
  onChange,
  onFocus,
  required,
  description,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  onFocus?: () => void;
  required?: boolean;
  description?: string;
}) => {
  const videoId = parseYoutubeVideoId(value);
  return (
    <Field>
      <FieldLabel htmlFor={id}>
        {label}
        {required && <RequiredMark />}
      </FieldLabel>
      <div className="flex flex-col gap-2">
        <Input
          id={id}
          value={value}
          onChange={e => onChange(e.target.value)}
          onFocus={onFocus}
          aria-invalid={(value.trim() !== '' && !videoId) || undefined}
        />
        <div className="bg-muted relative aspect-video w-40 overflow-hidden rounded-md border">
          {videoId ? (
            <YoutubeThumb
              src={youthPoster(videoId)}
              alt="영상 썸네일"
              fill
              sizes="160px"
              className="object-cover"
            />
          ) : (
            <span className="text-muted-foreground absolute inset-0 flex items-center justify-center text-xs">
              {value.trim() ? '주소를 확인해 주세요' : '썸네일'}
            </span>
          )}
        </div>
      </div>
      {description && <FieldDescription>{description}</FieldDescription>}
    </Field>
  );
};

/** 예배 줄 — 요일(고르기) · 이름 · 시간 · 장소. 부서 화면에서는 이름을 감춘다(부서 이름이 곧 예배 이름) */
export const WorshipRows = ({
  idPrefix,
  rows: initial,
  showName,
  onFocus,
  onChange,
}: {
  idPrefix: string;
  rows: WorshipRow[];
  showName?: boolean;
  onFocus?: () => void;
  onChange?: (rows: WorshipRow[]) => void;
}) => {
  const [rows, setRows] = useState(initial);
  const update = (next: WorshipRow[]) => {
    setRows(next);
    onChange?.(next);
  };
  const set = (i: number, k: keyof WorshipRow) => (v: string) =>
    update(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  // 표 모양(예배 시간표 화면) — 넓으면 칸 이름을 맨 위 한 줄에만 보이고 줄마다는 낭독기에만 남긴다
  const rowLabel = cn(showName && 'sm:sr-only');
  return (
    <FieldGroup className={cn(showName ? 'gap-0' : 'gap-3')}>
      {showName && (
        <div
          aria-hidden
          className="text-muted-foreground hidden gap-3 border-b px-1 pb-2 text-xs font-medium sm:grid sm:grid-cols-[7rem_minmax(0,1fr)_8rem_minmax(0,1fr)_6rem_6rem_auto]"
        >
          <span>요일</span>
          <span>예배 이름</span>
          <span>시간</span>
          <span>장소</span>
          <span>비고</span>
          <span>담당 부서</span>
          <span className="w-9" />
        </div>
      )}
      {rows.map((r, i) => (
        <div
          key={r.key}
          className={cn(
            'grid items-end gap-3',
            showName
              ? 'border-b px-1 py-3 sm:grid-cols-[7rem_minmax(0,1fr)_8rem_minmax(0,1fr)_6rem_6rem_auto] sm:items-center'
              : 'grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] rounded-lg border p-3'
          )}
          onFocus={onFocus}
        >
          <WorshipDaySelect
            id={`${idPrefix}-${r.key}-day`}
            value={r.day}
            onChange={set(i, 'day')}
            labelClassName={rowLabel}
          />
          {showName && (
            <Field>
              <FieldLabel htmlFor={`${idPrefix}-${r.key}-name`} className={rowLabel}>
                예배 이름
                <RequiredMark />
              </FieldLabel>
              <Input
                id={`${idPrefix}-${r.key}-name`}
                value={r.name}
                onChange={e => set(i, 'name')(e.target.value)}
              />
            </Field>
          )}
          <Field>
            <FieldLabel htmlFor={`${idPrefix}-${r.key}-time`} className={rowLabel}>
              시간
              <RequiredMark />
            </FieldLabel>
            <Input
              id={`${idPrefix}-${r.key}-time`}
              value={r.time}
              placeholder="오전 11:30"
              onChange={e => set(i, 'time')(e.target.value)}
            />
          </Field>
          <Field className={cn(!showName && 'col-span-2 row-start-2')}>
            <FieldLabel htmlFor={`${idPrefix}-${r.key}-place`} className={rowLabel}>
              장소
              <RequiredMark />
            </FieldLabel>
            <Input
              id={`${idPrefix}-${r.key}-place`}
              value={r.place}
              onChange={e => set(i, 'place')(e.target.value)}
            />
          </Field>
          {showName && (
            <Field>
              <FieldLabel htmlFor={`${idPrefix}-${r.key}-note`} className={rowLabel}>
                비고
              </FieldLabel>
              <Input
                id={`${idPrefix}-${r.key}-note`}
                value={r.note ?? ''}
                onChange={e => set(i, 'note')(e.target.value)}
              />
            </Field>
          )}
          {showName && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground sm:sr-only">담당 부서</span>
              {r.dept ? (
                <Badge variant="secondary">{r.dept}</Badge>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </div>
          )}
          <Button
            type="button"
            size="icon"
            variant="destructive"
            className={cn(!showName && 'col-start-3 row-start-1')}
            aria-label={`${r.name || `${i + 1}번째`} 예배 빼기`}
            onClick={() => update(rows.filter((_, j) => j !== i))}
          >
            <XIcon />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className={cn('self-start', showName && 'mt-3')}
        onClick={() =>
          update([...rows, { key: `n${Date.now()}`, day: '주일', name: '', time: '', place: '' }])
        }
      >
        <PlusIcon data-icon="inline-start" />
        예배 더하기
      </Button>
    </FieldGroup>
  );
};

const WorshipDaySelect = ({
  id,
  value,
  onChange,
  labelClassName,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  labelClassName?: string;
}) => {
  const items = toOptions(WORSHIP_DAYS);
  return (
    <Field>
      <FieldLabel htmlFor={id} className={labelClassName}>
        요일
        <RequiredMark />
      </FieldLabel>
      <Select items={items} value={value} onValueChange={next => next && onChange(String(next))}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} align="start">
          <SelectGroup>
            {items.map(o => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  );
};
