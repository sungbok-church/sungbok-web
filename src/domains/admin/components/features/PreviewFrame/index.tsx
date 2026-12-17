'use client';

import { PreviewMark, revealInRow } from './PreviewMark';
import {
  PREVIEW_MARK,
  PREVIEW_READY,
  PREVIEW_SCROLL,
  PREVIEW_VALUES,
  type PreviewTarget,
  type PreviewMenu,
  type PreviewPayload,
  type PreviewSpot,
  readPreviewMessage,
} from '@/domains/admin/lib/preview';
import { type ComponentType, startTransition, useEffect, useState } from 'react';

/** 메뉴마다 화면 파일 하나(views/) — 그 메뉴의 공개 부품만 받는다(전에는 틀 하나가 13종을 모두 받아 287KB, 2026-12-08 점검) */
type View = ComponentType<{ payload: PreviewPayload }>;
// 메뉴마다 그 메뉴의 값만 받는 화면 — 메뉴와 화면 파일을 잘못 짝지으면 컴파일에서 잡힌다
type Views = {
  [M in PreviewMenu]: () => Promise<{
    default: ComponentType<{ payload: Extract<PreviewPayload, { menu: M }> }>;
  }>;
};
const VIEWS: Views = {
  'home-hero': () => import('./views/home-hero'),
  staff: () => import('./views/staff'),
  training: () => import('./views/training'),
  history: () => import('./views/history'),
  pastors: () => import('./views/pastors'),
  location: () => import('./views/location'),
  'newcomer-guide': () => import('./views/newcomer-guide'),
  departments: () => import('./views/departments'),
  bulletin: () => import('./views/bulletin'),
  resources: () => import('./views/resources'),
  'worship-videos': () => import('./views/worship-videos'),
  album: () => import('./views/album'),
  announcements: () => import('./views/news'),
  garden: () => import('./views/news'),
};

/**
 * 그 메뉴의 화면 파일 — 받은 뒤에 상태로 그린다. next/dynamic(Suspense + lazy)을 쓰지 않는다: 자리 표시가 한 번 보이면 React 가
 * 0.3초는 두어 미리보기가 늦게 떴다(달력과 같은 까닭 — DateField). 틀이 열리자마자 받기 시작해 부모의 값이 오는 동안 받는다.
 */
const useView = (menu: PreviewMenu): { default: View } | 'failed' | null => {
  const [view, setView] = useState<
    { menu: PreviewMenu; module: { default: View } } | { menu: PreviewMenu; failed: true } | null
  >(null);
  useEffect(() => {
    let live = true;
    VIEWS[menu]().then(
      // 메뉴로 고른 화면이라 그 메뉴의 값만 받는다(아래에서 payload.menu === menu 를 본 뒤 그린다)
      m => {
        if (live) setView({ menu, module: m as unknown as { default: View } });
      },
      error => {
        console.error('[preview] 화면 파일을 받지 못했습니다', menu, error);
        if (live) setView({ menu, failed: true });
      }
    );
    return () => {
      live = false;
    };
  }, [menu]);
  if (view?.menu !== menu) return null;
  return 'failed' in view ? 'failed' : view.module;
};

/**
 * 미리보기 틀(iframe) 안 — 부모(등록 · 수정 화면)가 보낸 저장 전 값을 공개 화면 부품 그대로 그린다(설계 6.10).
 * 붙으면 부모에게 «준비됨» 을 알리고, 값이 올 때마다 다시 그린다. 같은 출처 · 이 틀의 메뉴 메시지만 받는다.
 */
