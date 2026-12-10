// 알림 메일의 종류(ADR 0038) — DB notification_kind 와 짝. 받을지는 사람마다 사용자 수정 화면에서 켠다(처음엔 모두 꺼짐).
// 받을 사람은 DB 의 notify_emails 가 고른다(켠 사람 가운데 종류마다 정한 메뉴의 조회 권한이 있는 사람 — 그 짝은
// private.notification_menu 하나가 정본). 새 종류는 DB enum · notification_menu 와 여기에 한 줄씩 — 화면은 이 목록을 그대로 그린다.
import type { Database } from '@/shared/api/supabase/database.types';

export type NotificationKind = Database['public']['Enums']['notification_kind'];

export const NOTIFICATION_KINDS: readonly {
  kind: NotificationKind;
  label: string;
  /** 수정 화면의 칸 설명 — 켜도 권한이 없으면 가지 않는다 */
  hint: string;
}[] = [
  {
    kind: 'NEWCOMER',
    label: '새가족 접수',
    hint: '새가족 조회 권한이 있어야 받습니다.',
  },
];

/** 상세 화면의 «알림 메일» 한 줄 — 켠 알림 이름(목록 순서) 또는 «받지 않음» */
export const notificationSummary = (kinds: readonly NotificationKind[]): string =>
  NOTIFICATION_KINDS.filter(n => kinds.includes(n.kind))
    .map(n => n.label)
    .join(' · ') || '받지 않음';
