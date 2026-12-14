'use server';

import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { type AppError, appError } from '@/shared/api/result';
import { headers } from 'next/headers';

import { safeNextPath } from '../../lib/authRedirect';
import { loginInputSchema } from '../../lib/input/loginInput';
import {
  forgotInputSchema,
  PASSWORD_RESET_ENABLED,
  recoveryRedirectTo,
} from '../../lib/passwordReset';

// 관리자 로그인 · 비밀번호 찾기 Server Action(로그아웃은 route handler — app/admin/logout). 로그인은 Supabase Auth 의 이메일 + 비밀번호다(가입은 막혀 있다).

/**
 * error: 공용 오류(ADR 0022). email: 실패했을 때 적었던 이메일(폼이 비워지므로 다시 채워 준다 — 비밀번호는 돌려주지 않는다).
 * next: 로그인했다 — 폼이 이 주소를 페이지째 새로 받는다(authRedirect.reloadTo).
 */
export type LoginState = { error?: AppError; email?: string; next?: string };

const NOT_CONFIGURED = () =>
  appError('NOT_CONFIGURED', { detail: '관리자 로그인이 아직 설정되지 않았습니다.' });
const MISMATCH = () => appError('LOGIN_FAILED');
const UNREACHABLE = () =>
  appError('SERVICE_UNAVAILABLE', {
    detail: '로그인 서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.',
  });

const UNREACHABLE_MAIL = () =>
  appError('SERVICE_UNAVAILABLE', {
    detail: '메일을 보내지 못했습니다. 잠시 뒤 다시 시도해 주세요.',
  });

// Supabase 는 연결 실패(status 0)·서버 오류(5xx)·횟수 제한(429)을 던지지 않고 error 로 돌려준다.
// 이것들은 적은 값이 틀린 것이 아니다 — «맞지 않습니다» 로 알리면 맞게 적은 사람이 비밀번호 초기화를 요청한다.
const isServerTrouble = (error: { status?: number }) =>
  !error.status || error.status === 429 || error.status >= 500;

/**
 * 로그인 폼(`useActionState`)이 부른다. 성공하면 갈 곳 `next`(사이트 안 /admin 경로만)를 돌려주고, 실패하면 안내 문구를 돌려준다.
 * 넘겨 보내지 않는다 — 화면만 바꾸면 앞사람이 숨겨 둔 관리자 화면(오래 쉬어 로그아웃된 뒤 등)의 입력값이 다음 사람에게 보인다.
 * 폼이 `next` 를 페이지째 새로 받는다(authRedirect.reloadTo).
 * 거절됐을 때 이메일과 비밀번호 중 어느 쪽이 틀렸는지는 말하지 않는다(계정이 있는지 알려 주지 않는다).
 */
export const signIn = async (_prev: LoginState, formData: FormData): Promise<LoginState> => {
  const rawEmail = formData.get('email');
  const email = typeof rawEmail === 'string' ? rawEmail.trim() : '';
  const parsed = loginInputSchema.safeParse({ email, password: formData.get('password') });
  if (!parsed.success)
    return {
      error: appError('INVALID_INPUT', { detail: '이메일과 비밀번호를 입력해 주세요.' }),
      email,
    };
  if (!readSupabaseEnv()) return { error: NOT_CONFIGURED(), email };

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) return { error: isServerTrouble(error) ? UNREACHABLE() : MISMATCH(), email };
  } catch {
    return { error: UNREACHABLE(), email };
  }

  const next = formData.get('next');
  return { next: safeNextPath(typeof next === 'string' ? next : null) };
};

/** sent: 요청을 받았다(계정이 있든 없든 같다). error · email: LoginState 와 같다 */
export type ForgotState = { sent?: true; error?: AppError; email?: string };

// Supabase 에 닿지 못한 것(연결 실패 status 0 · 게이트웨이 502~504 — auth-js 의 «다시 해 볼 오류»)만 따로 알린다
const isUnreachable = (error: { status?: number }) =>
  !error.status || [502, 503, 504].includes(error.status);

/**
 * 비밀번호 찾기 폼(`useActionState`)이 부른다 — 그 주소로 새 비밀번호를 정하는 링크 메일을 보내 달라고 Supabase 에 요청한다.
 * 계정이 있는지 알려 주지 않는다: 계정이 없으면 Supabase 는 200 을 주고, 계정이 있을 때만 나는 거절
 * (메일 발송 실패 500 · 기본 메일로 팀 밖 주소 400)도 똑같이 «보냈습니다» 로 답한다 — 원인은 서버 로그에만(이메일은 찍지 않는다).
 * 횟수 제한(429)과 연결 실패만 따로 알린다. 링크의 모양은 Supabase 메일 양식이 정한다(deploy-and-env.md — 대시보드 설정).
 */
export const requestPasswordReset = async (
  _prev: ForgotState,
  formData: FormData
): Promise<ForgotState> => {
  const rawEmail = formData.get('email');
  const email = typeof rawEmail === 'string' ? rawEmail.trim() : '';
  // 꺼 두었으면(메일 서비스가 빠졌을 때) 화면 없이 직접 불러도 메일을 보내지 않는다
  if (!PASSWORD_RESET_ENABLED) return { error: NOT_CONFIGURED(), email };
  const parsed = forgotInputSchema.safeParse({ email });
  if (!parsed.success)
    return {
      error: appError('INVALID_INPUT', { detail: '이메일을 바르게 입력해 주세요.' }),
      email,
    };
  if (!readSupabaseEnv()) return { error: NOT_CONFIGURED(), email };

  try {
    const supabase = await createSupabaseServerClient();
    const redirectTo = recoveryRedirectTo((await headers()).get('origin'));
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo });
    if (error) {
      if (error.status === 429) return { error: appError('RATE_LIMITED'), email };
      if (isUnreachable(error)) return { error: UNREACHABLE_MAIL(), email };
      console.error('[requestPasswordReset] Auth API', error.status, error.code);
    }
  } catch {
    return { error: UNREACHABLE_MAIL(), email };
  }
  return { sent: true, email };
};
