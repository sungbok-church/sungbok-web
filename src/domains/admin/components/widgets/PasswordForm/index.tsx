'use client';

import { changePassword } from '@/domains/admin/api/actions/passwordActions';
import {
  type PasswordInput as PasswordValues,
  passwordInputSchema,
} from '@/domains/admin/lib/input/passwordInput';
import {
  applyServerErrors,
  clearAllSubmitErrors,
  serverFieldError,
} from '@/domains/admin/components/features/AdminForm';
import { PasswordInput } from '@/domains/admin/components/features/PasswordInput';
import { Alert, AlertDescription } from '@/shared/components/ui/alert';
import { Button } from '@/shared/components/ui/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/shared/components/ui/field';
import { Spinner } from '@/shared/components/ui/spinner';
import { ADMIN_HOME, reloadTo } from '@/domains/admin/lib/authRedirect';
import { leaveFlash } from '@/domains/admin/lib/flashNotice';
import { useForm } from '@tanstack/react-form';
import { CircleAlertIcon } from 'lucide-react';
import { useLayoutEffect, useState } from 'react';

const FIELDS: { name: keyof PasswordValues; label: string; description?: string }[] = [
  // 규칙은 passwordInput.ts(8~72자)와 Supabase 의 same_password 거절(passwordActions.ts)을 그대로 적는다
  {
    name: 'password',
    label: '새 비밀번호',
    description: '8자 이상 72자 이하로, 지금 쓰는 비밀번호와 다르게 정해 주세요.',
  },
  { name: 'confirm', label: '새 비밀번호 확인' },
];

type Props = { forced: boolean; email?: string };

/**
 * 비밀번호 바꾸기 — 관리자 폼의 기본 모양(TanStack Form + 같은 zod 스키마를 화면 · 서버가 함께 쓴다, ADR 0017).
 * 비밀번호 폼이라 쓰던 내용을 보관하지 않는다(설계 6.10). 칸은 보기 · 숨기기와 Caps Lock 안내가 붙은 PasswordInput.
 * 바꾸면 대시보드를 통째로 새로 받는다(reloadTo) — 로그인 세션이 바뀐 뒤라 지나온 화면 · 입력값을 남기지 않는다.
 * 새로 받으면 알림 상자도 새로 그려지므로 «비밀번호를 변경하였습니다» 알림은 남겨 두고(leaveFlash) 대시보드가 띄운다(FlashNotice).
 * 다른 화면으로 가면 Next 가 이 화면을 숨겨 둔다(입력값 · 보기 상태 그대로 — Activity). 숨길 때 폼을 새로 만든다
 * (Next 안내 «Preserving UI state»).
 */
export const PasswordForm = (props: Props) => {
  const [round, setRound] = useState(0);
  useLayoutEffect(() => () => setRound(r => r + 1), []);
  return <PasswordFields key={round} {...props} />;
};

const PasswordFields = ({ forced, email }: Props) => {
  const [error, setError] = useState<string | null>(null);
  // 바꾼 뒤 새 페이지가 올 때까지 단추는 기다리는 모양 그대로(다시 눌러 «지금과 같은 비밀번호» 로 막히지 않게)
  const [leaving, setLeaving] = useState(false);
  const form = useForm({
    defaultValues: { password: '', confirm: '' } as PasswordValues,
    validators: { onSubmit: passwordInputSchema },
    onSubmit: async ({ value }) => {
      setError(null);
      const result = await changePassword(value);
      if (!result.ok) {
        setError(result.error.message);
        applyServerErrors(result, serverFieldError(form)); // 어느 칸이 틀렸는지(«지금 비밀번호와 다른…» 등)
        return;
      }
      setLeaving(true);
      leaveFlash(window.sessionStorage, result.message ?? '비밀번호를 변경하였습니다.');
      reloadTo(ADMIN_HOME);
    },
  });

  return (
    <form
      noValidate
      onSubmit={e => {
        e.preventDefault();
        clearAllSubmitErrors(form);
        void form.handleSubmit();
      }}
    >
      {/* 비밀번호 관리자가 새 비밀번호를 어느 계정에 저장할지 알게 하는 숨은 칸(Chrome 권장 — 보내지 않는다) */}
      {email && <input type="email" autoComplete="username" value={email} readOnly hidden />}
      <FieldGroup>
        {forced && (
          <Alert>
            <CircleAlertIcon aria-hidden />
            <AlertDescription>
              처음 로그인했거나 비밀번호가 초기화됐습니다. 새 비밀번호를 정해 주세요.
            </AlertDescription>
          </Alert>
        )}
        {error && (
          <Alert variant="destructive">
            <CircleAlertIcon aria-hidden />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {FIELDS.map(({ name, label, description }) => (
          <form.Field key={name} name={name}>
            {field => {
              const invalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={invalid || undefined}>
                  <FieldLabel htmlFor={`password-${name}`}>{label}</FieldLabel>
                  <PasswordInput
                    id={`password-${name}`}
                    name={name}
                    autoComplete="new-password"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={e => field.handleChange(e.target.value)}
                    aria-invalid={invalid || undefined}
                  />
                  {description && <FieldDescription>{description}</FieldDescription>}
                  <FieldError errors={field.state.meta.errors} />
                </Field>
              );
            }}
          </form.Field>
        ))}
        <form.Subscribe selector={s => s.isSubmitting}>
          {submitting => (
            <Button type="submit" disabled={submitting || leaving}>
              {(submitting || leaving) && <Spinner data-icon="inline-start" />}
              {submitting || leaving ? '변경하는 중…' : '비밀번호 변경'}
            </Button>
          )}
        </form.Subscribe>
      </FieldGroup>
    </form>
  );
};
