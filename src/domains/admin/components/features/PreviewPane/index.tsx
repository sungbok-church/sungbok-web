'use client';

import { PreviewIframe } from '@/domains/admin/components/features/PreviewIframe';
import {
  type PreviewWidth,
  previewPx,
  PreviewWidthToggle,
} from '@/domains/admin/components/features/PreviewWidthToggle';
import type { PreviewPayload, PreviewSpot, PreviewTarget } from '@/domains/admin/lib/preview';
import { useLayoutEffect, useRef, useState } from 'react';

/**
 * 상세 화면의 공개 화면 미리보기(2026-12-01 사용자 — 좁은 칸에서 태블릿 모양으로 보이던 것을 고침). 틀은 고른 기기 폭
 * (PC 1280 · 태블릿 768 · 휴대폰 375) 그대로 그리고, 칸보다 넓으면 칸 폭에 맞게 줄여 보인다 — 실제 기기와 같은 배치를 한눈에.
 * 처음 폭은 칸에 맞춰 고른다(보통은 PC 를 줄여서 — 칸이 640px 아래면 태블릿, 480px 아래면 휴대폰. 글자가 너무 작게 줄지 않게). 칸 폭을 잰 뒤에 틀을 그린다.
 */
export const PreviewPane = ({
  payload,
  title,
  target,
  spot,
}: {
  payload: PreviewPayload;
  title: string;
  /** 고치는 자리(수정 화면의 탭) — 틀이 그 자리로 옮긴다 */
  target?: PreviewTarget;
  /** 고치는 칸 · 탭의 자리 — 틀이 테두리와 칸 이름을 붙인다 */
  spot?: PreviewSpot | null;
}) => {
  const [picked, setPicked] = useState<PreviewWidth | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [boxWidth, setBoxWidth] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setBoxWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const width: PreviewWidth =
    picked ?? (boxWidth === 0 || boxWidth >= 640 ? 'pc' : boxWidth >= 480 ? 'tablet' : 'phone');
  const px = previewPx(width);
  // 틀의 바깥 폭 = 안쪽 폭 + 양쪽 테두리 1px(box-content) — 줄일 때 테두리가 칸 밖으로 잘리지 않게
  const scale = Math.min(1, boxWidth / (px + 2));

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <PreviewWidthToggle className="self-end" value={width} onChange={setPicked} />
      <div
        ref={box}
        className="bg-muted relative h-[60dvh] overflow-hidden rounded-xl border lg:h-[75dvh]"
      >
        {boxWidth > 0 && (
          <PreviewIframe
            payload={payload}
            title={title}
            target={target}
            spot={spot}
            scale={scale}
            // 폭은 테두리 안쪽(box-content) — 테두리까지 1280 이면 안쪽이 1278 이라 1280 · 768 에서 바뀌는 모양이 안 보였다(2026-12-17)
            className="bg-background absolute top-0 left-1/2 box-content origin-top border-x"
            style={{
              width: px,
              height: `${100 / scale}%`,
              transform: `translateX(-50%) scale(${scale})`,
            }}
          />
        )}
      </div>
    </div>
  );
};
