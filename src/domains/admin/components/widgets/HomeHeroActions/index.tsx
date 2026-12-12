'use client';

import {
  deleteHomeHero,
  duplicateHomeHero,
  setHomeHeroDefault,
} from '@/domains/admin/api/actions/homeHeroActions';
import { ConfirmAction } from '@/domains/admin/components/features/ConfirmAction';
import { HistorySheet } from '@/domains/admin/components/features/HistorySheet';
import { useAdminAction } from '@/domains/admin/hooks/useAdminAction';
import { useAdminNavigate } from '@/domains/admin/hooks/useAdminNavigate';
import { Button } from '@/shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import { CopyIcon, EllipsisIcon, HistoryIcon, StarIcon, Trash2Icon } from 'lucide-react';
import { useOnHide } from '@/shared/lib/hooks/useOnHide';
import { useState } from 'react';

/**
 * 홈 히어로 한 모습의 «작업» 메뉴(목록 줄 끝 · 상세 머리, 2026-12-01 시안 B) — [기본으로 정하기](확인 창 — «기본» 이 바로 바뀌고
 * 정해 둔 기간이 지워진다) · [복제해서 새로
 * 만들기] · [지우기](확인 창 — «기본» 은 지울 수 없다). 권한이 없는 항목은 그리지 않는다(서버도 다시 확인한다).
 * 상세 머리(`detail`)에서는 콘텐츠 상세(ContentDetailActions)처럼 «더 보기» 단추이고 «변경 이력» 도 이 메뉴에 둔다.
 */
export const HomeHeroActions = ({
  id,
  name,
  isDefault,
  updatedAt,
  canCreate,
  canUpdate,
  canDelete,
  /** 지운 뒤 갈 곳 — 상세에서 지우면 목록으로 */
  afterDeleteHref,
  /** 상세 머리 — 옆 단추와 같은 크기의 «더 보기» + «변경 이력» */
  detail = false,
  canHistory = false,
}: {
  id: string;
  name: string;
  isDefault: boolean;
  /** 화면을 연 때의 수정 시각 — 지우기는 그사이 누가 고쳤으면 «충돌» 로 멈춘다 */
  updatedAt: string;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  afterDeleteHref?: string;
  detail?: boolean;
  canHistory?: boolean;
}) => {
  const [confirm, setConfirm] = useState(false);
  const [confirmDefault, setConfirmDefault] = useState(false);
  const [history, setHistory] = useState(false);
  const round = useOnHide(() => {
    setConfirm(false);
    setConfirmDefault(false);
    setHistory(false);
  });
  const showHistory = detail && canHistory;
  const { pending, run } = useAdminAction();
  const navigate = useAdminNavigate();
  const showDefault = canUpdate && !isDefault;
  const showDelete = canDelete && !isDefault;
  const hasWork = showDefault || canCreate || showDelete;
  if (!hasWork && !showHistory) return null;
  // 다른 목록의 줄 메뉴(ContentRowActions)와 같은 모양 — 메뉴 · 확인 창 안의 클릭이 줄 클릭(상세로 이동)으로 새지 않게 감싼다
  return (
    <span key={round} className="inline-flex" onClick={e => e.stopPropagation()}>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          render={
            detail ? (
              <Button variant="outline" size="icon" aria-label="더 보기" disabled={pending} />
            ) : (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`${name} 작업`}
                disabled={pending}
              />
            )
          }
        >
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto">
          {hasWork && (
            <DropdownMenuGroup>
              <DropdownMenuLabel>작업</DropdownMenuLabel>
            </DropdownMenuGroup>
          )}
          <DropdownMenuGroup>
            {showDefault && (
              <DropdownMenuItem onClick={() => setConfirmDefault(true)}>
                <StarIcon aria-hidden />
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
          {showHistory && (
            <>
              {hasWork && <DropdownMenuSeparator />}
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => setHistory(true)}>
                  <HistoryIcon aria-hidden />
                  변경 이력
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {showHistory && (
        <HistorySheet
          table="home_hero"
          rowId={id}
          subject={name}
          open={history}
          onOpenChange={setHistory}
        />
      )}
      {showDefault && (
        <ConfirmAction
          kind="makeDefault"
          open={confirmDefault}
          onOpenChange={setConfirmDefault}
          onConfirm={() => setHomeHeroDefault(id)}
        />
      )}
      {showDelete && (
        <ConfirmAction
          kind="delete"
          open={confirm}
          onOpenChange={setConfirm}
          onConfirm={async () => {
            const result = await deleteHomeHero(id, updatedAt);
            if (result.ok && afterDeleteHref) navigate(afterDeleteHref);
            return result;
          }}
        />
      )}
    </span>
  );
};
