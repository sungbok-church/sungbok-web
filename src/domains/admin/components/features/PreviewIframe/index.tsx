'use client';

import {
  ADMIN_PREVIEW_PATH,
  PREVIEW_MARK,
  type PreviewPayload,
  PREVIEW_READY,
  PREVIEW_SCROLL,
  PREVIEW_VALUES,
  type PreviewSpot,
  type PreviewTarget,
  readPreviewMessage,
} from '@/domains/admin/lib/preview';
import { useEffect, useEffectEvent, useRef } from 'react';

/**
 * 미리보기 틀(iframe) — 공개 화면 모양을 그리는 주소(/admin/preview/<메뉴>)를 열고, 틀이 준비됐다고 알리면 값을 보낸다
 * (postMessage, 같은 출처 — 서버에 아무것도 남기지 않는다). 값이 바뀌면 다시 보낸다. [미리보기] 창과 상세 화면이 같이 쓴다.
 */
/** 값 보내기를 묶는 시간 — 치는 사이(보통 0.1초 안팎)에는 보내지 않고, 멈추면 바로 미리보기가 따라온다 */
const SEND_DELAY_MS = 120;

export const PreviewIframe = ({
  payload,
  className,
  style,
  title = '미리보기 화면',
  target,
  spot,
  scale = 1,
}: {
  /** 고치는 자리 — 바뀌면 틀이 그 자리로 옮긴다(수정 화면의 탭) */
  target?: PreviewTarget;
  /** 고치는 칸 · 탭의 자리 — 틀이 테두리와 칸 이름을 붙인다(수정 화면만. null 이면 지운다) */
  spot?: PreviewSpot | null;
  /** 틀이 줄어 보이는 비율 — 이름표 글자를 화면에서 같은 크기로 */
  scale?: number;
  payload: PreviewPayload;
  /** 틀의 이름(낭독기) */
  title?: string;
  className?: string;
  style?: React.CSSProperties;
}) => {
  const frame = useRef<HTMLIFrameElement>(null);
  // 중괄호 몸통으로 — `() => …postMessage(…)` 는 꼬리 호출이라 Safari(JavaScriptCore 는 strict 꼬리 호출에서 부른 쪽 기록을
  // 지운다)가 setTimeout 에서 부르면 보낸 창(event.source)을 틀 자신으로 적고, 틀은 부모가 보낸 것이 아니라며 버렸다(2026-12-13 —
  // Safari 에서 칸을 고쳐도 미리보기가 그대로이던 것). 아래 보내는 함수들도 모두 같은 까닭으로 return 없이 부른다
  const send = useEffectEvent(() => {
    frame.current?.contentWindow?.postMessage(
      { type: PREVIEW_VALUES, ...payload },
      window.location.origin
    );
  });
  // 고치는 자리 — 틀이 새로 열렸을 때 · 자리가 바뀔 때만(글자를 칠 때마다 보내면 보던 자리에서 튕긴다)
  const sendTarget = useEffectEvent(() => {
    if (target)
      frame.current?.contentWindow?.postMessage(
        { type: PREVIEW_SCROLL, target },
        window.location.origin
      );
  });

  const sendMark = useEffectEvent(() => {
    if (spot !== undefined)
      frame.current?.contentWindow?.postMessage(
        { type: PREVIEW_MARK, spot, scale },
        window.location.origin
      );
  });

  // 틀이 준비됐다고 알리면 지금 값을 보낸다(틀을 새로 열 때마다)
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) return;
      if (readPreviewMessage(event, window.location.origin)?.type === PREVIEW_READY) {
        send();
        sendTarget();
        sendMark();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // 값이 바뀌면 다시 보낸다 — 부모가 그릴 때마다 새 객체를 넘기므로 내용(글자)으로 비교한다
  // 글자를 칠 때마다 보내지 않고 멈춘 뒤 한 번(SEND_DELAY_MS) — 같은 출처 틀은 이 창과 같은 일꾼(메인 스레드)이라, 틀이 공개
  // 화면을 통째로 다시 그리는 일이 곧 타이핑 지연이 된다(2026-12-08 점검). 틀이 준비됐을 때(위)는 바로 보낸다
  const content = JSON.stringify(payload);
  // 값을 기다리는 동안 바뀐 표시는 값 뒤에 — 줄을 더하거나 이름을 채우면 줄 번호로 정한 자리가 아직 옛 화면의 다른 줄을 가리킨다
  const valuesPending = useRef(false);
  const markPending = useRef(false);
  useEffect(() => {
    valuesPending.current = true;
    const timer = setTimeout(() => {
      valuesPending.current = false;
      send();
      if (markPending.current) {
        markPending.current = false;
        sendMark();
      }
    }, SEND_DELAY_MS);
    return () => clearTimeout(timer);
  }, [content]);
  // 고치는 자리가 바뀌면 그 자리로
  useEffect(() => {
    sendTarget();
  }, [target]);
  // 고치는 칸이 바뀌거나 틀의 비율이 바뀌면 표시를 다시
  const spotKey = spot ? `${spot.name}\n${spot.label}` : spot;
  useEffect(() => {
    if (valuesPending.current) markPending.current = true;
    else sendMark();
  }, [spotKey, scale]);

  return (
    <iframe
      ref={frame}
      title={title}
      // 값은 메시지로 — 틀은 메뉴만 안다
      src={`${ADMIN_PREVIEW_PATH}${payload.menu}`}
      className={className}
      style={style}
    />
  );
};
