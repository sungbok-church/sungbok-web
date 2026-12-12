'use client';

import { deleteGroup, updateGroup } from '@/domains/admin/api/actions/groupActions';
import { useAdminNavigate } from '@/domains/admin/hooks/useAdminNavigate';
import { useAdminAction } from '@/domains/admin/hooks/useAdminAction';
import { ConfirmAction } from '@/domains/admin/components/features/ConfirmAction';
import { HistorySheet } from '@/domains/admin/components/features/HistorySheet';
import { Button } from '@/shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import { EllipsisIcon, HistoryIcon, PowerIcon, Trash2Icon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useOnHide } from '@/shared/lib/hooks/useOnHide';
import { Fragment, useState } from 'react';

interface Props {
  group: { id: string; name: string; description: string; isActive: boolean; updatedAt: string };
  /** 끄기 / 켜기를 할 수 있는가(시스템 그룹이 아니고 «전체 관리» 일 때 — 설계 6.4) */
  canToggle: boolean;
  /** 변경 이력을 볼 수 있는가(그룹 메뉴의 «변경 이력 보기» 권한) */
  canHistory: boolean;
  /** 지울 수 있는가(«전체 관리» + 한 번도 쓰이지 않은 그룹 — DB 의 deletable) */
  canDelete?: boolean;
}

/**
 * 그룹 상세 머리의 «더 보기» 메뉴 — [끄기 / 켜기] · [변경 이력] · [삭제](한 번도 쓰이지 않은 그룹만 — 구성원이 있었으면 끄기만,
 * 2026-11-30 사용자 결정). 지우면 목록으로 간다.
 * 끄고 켜기는 이 화면에서만 한다(수정 화면에는 없다 — 사용자와 같다). 시스템 그룹은 끌 수 없다.
 * 확인 창 · 이력 창은 메뉴 밖에 둔다 — 메뉴는 고르면 닫히며 사라진다.
 */
export const GroupDetailActions = ({ group, canToggle, canHistory, canDelete = false }: Props) => {
  const [dialog, setDialog] = useState<'deactivate' | 'history' | 'delete' | null>(null);
  const round = useOnHide(() => setDialog(null));
  const { pending, run } = useAdminAction();
  const navigate = useAdminNavigate();
  const router = useRouter();
  if (!canToggle && !canHistory && !canDelete) return null;

  const openChange = (which: typeof dialog) => (open: boolean) => setDialog(open ? which : null);
  // 열었을 때의 판(updatedAt)으로 고친다 — 그 사이 누가 고쳐 «다른 사람이 먼저 고쳤습니다» 로 막히면 지금 값을 다시 읽는다.
  // 다시 읽지 않으면 몇 번을 눌러도 옛 판이라 계속 막힌다(서버는 성공했을 때만 화면을 다시 그린다)
  const toggle = async (isActive: boolean) => {
    const result = await updateGroup({
      id: group.id,
      updatedAt: group.updatedAt,
      name: group.name,
      description: group.description,
      isActive,
    });
    if (!result.ok) router.refresh();
    return result;
  };
  const turnOn = () => run(() => toggle(true));

  return (
    <Fragment key={round}>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="더 보기" />}>
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto">
          {canToggle && (
            <DropdownMenuGroup>
              {group.isActive ? (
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
          {canToggle && canHistory && <DropdownMenuSeparator />}
          {canHistory && (
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => setDialog('history')}>
                <HistoryIcon aria-hidden />
                변경 이력
              </DropdownMenuItem>
            </DropdownMenuGroup>
          )}
          {canDelete && (canToggle || canHistory) && <DropdownMenuSeparator />}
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

      {canToggle && group.isActive && (
        <ConfirmAction
          kind="deactivateGroup"
          open={dialog === 'deactivate'}
          onOpenChange={openChange('deactivate')}
          // 화면은 Server Action 이 다시 그려 보낸다(revalidatePath)
          onConfirm={() => toggle(false)}
        />
      )}
      {canDelete && (
        <ConfirmAction
          kind="delete"
          open={dialog === 'delete'}
          onOpenChange={openChange('delete')}
          onConfirm={async () => {
            const result = await deleteGroup({ id: group.id });
            if (result.ok) navigate('/admin/groups');
            // 그 사이 쓰인 경우(DB 가 막음) — 지금 값을 다시 읽어 [삭제] 를 거둔다
            else router.refresh();
            return result;
          }}
        />
      )}
      {canHistory && (
        <HistorySheet
          table="groups"
          rowId={group.id}
          subject={group.name}
          open={dialog === 'history'}
          onOpenChange={openChange('history')}
        />
      )}
    </Fragment>
  );
};
