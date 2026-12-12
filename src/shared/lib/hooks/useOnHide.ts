'use client';

import { useEffectEvent, useLayoutEffect, useState } from 'react';

/**
 * 화면이 숨겨질 때(다른 화면으로 — Next 는 떠난 화면을 <Activity> 로 숨겨 두고 상태를 그대로 둔다) reset 을 부른다.
 * 열린 확인 창 · 시트 · 크게 보기 같은 «잠깐 연 것» 을 닫는 데 쓴다 — 그대로 두면 돌아왔을 때 열린 채 화면을 덮는다
 * (Next 안내 «Preserving UI state» 의 Expandable UI · Dialog — useLayoutEffect 정리에서 닫는다). 화면이 사라질 때도 불린다.
 * reset 은 늘 지금의 값을 본다(useEffectEvent).
 *
 * 돌려주는 round 는 숨겨질 때마다 바뀐다 — 창(Dialog · AlertDialog · Popover · Sheet · 메뉴 · ImageViewer)을 감싼 요소의
 * key 로 준다. Base UI 는 닫힘 마무리(사라지는 애니메이션 · 트리거로 포커스 돌려주기)를 effect 에서 하는데, 숨겨진 화면에서는
 * effect 가 돌지 않아 돌아올 때 그제야 사라지는 모습이 보이고 포커스가 트리거로 옮겨 간다. 닫힌 채 새로 만들면 둘 다 없다.
 */
export const useOnHide = (reset: () => void) => {
  const onHide = useEffectEvent(reset);
  const [round, setRound] = useState(0);
  useLayoutEffect(
    () => () => {
      onHide();
      setRound(r => r + 1);
    },
    [],
  );
  return round;
};
