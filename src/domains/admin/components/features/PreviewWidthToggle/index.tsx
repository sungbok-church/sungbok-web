'use client';

import { PREVIEW_WIDTHS } from '@/domains/admin/lib/preview';
import { ToggleGroup, ToggleGroupItem } from '@/shared/components/ui/toggle-group';

export type PreviewWidth = (typeof PREVIEW_WIDTHS)[number]['key'];

export const previewPx = (width: PreviewWidth) =>
  PREVIEW_WIDTHS.find(w => w.key === width)?.width ?? 1280;

/** 미리보기 기기 폭 고르기(PC · 태블릿 · 휴대폰) — [미리보기] 창과 상세 화면의 미리보기가 같이 쓴다 */
export const PreviewWidthToggle = ({
  value,
  onChange,
  className,
}: {
  value: PreviewWidth;
  onChange: (width: PreviewWidth) => void;
  className?: string;
}) => (
  <ToggleGroup
    className={className}
    size="sm"
    aria-label="미리보기 화면 폭"
    value={[value]}
    // 누른 것을 다시 누르면 빈 값이 온다 — 하나는 늘 골라져 있게 그대로 둔다
    onValueChange={next => {
      const key = PREVIEW_WIDTHS.find(w => w.key === next[0])?.key;
      if (key) onChange(key);
    }}
  >
    {PREVIEW_WIDTHS.map(w => (
      <ToggleGroupItem key={w.key} value={w.key}>
        {w.label}
      </ToggleGroupItem>
    ))}
  </ToggleGroup>
);
