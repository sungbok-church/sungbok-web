'use client';

import {
  deleteHomeHero,
  duplicateHomeHero,
  setHomeHeroDefault,
} from '@/domains/admin/api/actions/homeHeroActions';
import { ConfirmAction } from '@/domains/admin/components/features/ConfirmAction';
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
import { CopyIcon, EllipsisIcon, EyeIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';

/**
 * 홈 히어로 한 모습의 «작업» 메뉴(목록 줄 끝 · 상세 머리, 2026-12-01 시안 B) — [기본으로 정하기] · [복제해서 새로
 * 만들기] · [지우기](확인 창 — «기본» 은 지울 수 없다). 권한이 없는 항목은 그리지 않는다(서버도 다시 확인한다).
 */
export const HomeHeroActions = ({
  id,
  name,
  isDefault,
  canCreate,
  canUpdate,
  canDelete,
  /** 지운 뒤 갈 곳 — 상세에서 지우면 목록으로 */
  afterDeleteHref,
}: {
  id: string;
  name: string;
  isDefault: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  afterDeleteHref?: string;
}) => {
  const [confirm, setConfirm] = useState(false);
  const { pending, run } = useAdminAction();
  const navigate = useAdminNavigate();
  const showDefault = canUpdate && !isDefault;
  const showDelete = canDelete && !isDefault;
  if (!showDefault && !canCreate && !showDelete) return null;
  // 다른 목록의 줄 메뉴(ContentRowActions)와 같은 모양 — 메뉴 · 확인 창 안의 클릭이 줄 클릭(상세로 이동)으로 새지 않게 감싼다
  return (
    <span className="inline-flex" onClick={e => e.stopPropagation()}>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon-sm" aria-label={`${name} 작업`} disabled={pending} />
          }
        >
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <DropdownMenuLabel>작업</DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuGroup>
            {showDefault && (
              <DropdownMenuItem onClick={() => run(() => setHomeHeroDefault(id))}>
                <EyeIcon aria-hidden />
                기본으로 정하기
              </DropdownMenuItem>
            )}
            {canCreate && (
              <DropdownMenuItem
                onClick={() =>
                  run(
                    () => duplicateHomeHero(id),
                    result => {
                      if (result.ok && result.data) navigate(`/admin/home-hero/${result.data.id}`);
                    }
                  )
                }
              >
                <CopyIcon aria-hidden />
                복제해서 새로 만들기
              </DropdownMenuItem>
            )}
            {showDelete && (
              <DropdownMenuItem variant="destructive" onClick={() => setConfirm(true)}>
                <Trash2Icon aria-hidden />
                지우기
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {showDelete && (
        <ConfirmAction
          kind="delete"
          open={confirm}
          onOpenChange={setConfirm}
          onConfirm={async () => {
            const result = await deleteHomeHero(id);
            if (result.ok && afterDeleteHref) navigate(afterDeleteHref);
            return result;
          }}
        />
      )}
    </span>
  );
};
