'use client';

import { PreviewIframe } from '@/domains/admin/components/features/PreviewIframe';
import {
  type PreviewWidth,
  previewPx,
  PreviewWidthToggle,
} from '@/domains/admin/components/features/PreviewWidthToggle';
import type { PreviewPayload } from '@/domains/admin/lib/preview';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/shared/components/ui/dialog';
import { EyeIcon } from 'lucide-react';
import { useOnHide } from '@/shared/lib/hooks/useOnHide';
import { useState } from 'react';

/**
 * 콘텐츠 [미리보기](설계 6.10 — 사용자 결정 2026-11-20) — 화면 전체를 덮는 창에 공개 화면 모양을 그린다. 위쪽 막대에서
 * PC · 태블릿 · 휴대폰 폭을 바꾸면 틀(iframe)의 폭이 바뀌어 실제 기기처럼 배치가 바뀐다.
 * 저장하지 않은 지금 값을 틀에 보낸다(postMessage, 같은 출처) — 서버에 아무것도 남기지 않는다. 칸을 고치면 다시 보낸다.
 */
export const PreviewDialog = ({
  payload,
  disabled,
}: {
  /** 메뉴와 저장 전 값 — 그릴 수 없으면(대표 사진이 아직 없음 등) null, 단추는 보이되 누를 수 없다 */
  payload: PreviewPayload | null;
  disabled?: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const [width, setWidth] = useState<PreviewWidth>('pc');
  const round = useOnHide(() => setOpen(false));
  const px = previewPx(width);

  return (
    <Dialog key={round} open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button type="button" variant="outline" disabled={disabled || !payload} />}
      >
        <EyeIcon data-icon="inline-start" />
        미리보기
      </DialogTrigger>
      <DialogContent className="flex h-dvh w-screen max-w-none flex-col gap-0 rounded-none p-0 sm:max-w-none">
        <div className="flex items-center gap-2 border-b py-2 pr-12 pl-4">
          <DialogTitle>미리보기</DialogTitle>
          <PreviewWidthToggle className="mx-auto" value={width} onChange={setWidth} />
        </div>
        {/* 가운데 두기는 mx-auto — justify-center 면 틀이 칸보다 넓을 때(휴대폰에서 PC 폭) 왼쪽이 스크롤 밖으로 잘린다 */}
        <div className="bg-muted flex min-h-0 flex-1 overflow-auto">
          {open && payload && (
            // 폭은 테두리 안쪽(box-content) — 그래야 틀 안이 정확히 1280 · 768 · 375(2026-12-17)
            <PreviewIframe
              payload={payload}
              className="bg-background mx-auto box-content h-full shrink-0 border-x"
              style={{ width: px }}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
