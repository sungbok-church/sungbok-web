'use client';

import { RequiredMark } from '@/domains/admin/components/features/AdminForm';
import {
  calendarDateLabel,
  fromCalendarDate,
  toCalendarDate,
} from '@/domains/admin/lib/input/calendarDate';
import { Button } from '@/shared/components/ui/button';
import { Calendar } from '@/shared/components/ui/calendar';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/components/ui/field';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/components/ui/popover';
import { cn } from '@/shared/lib/utils';
import { CalendarIcon } from 'lucide-react';
import { type ComponentProps, type ReactNode, useState } from 'react';
import { ko } from 'react-day-picker/locale';

/**
 * 날짜 고르기 — 누르면 달력(shadcn Calendar + Popover, 스타터의 date-picker-field 와 같은 짜임)이 열린다. 브라우저마다
 * 모양이 다른 기본 날짜 칸(type="date") 대신(2026-11-30 사용자). 값은 «YYYY-MM-DD» 글자(빈 글자 = 없음)로 주고받는다 —
 * 달력에 넘길 때만 Date 로(calendarDate). 한글 달력 · 낭독기 문장은 react-day-picker 의 ko.
 */
export const DatePicker = ({
  id,
  value,
  onChange,
  onBlur,
  invalid,
  disabled,
  placeholder = '날짜 고르기',
  className,
  min,
  max,
  'aria-label': ariaLabel,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  /** 이 날보다 앞은 고를 수 없다(«YYYY-MM-DD») — 기간의 끝일 */
  min?: string;
  /** 이 날보다 뒤는 고를 수 없다 — 기간의 시작일 */
  max?: string;
  'aria-label'?: string;
}) => {
  const [open, setOpen] = useState(false);
  const date = toCalendarDate(value);
  const before = min ? toCalendarDate(min) : undefined;
  const after = max ? toCalendarDate(max) : undefined;
  return (
    <Popover
      open={open}
      onOpenChange={next => {
        setOpen(next);
        if (!next) onBlur?.();
      }}
    >
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            aria-invalid={invalid || undefined}
            aria-label={ariaLabel}
            className={cn('justify-start font-normal', !date && 'text-muted-foreground', className)}
          />
        }
      >
        <CalendarIcon data-icon="inline-start" />
        {date ? calendarDateLabel(value) : placeholder}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          locale={ko}
          selected={date}
          defaultMonth={date ?? before ?? after}
          disabled={[...(before ? [{ before }] : []), ...(after ? [{ after }] : [])]}
          onSelect={d => {
            onChange(d ? fromCalendarDate(d) : '');
            setOpen(false);
          }}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
};

type DateFieldApi = {
  state: {
    value: string;
    meta: { isValid: boolean; errors: ComponentProps<typeof FieldError>['errors'] };
  };
  handleChange: (value: string) => void;
  handleBlur: () => void;
};

/** 폼의 날짜 칸 — TextField 와 같은 모양(칸 이름 · 필수 표시 · 안내 · 오류) */
export const DateField = ({
  field,
  id,
  label,
  required,
  description,
  className,
  disabled,
}: {
  field: DateFieldApi;
  id: string;
  label: ReactNode;
  required?: boolean;
  description?: ReactNode;
  className?: string;
  disabled?: boolean;
}) => {
  const invalid = !field.state.meta.isValid || undefined;
  return (
    <Field data-invalid={invalid} data-disabled={disabled || undefined} className={className}>
      <FieldLabel htmlFor={id}>
        {label}
        {required && (
          <>
            {' '}
            <RequiredMark />
          </>
        )}
      </FieldLabel>
      <DatePicker
        id={id}
        value={field.state.value}
        onChange={field.handleChange}
        onBlur={field.handleBlur}
        invalid={invalid}
        disabled={disabled}
        className="w-full"
      />
      {description && <FieldDescription>{description}</FieldDescription>}
      <FieldError errors={field.state.meta.errors} />
    </Field>
  );
};
