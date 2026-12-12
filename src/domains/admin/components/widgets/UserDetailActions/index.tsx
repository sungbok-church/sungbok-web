'use client';

import { useAdminAction } from '@/domains/admin/hooks/useAdminAction';
import { deleteUser, resetPassword, setUsersActive } from '@/domains/admin/api/actions/userActions';
import { useAdminNavigate } from '@/domains/admin/hooks/useAdminNavigate';
import { ConfirmAction } from '@/domains/admin/components/features/ConfirmAction';
import { HistorySheet } from '@/domains/admin/components/features/HistorySheet';
import { TempPasswordDialog } from '@/domains/admin/components/features/TempPasswordDialog';
import { Button } from '@/shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import { EllipsisIcon, HistoryIcon, KeyRoundIcon, PowerIcon, Trash2Icon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useOnHide } from '@/shared/lib/hooks/useOnHide';
import { Fragment, useState } from 'react';

interface Props {
  userId: string;
  email: string;
  /** 변경 이력 창 제목에 쓰는 이름 */
  name: string;
  isActive: boolean;
  /** 비밀번호 초기화 · 끄기를 할 수 있는가(can_manage_user) */
  canManage: boolean;
  /** 변경 이력을 볼 수 있는가(사용자 메뉴의 «변경 이력 보기» 권한) */
  canHistory: boolean;
  /** 지울 수 있는가(사용자 삭제 권한 + 관리할 수 있는 계정 + 한 번도 쓰지 않은 계정 — DB 의 deletable) */
  canDelete?: boolean;
}

/**
 * 사용자 상세 머리의 «더 보기» 메뉴 — [비밀번호 초기화] · [끄기 / 켜기] · [변경 이력] · [삭제](한 번도 쓰지 않은 계정만 —
 * 쓴 적 있으면 끄기만, 2026-11-30 사용자 결정. 지우면 목록으로).
 * 자주 쓰지 않는 동작이라 버튼을 늘어놓지 않고 메뉴 하나로 접는다(머리에는 [목록] · 이전/다음 · [수정] 만).
 * 확인 창 · 이력 창은 메뉴 밖에 둔다 — 메뉴는 고르면 닫히며 사라진다. 초기화하면 새 임시 비밀번호를 한 번 보여 준다.
 */
export const UserDetailActions = ({
  userId,
  email,
  name,
  isActive,
  canManage,
  canHistory,
  canDelete = false,
}: Props) => {
  const [dialog, setDialog] = useState<'reset' | 'deactivate' | 'history' | 'delete' | null>(null);
  const [temp, setTemp] = useState<string | null>(null);
  // 임시 비밀번호 창도 닫는다 — 숨겨 둔 화면에 남의 임시 비밀번호를 두지 않는다
  const round = useOnHide(() => {
    setDialog(null);
    setTemp(null);
  });
  const { pending, run } = useAdminAction();
  const navigate = useAdminNavigate();
  const router = useRouter();
  if (!canManage && !canHistory && !canDelete) return null;

  const openChange = (which: typeof dialog) => (open: boolean) => setDialog(open ? which : null);
  const turnOn = () => run(() => setUsersActive({ ids: [userId], active: true }));

  return (
    <Fragment key={round}>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="더 보기" />}>
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto">
          {canManage && (
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => setDialog('reset')}>
                <KeyRoundIcon aria-hidden />
                비밀번호 초기화
              </DropdownMenuItem>
              {isActive ? (
                <DropdownMenuItem onClick={() => setDialog('deactivate')}>
                  <PowerIcon aria-hidden />
                  끄기
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem disabled={pending} onClick={turnOn}>
                  <PowerIcon aria-hidden />
                  켜기
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
          )}
          {canManage && canHistory && <DropdownMenuSeparator />}
          {canHistory && (
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => setDialog('history')}>
                <HistoryIcon aria-hidden />
                변경 이력
              </DropdownMenuItem>
            </DropdownMenuGroup>
          )}
          {canDelete && (canManage || canHistory) && <DropdownMenuSeparator />}
          {canDelete && (
            <DropdownMenuGroup>
              <DropdownMenuItem variant="destructive" onClick={() => setDialog('delete')}>
                <Trash2Icon aria-hidden />
                삭제
              </DropdownMenuItem>
            </DropdownMenuGroup>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {canManage && (
        <ConfirmAction
          kind="reset"
          open={dialog === 'reset'}
          onOpenChange={openChange('reset')}
          onConfirm={async () => {
            const result = await resetPassword(userId);
            if (result.ok && result.data) setTemp(result.data.tempPassword);
            return result;
          }}
        />
      )}
      {canManage && isActive && (
        <ConfirmAction
          kind="deactivate"
          open={dialog === 'deactivate'}
          onOpenChange={openChange('deactivate')}
          // 화면은 Server Action 이 다시 그려 보낸다(revalidatePath)
          onConfirm={() => setUsersActive({ ids: [userId], active: false })}
        />
      )}
      {canDelete && (
        <ConfirmAction
          kind="delete"
          open={dialog === 'delete'}
          onOpenChange={openChange('delete')}
          onConfirm={async () => {
            const result = await deleteUser({ id: userId });
            if (result.ok) navigate('/admin/users');
            // 그 사이 쓰인 경우(DB 가 막음) — 지금 값을 다시 읽어 [삭제] 를 거둔다
            else router.refresh();
            return result;
          }}
        />
      )}
      {canHistory && (
        <HistorySheet
          table="profiles"
          rowId={userId}
          subject={name}
          open={dialog === 'history'}
          onOpenChange={openChange('history')}
        />
      )}
      <TempPasswordDialog password={temp} email={email} onClose={() => setTemp(null)} />
    </Fragment>
  );
};
