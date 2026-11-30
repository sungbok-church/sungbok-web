'use client';

// 시안 전용 [미리보기] — 실제 PreviewDialog 와 같은 창(PC · 태블릿 · 휴대폰 폭)에 시안 틀(/admin/preview/form-preview)을 연다.
// 저장 전 값을 postMessage 로 보낸다. 확정 뒤에는 실제 PreviewDialog(home-hero) 에 LP 를 더해 쓴다.
import { PREVIEW_WIDTHS } from '@/domains/admin/lib/preview';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/shared/components/ui/dialog';
import { ToggleGroup, ToggleGroupItem } from '@/shared/components/ui/toggle-group';
import { EyeIcon } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { FRAME_READY, FRAME_VALUES } from './HeroFrame';

type Width = (typeof PREVIEW_WIDTHS)[number]['key'];

export const PreviewButton = ({ values }: { values: unknown }) => {
  const [open, setOpen] = useState(false);
  const [width, setWidth] = useState<Width>('pc');
  const frame = useRef<HTMLIFrameElement>(null);

  const send = useEffectEvent(() =>
    frame.current?.contentWindow?.postMessage(
      { type: FRAME_VALUES, values },
      window.location.origin
    )
  );

  useEffect(() => {
    if (!open) return;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) return;
      if ((event.data as { type?: string })?.type === FRAME_READY) send();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [open]);

  const content = JSON.stringify(values);
  useEffect(() => {
    if (open) send();
  }, [open, content]);

  const px = PREVIEW_WIDTHS.find(w => w.key === width)?.width ?? 1280;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button type="button" variant="outline" />}>
        <EyeIcon data-icon="inline-start" />
        미리보기
      </DialogTrigger>
      <DialogContent className="flex h-dvh w-screen max-w-none flex-col gap-0 rounded-none p-0 sm:max-w-none">
        <div className="flex items-center gap-2 border-b py-2 pr-12 pl-4">
          <DialogTitle>미리보기</DialogTitle>
          <ToggleGroup
            className="mx-auto"
            size="sm"
            aria-label="화면 폭"
            value={[width]}
            onValueChange={next => {
              const key = PREVIEW_WIDTHS.find(w => w.key === next[0])?.key;
              if (key) setWidth(key);
            }}
          >
            {PREVIEW_WIDTHS.map(w => (
              <ToggleGroupItem key={w.key} value={w.key}>
                {w.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <div className="bg-muted flex min-h-0 flex-1 overflow-auto">
          <iframe
            ref={frame}
            title="미리보기 화면"
            src="/admin/preview/form-preview"
            className="bg-background mx-auto h-full shrink-0 border-x"
            style={{ width: px }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
};
