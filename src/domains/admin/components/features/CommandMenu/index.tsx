'use client';

import type { AdminNavGroup } from '@/domains/admin/lib/adminNav';
import { useCommandShortcut } from '@/domains/admin/hooks/useKeyShortcut';
import { Button } from '@/shared/components/ui/button';
import { toast } from '@/shared/components/ui/toast';
import { SearchIcon } from 'lucide-react';
import { useEffect, useState } from 'react';

type PanelModule = typeof import('./CommandPanel');
let panel: PanelModule | null = null;
let panelLoading: Promise<PanelModule> | null = null;
/** 찾기 창 본문을 받는다(한 번만) — 실패하면 다음에 다시 */
const loadPanel = () =>
  (panelLoading ??= import('./CommandPanel')
    .then(m => (panel = m))
    .catch(error => {
      panelLoading = null;
      throw error;
    }));
const preload = () => void loadPanel().catch(() => {});

/**
 * 찾기(⌘K · Ctrl+K) — 권한이 있는 메뉴 이름과 콘텐츠 글로 바로 간다(설계 6.10, 글은 패키지 B5).
 * 메뉴는 화면에서 바로 거르고, 글은 2자 이상 치면 서버에 묻는다(그 사람이 조회 권한을 가진 메뉴의 글만 — useContentSearch).
 * 위쪽 막대의 «찾기» 버튼으로도 연다(단축키를 모르는 사람).
 * 창 본문(cmdk)은 관리자 첫 화면에 싣지 않는다 — 화면이 한가할 때 · 단추에 마우스를 올리거나 포커스가 갈 때 미리 받아 두고, 받기 전에
 * 열면 받는 대로 연다(2026-12-08 점검). next/dynamic 은 쓰지 않는다(자리 표시 0.3초 규칙 — DateField 와 같은 까닭).
 */
export const CommandMenu = ({ nav }: { nav: AdminNavGroup[] }) => {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(panel);
  // 열려고 하면(단추 · 단축키) 본문을 받아 연다
  const request = () => {
    setOpen(true);
    // 화면에 아직 없으면 받는다(이미 받은 모듈이면 끝난 약속이라 바로) — 모듈 변수가 아니라 화면 상태로 본다(다른 길로 받았어도 그리게)
    if (!loaded)
      loadPanel().then(
        m => setLoaded(m),
        error => {
          setOpen(false);
          console.error('[찾기] 창을 받지 못했습니다', error);
          // 눌렀는데 아무 일이 없는 것처럼 보이지 않게
          toast.add({ type: 'error', title: '찾기 창을 열지 못했습니다. 새로 고침해 주세요.' });
        }
      );
  };
  useCommandShortcut(request);
  // 화면이 한가할 때 미리 받아 둔다 — 처음 ⌘K 를 눌러도 바로 열리게
  useEffect(() => {
    if (loaded) return;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 2000));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = idle(() =>
      loadPanel().then(
        m => setLoaded(m),
        () => {}
      )
    );
    return () => cancel(id);
  }, [loaded]);
  const Panel = loaded?.default;

  return (
    <>
      {/* 스타터의 SearchInput 처럼 입력칸 모양의 버튼 — 좁은 화면은 아이콘만 */}
      <Button
        variant="outline"
        className="text-muted-foreground hidden w-44 justify-start md:inline-flex lg:w-64"
        onClick={request}
        onPointerEnter={preload}
        onFocus={preload}
      >
        <SearchIcon data-icon="inline-start" />
        찾기
        <kbd className="ml-auto font-sans text-xs">⌘K</kbd>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label="찾기"
        className="md:hidden"
        onClick={request}
        onFocus={preload}
        // 휴대폰은 눌러도 포커스가 가지 않는 곳이 있다(iOS Safari) — 손가락이 닿는 순간 받기 시작
        onPointerDown={preload}
      >
        <SearchIcon />
      </Button>
      {Panel && <Panel nav={nav} open={open} setOpen={setOpen} />}
    </>
  );
};
