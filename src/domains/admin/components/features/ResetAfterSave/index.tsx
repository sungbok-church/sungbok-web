'use client';

import {
  createContext,
  Fragment,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

// 감싸지 않은 곳(수정 화면 — 저장하면 updatedAt 이 바뀌어 페이지가 key 로 폼을 새로 만든다)에서는 아무 일도 하지 않는다
const MarkSaved = createContext<() => void>(() => {});

/**
 * 새로 만들기 화면 — 저장한 뒤 떠나면 다음에 올 때 빈 폼으로 시작한다. Next 는 떠난 화면을 숨겨 두고 상태를 그대로 둔다
 * (Cache Components 의 Activity). 그대로 두면 다시 «새 글» 에 왔을 때 «저장 끝 — 다시 보내지 않음» 이 남아 저장 단추가
 * 꺼진 채였고, 새 사용자 · 새 그룹은 앞에서 만든 이름 · 이메일까지 남았다(2026-12-12).
 * 저장한 뒤에만 새로 만든다 — 쓰다가 떠난 내용은 그대로 남긴다(Next 안내 «Preserving UI state» 의 Resetting stale status messages:
 * 저장 표시를 남겨 두고, 숨겨질 때 useLayoutEffect 의 정리에서 초기화). 폼 전체를 key 로 새로 만들어 단계 · 올린 파일 같은
 * 폼마다 다른 상태까지 한 번에 비운다. 폼은 저장에 성공하면 useResetAfterSave() 가 돌려주는 함수를 부른다.
 */
export const ResetAfterSave = ({ children }: { children: ReactNode }) => {
  const [round, setRound] = useState(0);
  const saved = useRef(false);
  useLayoutEffect(
    () => () => {
      if (!saved.current) return;
      saved.current = false;
      setRound(r => r + 1);
    },
    []
  );
  const [markSaved] = useState(() => () => {
    saved.current = true;
  });
  return (
    <MarkSaved value={markSaved}>
      <Fragment key={round}>{children}</Fragment>
    </MarkSaved>
  );
};

/** 저장에 성공했다고 알린다 — 이 화면이 숨겨지면 폼을 새로 만든다(ResetAfterSave 밖이면 아무 일 없음) */
export const useResetAfterSave = () => useContext(MarkSaved);
