'use client';

import {
  ADMIN_PREVIEW_PATH,
  type PreviewPayload,
  PREVIEW_READY,
  PREVIEW_SCROLL,
  PREVIEW_VALUES,
  type PreviewTarget,
  readPreviewMessage,
} from '@/domains/admin/lib/preview';
import { useEffect, useEffectEvent, useRef } from 'react';

/**
 * 미리보기 틀(iframe) — 공개 화면 모양을 그리는 주소(/admin/preview/<메뉴>)를 열고, 틀이 준비됐다고 알리면 값을 보낸다
 * (postMessage, 같은 출처 — 서버에 아무것도 남기지 않는다). 값이 바뀌면 다시 보낸다. [미리보기] 창과 상세 화면이 같이 쓴다.
 */
export const PreviewIframe = ({
  payload,
  className,
  style,
  title = '미리보기 화면',
  target,
}: {
  /** 고치는 자리 — 바뀌면 틀이 그 자리로 옮긴다(수정 화면의 탭) */
  target?: PreviewTarget;
  payload: PreviewPayload;
  /** 틀의 이름(낭독기) */
  title?: string;
  className?: string;
  style?: React.CSSProperties;
}) => {
  const frame = useRef<HTMLIFrameElement>(null);
  const send = useEffectEvent(() =>
    frame.current?.contentWindow?.postMessage(
      { type: PREVIEW_VALUES, ...payload },
      window.location.origin
    )
  );
  // 고치는 자리 — 틀이 새로 열렸을 때 · 자리가 바뀔 때만(글자를 칠 때마다 보내면 보던 자리에서 튕긴다)
  const sendTarget = useEffectEvent(() => {
    if (target)
      frame.current?.contentWindow?.postMessage(
        { type: PREVIEW_SCROLL, target },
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
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // 값이 바뀌면 다시 보낸다 — 부모가 그릴 때마다 새 객체를 넘기므로 내용(글자)으로 비교한다
  const content = JSON.stringify(payload);
  useEffect(() => {
    send();
  }, [content]);
  // 고치는 자리가 바뀌면 그 자리로
  useEffect(() => {
    sendTarget();
  }, [target]);

  return (
    <iframe
      ref={frame}
      title={title}
      // 부서는 부서마다 섹션 메뉴의 자리가 달라 slug 를 붙인다(틀은 주소의 slug 로 머리만 맞춘다 — 값은 메시지로)
      src={`${ADMIN_PREVIEW_PATH}${payload.menu}${payload.menu === 'departments' ? `?slug=${payload.values.slug}` : ''}`}
      className={className}
      style={style}
    />
  );
};
