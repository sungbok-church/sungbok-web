import 'server-only';

import type { fail } from '@/shared/api/result';
import type { output, ZodType } from 'zod';

import type { PermissionAction } from '../../lib/adminNav';
import { parseInput } from '../../lib/actionResult';
import { actionPermission, NO_PERMISSION } from './adminContext.server';

/**
 * Server Action 의 앞머리 — 권한 → 입력 검사(화면과 같은 스키마). 권한이 먼저다(없으면 입력이 틀려도 «권한이 없습니다»).
 * `const input = await permittedInput(…); if (!input.ok) return input;` 로 쓴다.
 * 로그인한 사람이 필요하면(ctx.user) actionPermission 을 직접 부른다.
 */
export const permittedInput = async <S extends ZodType>(
  menuKey: string,
  action: PermissionAction,
  schema: S,
  raw: unknown
): Promise<{ ok: true; data: output<S> } | ReturnType<typeof fail>> =>
  (await actionPermission(menuKey, action)) ? parseInput(schema, raw) : NO_PERMISSION;
