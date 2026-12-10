// 사용자 화면의 입력(화면 · Server Action 이 같은 스키마). 칸 제한은 DB(profiles)의 check 와 같다.
import { z } from 'zod';

import { DEPARTMENTS, type DepartmentSlug } from '../departments';
import { NOTIFICATION_KINDS, type NotificationKind } from '../notifications';

export { DEPARTMENTS };

const name = z.string().trim().min(1, '이름을 넣어 주세요.').max(50, '이름은 50자까지입니다.');
const groupIds = z.array(z.uuid('그룹을 다시 골라 주세요.')).max(20);
// 빈 값 = 모든 부서
const department = z
  .union([
    z.enum(DEPARTMENTS.map(d => d.value) as [DepartmentSlug, ...DepartmentSlug[]]),
    z.literal(''),
    z.null(),
  ])
  .transform(v => (v ? v : null));

const emailAddress = z.string().trim().toLowerCase().pipe(z.email('이메일 주소를 확인해 주세요.'));
// 알림 받을 주소 — 비우면 null(로그인 이메일로 간다). 100자까지(DB 의 check 와 같다)
const notifyEmail = z
  .string()
  .trim()
  .toLowerCase()
  .transform(v => v || null)
  .pipe(z.email('이메일 주소를 확인해 주세요.').max(100, '이메일은 100자까지입니다.').nullable());
const notifyKinds = z
  .array(z.enum(NOTIFICATION_KINDS.map(n => n.kind) as [NotificationKind, ...NotificationKind[]]))
  .transform(kinds => [...new Set(kinds)]);

export const userCreateSchema = z.object({
  name,
  email: emailAddress,
  groupIds,
  department,
});

export const userUpdateSchema = z.object({
  id: z.uuid(),
  /** 화면이 열었을 때의 updated_at — 동시 수정 막기 */
  updatedAt: z.string().min(1),
  name,
  groupIds,
  department,
  isActive: z.boolean(),
  /** 화면을 열었을 때의 그룹 목록 — 그 뒤 다른 사람이 그룹을 바꿨으면 저장하지 않는다(남의 변경을 덮지 않게) */
  seenGroupIds: groupIds,
  notifyEmail,
  notifyKinds,
});