export const PreviewFrame = ({ menu }: { menu: PreviewMenu }) => {
  const view = useView(menu);
  const [payload, setPayload] = useState<PreviewPayload | null>(null);
  const [target, setTarget] = useState<PreviewTarget | null>(null);
  const [mark, setMark] = useState<{ spot: PreviewSpot | null; scale: number }>({
    spot: null,
    scale: 1,
  });
  // 값이 처음 그려졌는지만 본다(화면 파일도 받은 뒤) — 값이 바뀔 때마다 옮기면 글자를 칠 때마다 보던 자리에서 튕긴다(자리는 탭을 바꿀 때만)
  const ready = payload !== null && view !== null && view !== 'failed';

  // 틀 안의 링크(공개 화면 부품 안의 다른 글 · 오시는 길 등)는 따라가지 않는다 — 공개 주소는 이 사이트의 iframe 안에 들어갈 수 없어(CSP)
  // 틀이 깨진다. 미리보기는 보여 주기만 한다
  useEffect(() => {
    const stay = (event: MouseEvent) => {
      if ((event.target as Element | null)?.closest?.('a[href]')) event.preventDefault();
    };
    document.addEventListener('click', stay, true);
    return () => document.removeEventListener('click', stay, true);
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent) return;
      const message = readPreviewMessage(event, window.location.origin);
      // 전환으로 — 공개 화면을 통째로 다시 그리는 일이 같은 일꾼(메인 스레드)의 타이핑을 막지 않게 뒤로 미룬다(2026-12-08 점검)
      if (message?.type === PREVIEW_VALUES && message.menu === menu)
        startTransition(() => setPayload(message));
      if (message?.type === PREVIEW_SCROLL) setTarget(message.target);
      if (message?.type === PREVIEW_MARK) setMark({ spot: message.spot, scale: message.scale });
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: PREVIEW_READY }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, [menu]);

  // 고치는 자리로 — 값이 그려진 뒤에(부서 정보는 펼쳐진 끝, 사진은 시작, 맨 위는 처음으로). 틀의 폭이 바뀌면(PC · 태블릿 ·
  // 휴대폰) 다시 — 좁은 폭에서 숨었던 자리가 넓은 폭에서 나타나도 그리로 간다
  useEffect(() => {
    if (!ready || !target) return;
    const go = () => {
      if (target === 'top') {
        window.scrollTo({ top: 0 });
        return;
      }
      // 공개 화면이 data-preview-target 으로 표시한 자리. 정보(부서 예배 · 소개 · 담당자)는 스크롤로 펼쳐진다 —
      // 다 보이는 곳(그 구역의 끝, 그 안에 사진 쇼케이스가 이어지면 쇼케이스가 화면 아래에 닿기 직전)까지 내린다. 사진은 그 시작으로
      const at = (name: string) => document.querySelector(`[data-preview-target="${name}"]`);
      const el = at(target);
      // 숨은 구역은 크기가 없다 — 옮기지 않는다
      if (!el || el.getClientRects().length === 0) return;
      const pageY = (r: DOMRect, edge: 'top' | 'bottom') => r[edge] + window.scrollY;
      if (target === 'photos') window.scrollTo({ top: pageY(el.getBoundingClientRect(), 'top') });
      // 연혁의 쪽은 옆으로 넘기는 줄 안 — 그 쪽의 시작으로 넘기고(가로), 세로는 연혁 머리가 보이게 맨 위로
      else if (target.startsWith('history-')) {
        revealInRow(el, true);
        window.scrollTo({ top: 0 });
      }
      // 새가족 안내의 등록 절차 · 과정, 섬기는 이들의 직분, 양육·훈련의 코스는 그 시작으로(머리가 틀 끝에 붙지 않게 조금 위 여유)
      else if (
        target === 'steps' ||
        target === 'course' ||
        target.startsWith('staff-') ||
        target.startsWith('stage-')
      )
        window.scrollTo({ top: Math.max(0, pageY(el.getBoundingClientRect(), 'top') - 24) });
      else {
        const photos = target === 'info' ? at('photos') : null;
        const end = Math.min(
          pageY(el.getBoundingClientRect(), 'bottom'),
          photos ? pageY(photos.getBoundingClientRect(), 'top') : Infinity
        );
        window.scrollTo({ top: Math.max(0, end - window.innerHeight) });
      }
    };
    go();
    window.addEventListener('resize', go);
    return () => window.removeEventListener('resize', go);
  }, [ready, target]);

  // 화면 파일을 받지 못했으면(망이 끊김 등) 빈 틀로 두지 않고 한 줄 알린다
  if (view === 'failed')
    return <p className="text-b1-sub p-6 text-center">미리보기를 불러오지 못했습니다.</p>;
  if (!payload || payload.menu !== menu || !view) return null;
  const View = view.default;
  return (
    <>
      <View payload={payload} />
      {mark.spot && <PreviewMark spot={mark.spot} scale={mark.scale} version={payload} />}
    </>
  );
};
