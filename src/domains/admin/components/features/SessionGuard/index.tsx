'use client';

import { reloadTo } from '@/domains/admin/lib/authRedirect';
import { IDLE_LIMIT_MS } from '@/domains/admin/lib/idleSession';
import { reloadIfSignedOut } from '@/domains/admin/lib/idleProbe';
import { notePanelShown } from '@/domains/admin/lib/panelSession';
import { useIdleReload } from '@/domains/admin/hooks/useIdleReload';
import { ADMIN_WARM_PATH, fetchAdminScreen } from '@/shared/lib/adminWarmup';
import { useEffect } from 'react';

// 서버의 한도(마지막 요청 뒤)를 확실히 넘긴 뒤에 묻는다 — 입력 바로 뒤의 요청이 조금 늦게 닿았어도 «아직» 이 되지 않게
const IDLE_RELOAD_MS = IDLE_LIMIT_MS + 60_000;
// 서버가 «아직» 이면(다른 탭이 세션을 살려 둠) 이만큼 뒤에 다시 묻는다 — 묻는 요청은 세션을 늘리지 않는다
const IDLE_RETRY_MS = 5 * 60_000;

const probe = () => fetchAdminScreen(ADMIN_WARM_PATH, { rsc: true });
const reload = () => reloadTo(`${window.location.pathname}${window.location.search}`);

/**
 * 관리자 틀(panel layout)에 둔다 — 공용 PC 에 앞사람의 관리자 화면이 남지 않게.
 *   · 이 페이지가 관리자 화면을 보였다고 적는다(panelSession) — 로그아웃되어 로그인 화면으로 옮겨 가면 로그인 화면이 페이지를
 *     새로 받아, 숨겨 둔 관리자 화면을 «뒤로» 로 다시 보지 못하게 한다(LoginForm)
 *   · 이 탭에서 오래(서버의 로그아웃 한도) 아무것도 하지 않으면 서버에 로그아웃됐는지 묻고, 그랬으면 페이지를 새로 받아
 *     로그인 화면으로 간다(useIdleReload · idleProbe). 그대로 두면 누군가 누를 때까지 화면이 떠 있었다.
 *     살아 있으면(다른 탭에서 일함) 새로 받지 않고 5분 뒤 다시 묻는다 — 새로 받으면 그 요청이 세션을 늘린다
 */
export const SessionGuard = () => {
  useEffect(() => notePanelShown(), []);
  useIdleReload(() => reloadIfSignedOut(probe, reload), IDLE_RELOAD_MS, IDLE_RETRY_MS);
  return null;
};
