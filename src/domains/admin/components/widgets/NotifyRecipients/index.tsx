'use client';

import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { NOTIFICATION_KINDS, type NotificationKind } from '@/domains/admin/lib/notifications';
import { Button } from '@/shared/components/ui/button';
import { Empty, EmptyHeader, EmptyTitle } from '@/shared/components/ui/empty';
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/shared/components/ui/popover';
import { useOnHide } from '@/shared/lib/hooks/useOnHide';
import { BellIcon } from 'lucide-react';
import { useState } from 'react';

export type NotifyRecipient = {
  id: string;
  name: string;
  email: string;
  notify_email: string | null;
  /** 실제로 받는가 — 켰어도 그 메뉴 조회 권한이 없으면 거짓 */
  receives: boolean;
  /** 로그인한 사람이 그 사람의 수정 화면을 열 수 있는가(상세의 [수정] 과 같은 판정) — 아니면 이름이 상세로 간다 */
  editable: boolean;
};

interface Props {
  /** 이 화면의 알림 종류 — 창 제목은 «<종류 이름> 알림 메일» */
  kind: NotificationKind;
  /** 그 알림을 켠 활성 사용자(notify_recipients) */
  recipients: NotifyRecipient[];
}

/**
 * 화면 머리의 [알림 메일](ADR 0038) — 이 화면의 알림을 누가 받는지 보여 주고, 이름을 누르면 그 사람의 알림 설정으로 간다.
 * 알림은 사용자 수정에서 사람마다 켜므로(메뉴마다 설정을 두지 않는다) 여기서는 보기와 이동만 한다.
 */
export const NotifyRecipients = ({ kind, recipients }: Props) => {
  // 이름을 눌러 사용자 수정으로 가도 창은 닫히지 않는다 — 숨겨질 때 닫아 돌아왔을 때 열린 채 남지 않게
  const [open, setOpen] = useState(false);
  const round = useOnHide(() => setOpen(false));
  return (
    <Popover key={round} open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="outline" />}>
        <BellIcon data-icon="inline-start" />
        알림 메일
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)]">
        <PopoverHeader>
          <PopoverTitle>
            {NOTIFICATION_KINDS.find(n => n.kind === kind)?.label ?? kind} 알림 메일
          </PopoverTitle>
        </PopoverHeader>
        {recipients.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>받는 사람이 없습니다</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {recipients.map(r => (
              <li key={r.id} className="flex flex-col">
                <Link
                  href={r.editable ? `/admin/users/${r.id}/edit#notify` : `/admin/users/${r.id}`}
                  onClick={() => setOpen(false)}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {r.name}
                </Link>
                {/* 받을 주소는 100자까지 — 좁은 창에서 줄을 나눌 곳이 없어 아무 데서나 나눈다 */}
                <span className="text-muted-foreground break-all">
                  {r.receives ? (r.notify_email ?? r.email) : '권한이 없어 받지 않음'}
                </span>
              </li>
            ))}
          </ul>
        )}
        {/* 다른 사람을 켜려면 — 사용자를 골라 수정의 «알림 메일» 에서 */}
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<Link href="/admin/users" onClick={() => setOpen(false)} />}
        >
          사용자 목록
        </Button>
      </PopoverContent>
    </Popover>
  );
};
