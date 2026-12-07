'use client';

import { refreshChannelPlaylists } from '@/domains/admin/api/actions/worshipVideoActions';
import { notifyResult } from '@/domains/admin/lib/notify';
import { Button } from '@/shared/components/ui/button';
import { Spinner } from '@/shared/components/ui/spinner';
import { RefreshCwIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ComponentProps, useTransition } from 'react';

/**
 * 교회 채널의 재생목록을 지금 다시 받는다(유튜브 1단위 — refreshChannelPlaylists). 받으면 화면을 새로 읽어 목록 · 받은 시각이
 * 바뀐다. «예배 영상» 목록 머리와 [재생목록 넣기] 고르기 안에서 같이 쓴다.
 */
export const ChannelRefreshButton = ({
  label = '새로 고침',
  ...props
}: { label?: string } & Omit<ComponentProps<typeof Button>, 'onClick' | 'children'>) => {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button
      type="button"
      {...props}
      disabled={pending || props.disabled}
      onClick={() =>
        start(async () => {
          const result = await refreshChannelPlaylists();
          notifyResult(result);
          if (result.ok) router.refresh();
        })
      }
    >
      {pending ? <Spinner data-icon="inline-start" /> : <RefreshCwIcon data-icon="inline-start" />}
      {label}
    </Button>
  );
};
