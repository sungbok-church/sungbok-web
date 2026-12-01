'use client';

import { PreviewIframe } from '@/domains/admin/components/features/PreviewIframe';
import {
  type PreviewWidth,
  previewPx,
  PreviewWidthToggle,
} from '@/domains/admin/components/features/PreviewWidthToggle';
import type { PreviewPayload } from '@/domains/admin/lib/preview';
import { useLayoutEffect, useRef, useState } from 'react';

/**
 * 상세 화면의 공개 화면 미리보기(2026-12-01 사용자 — 좁은 칸에서 태블릿 모양으로 보이던 것을 고침). 틀은 고른 기기 폭
 * (PC 1280 · 태블릿 768 · 휴대폰 375) 그대로 그리고, 칸보다 넓으면 칸 폭에 맞게 줄여 보인다 — 실제 기기와 같은 배치를 한눈에.
 * 처음 폭은 칸에 맞춰 고른다(넓은 칸은 PC, 휴대폰처럼 좁은 칸은 휴대폰 — 아주 작게 줄지 않게). 칸 폭을 잰 뒤에 틀을 그린다.
 */
export const PreviewPane = ({ payload, title }: { payload: PreviewPayload; title: string }) => {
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
  const width: PreviewWidth = picked ?? (boxWidth >= 768 || boxWidth === 0 ? 'pc' : 'phone');
  const px = previewPx(width);
  const scale = Math.min(1, boxWidth / px);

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
            className="bg-background absolute top-0 left-1/2 origin-top border-x"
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
