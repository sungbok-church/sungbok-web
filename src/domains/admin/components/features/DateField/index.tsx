'use client';

import { RequiredMark } from '@/domains/admin/components/features/AdminForm';
import {
  calendarDateLabel,
  fromCalendarDate,
  toCalendarDate,
} from '@/domains/admin/lib/input/calendarDate';
import { Button } from '@/shared/components/ui/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/components/ui/field';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/components/ui/popover';
import { Spinner } from '@/shared/components/ui/spinner';
import { useOnHide } from '@/shared/lib/hooks/useOnHide';
import { cn } from '@/shared/lib/utils';
import { CalendarIcon } from 'lucide-react';
import { type ComponentProps, type ReactNode, useEffect, useState } from 'react';

/**
 * 날짜 고르기 — 누르면 달력(shadcn Calendar + Popover, 스타터의 date-picker-field 와 같은 짜임)이 열린다. 브라우저마다
 * 모양이 다른 기본 날짜 칸(type="date") 대신(2026-11-30 사용자). 값은 «YYYY-MM-DD» 글자(빈 글자 = 없음)로 주고받는다 —
 * 달력에 넘길 때만 Date 로(calendarDate). 한글 달력 · 낭독기 문장은 react-day-picker 의 ko.
 * 달력은 팝오버를 열 때 불러온다(KoCalendar) — 단추에 마우스를 올리거나 포커스가 가면 미리 받아 둔다.
 * next/dynamic(Suspense + lazy)을 쓰지 않는다: 받은 뒤에도 처음 그릴 때 한 번 멈춰 자리 표시가 보이고, React 는 한 번 보인 자리 표시를
 * 0.3초는 두어 미리 받아 두어도 달력이 0.3초 늦게 떴다(2026-12-08 점검). 받은 모듈을 들고 있다가 있으면 바로 그린다.
 */
type CalendarModule = typeof import('./KoCalendar');
let calendar: CalendarModule | null = null;
let calendarLoading: Promise<CalendarModule> | null = null;
const loadCalendar = () =>
  (calendarLoading ??= import('./KoCalendar')
    .then(m => (calendar = m))
    .catch(e => {
      calendarLoading = null;
      throw e;
    }));

const KoCalendar = (props: ComponentProps<CalendarModule['default']>) => {
  const [loaded, setLoaded] = useState(calendar);
  useEffect(() => {
    if (loaded) return;
    let live = true;
    loadCalendar().then(
      m => {
        if (live) setLoaded(m);
      },
      () => {}
    );
    return () => {
      live = false;
    };
  }, [loaded]);
  if (!loaded)
    return (
      // 달력과 같은 크기의 자리(칸 28px × 7 + 여백 16 = 212px, 6주 달 높이) — 받는 사이 팝오버 크기가 바뀌지 않게
      <div className="flex h-[300px] w-[212px] items-center justify-center">
        <Spinner />
      </div>
    );
  const Calendar = loaded.default;
  return <Calendar {...props} />;
};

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
  const round = useOnHide(() => setOpen(false));
  const date = toCalendarDate(value);
  const before = min ? toCalendarDate(min) : undefined;
  const after = max ? toCalendarDate(max) : undefined;
  return (
    <Popover
      key={round}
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
            onPointerEnter={() => void loadCalendar().catch(() => {})}
            onFocus={() => void loadCalendar().catch(() => {})}
            className={cn('justify-start font-normal', !date && 'text-muted-foreground', className)}
          />
        }
      >
        <CalendarIcon data-icon="inline-start" />
        {date ? calendarDateLabel(value) : placeholder}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <KoCalendar
          mode="single"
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
