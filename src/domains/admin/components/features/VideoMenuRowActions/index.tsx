'use client';

import { deleteVideoMenu } from '@/domains/admin/api/actions/videoMenuActions';
import { ConfirmAction } from '@/domains/admin/components/features/ConfirmAction';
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
import { EllipsisIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useOnHide } from '@/shared/lib/hooks/useOnHide';
import { useRef, useState } from 'react';

/**
 * 영상 분류 줄의 «⋯»(ADR 0034) — 이름 수정(메뉴 관리의 분류 화면 — 이름 · 영문 주소) · 삭제(확인 창). 지우면 포커스는
 * 이웃 줄로(줄과 함께 이 단추가 사라진다), 실패하면(그사이 순서 · 이름이 바뀜) 화면을 새로 읽고 창을 닫는다. «예배 영상» 목록과 «메뉴 관리»
 * 가 같이 쓴다. from 이 있으면 수정 화면이 끝난 뒤 그 화면으로 돌아온다. 잠긴 분류(주일예배)는 삭제가 없다.
 */
export const VideoMenuRowActions = ({
  id,
  name,
  updatedAt,
  locked,
  from,
}: {
  id: string;
  name: string;
  updatedAt: string;
  locked: boolean;
  from?: 'worship-videos';
}) => {
  const navigate = useAdminNavigate();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const round = useOnHide(() => setConfirm(false));
  const trigger = useRef<HTMLButtonElement>(null);
  const afterDelete = useRef<HTMLElement | null>(null);
  // 지운 뒤 포커스 — 아래 줄(없으면 위 줄)의 «⋯» 나 첫 링크 · 단추
  const pickNeighbor = () => {
    const row = trigger.current?.closest('tr');
    const near = (row?.nextElementSibling ?? row?.previousElementSibling) as HTMLElement | null;
    afterDelete.current =
      near?.querySelector<HTMLElement>('button[aria-label$=" 작업"]') ??
      near?.querySelector<HTMLElement>('a[href], button') ??
      null;
  };
  const editHref = `/admin/menus/video/${id}/edit${from ? `?from=${from}` : ''}`;
  return (
    <span key={round} className="inline-flex">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          render={
            <Button ref={trigger} variant="ghost" size="icon-sm" aria-label={`${name} 작업`} />
          }
        >
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <DropdownMenuLabel>작업</DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => navigate(editHref)}>
              <PencilIcon aria-hidden />
              이름 수정
            </DropdownMenuItem>
            {!locked && (
              <DropdownMenuItem
                variant="destructive"
                onClick={() => {
                  pickNeighbor();
                  setConfirm(true);
                }}
              >
                <Trash2Icon aria-hidden />
                삭제
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {!locked && (
        <ConfirmAction
          kind="deleteVideoMenu"
          open={confirm}
          onOpenChange={setConfirm}
          onConfirm={() => deleteVideoMenu({ id, updatedAt })}
          finalFocus={afterDelete}
          onFailed={() => {
            router.refresh();
            setConfirm(false);
          }}
        />
      )}
    </span>
  );
};
