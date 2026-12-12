'use client';

import { ConfirmAction } from '@/domains/admin/components/features/ConfirmAction';
import { CONTENT_KINDS } from '@/domains/admin/components/widgets/ContentDetailActions';
import { useAdminAction } from '@/domains/admin/hooks/useAdminAction';
import { useAdminNavigate } from '@/domains/admin/hooks/useAdminNavigate';
import { Button } from '@/shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import { EllipsisIcon, PencilIcon, RotateCcwIcon, TrashIcon } from 'lucide-react';
import { useOnHide } from '@/shared/lib/hooks/useOnHide';
import { useState } from 'react';

/**
 * 콘텐츠 목록 줄 끝의 «⋯» 작업 메뉴(2026-11-30 사용자 — 스타터의 cell-action 과 같은 짜임: 제목 «작업» · 수정 · 지우기).
 * 수정 화면으로 가기 · 휴지통으로(확인 창 → 되돌리기 알림). 휴지통 목록에서는 복구. 동작은 상세와 같은 CONTENT_KINDS.
 * 줄을 누르면 상세로 가므로(AdminTable) 이 메뉴 · 확인 창의 누름은 줄까지 올리지 않는다 — 창은 portal 이지만 React
 * 이벤트는 컴포넌트 나무를 따라 올라간다.
 */
export const ContentRowActions = ({
  kind,
  id,
  subject,
  editHref,
  trashed,
  canUpdate,
  canTrash,
}: {
  kind: keyof typeof CONTENT_KINDS;
  id: string;
  /** 낭독기 · 메뉴 단추 이름(«11월 29일 주보») */
  subject: string;
  editHref: string;
  trashed: boolean;
  canUpdate: boolean;
  /** 휴지통 · 복구(삭제 권한) */
  canTrash: boolean;
}) => {
  const k = CONTENT_KINDS[kind];
  const navigate = useAdminNavigate();
  const [confirm, setConfirm] = useState(false);
  const round = useOnHide(() => setConfirm(false));
  const { run } = useAdminAction();
  const restore = () => run(() => k.restore({ id }));
  const edit = canUpdate && !trashed;
  const trash = canTrash && !trashed;
  const back = canTrash && trashed;
  if (!edit && !trash && !back) return null;

  return (
    <span key={round} className="inline-flex" onClick={e => e.stopPropagation()}>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label={`${subject} 작업`} />}
        >
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <DropdownMenuLabel>작업</DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuGroup>
            {edit && (
              <DropdownMenuItem onClick={() => navigate(editHref)}>
                <PencilIcon aria-hidden />
                수정
              </DropdownMenuItem>
            )}
            {trash && (
              <DropdownMenuItem variant="destructive" onClick={() => setConfirm(true)}>
                <TrashIcon aria-hidden />
                휴지통으로
              </DropdownMenuItem>
            )}
            {back && (
              <DropdownMenuItem onClick={restore}>
                <RotateCcwIcon aria-hidden />
                복구
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {trash && (
        <ConfirmAction
          kind="trash"
          open={confirm}
          onOpenChange={setConfirm}
          onConfirm={() => k.trash({ id })}
          undo={{ label: '되돌리기', onClick: restore }}
        />
      )}
    </span>
  );
};
