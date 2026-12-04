'use client';

import { refreshChannelPlaylists } from '@/domains/admin/api/actions/worshipVideoActions';
import type { ChannelPlaylist } from '@/domains/admin/api/server/worshipVideos.server';
import { notifyResult } from '@/domains/admin/lib/notify';
import { Button } from '@/shared/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/shared/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/components/ui/popover';
import { Separator } from '@/shared/components/ui/separator';
import { Spinner } from '@/shared/components/ui/spinner';
import { PlusIcon, RefreshCwIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

/**
 * [재생목록 넣기] — 교회 채널의 재생목록을 이름으로 찾아 고른다(썸네일 · 영상 수). 목록은 DB 사본(매일 받는다) —
 * 유튜브에 방금 만든 재생목록이 없으면 [새로 고침](유튜브 1단위).
 */
export const PlaylistPicker = ({
  id,
  channel,
  exclude,
  onPick,
  disabled,
}: {
  /** 여는 단추의 id — 화면이 포커스를 옮길 때 */
  id?: string;
  channel: readonly ChannelPlaylist[];
  exclude: readonly string[];
  onPick: (p: ChannelPlaylist) => void;
  disabled?: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const router = useRouter();
  const refresh = () =>
    startRefresh(async () => {
      const result = await refreshChannelPlaylists();
      notifyResult(result);
      if (result.ok) router.refresh();
    });
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={<Button id={id} type="button" variant="outline" disabled={disabled} />}
      >
        <PlusIcon data-icon="inline-start" />
        재생목록 넣기
      </PopoverTrigger>
      <PopoverContent className="w-96 max-w-[calc(100vw-2rem)] p-0" align="start">
        <Command label="재생목록 찾기">
          <CommandInput placeholder="찾기" />
          <CommandList>
            <CommandEmpty>없음</CommandEmpty>
            <CommandGroup>
              {channel
                .filter(c => !exclude.includes(c.id))
                .map(c => (
                  <CommandItem
                    key={c.id}
                    value={`${c.title} ${c.id}`}
                    onSelect={() => {
                      onPick(c);
                      setOpen(false);
                    }}
                  >
                    {c.thumbnail && (
                      // eslint-disable-next-line @next/next/no-img-element -- 유튜브가 주는 썸네일 그대로(ADR 0013)
                      <img
                        src={c.thumbnail}
                        alt=""
                        className="aspect-video w-12 rounded object-cover"
                      />
                    )}
                    <span className="flex-1 truncate">{c.title}</span>
                    <span className="text-muted-foreground text-xs">영상 {c.count}편</span>
                  </CommandItem>
                ))}
            </CommandGroup>
          </CommandList>
        </Command>
        <Separator />
        <div className="p-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full justify-start"
            disabled={refreshing}
            onClick={refresh}
          >
            {refreshing ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <RefreshCwIcon data-icon="inline-start" />
            )}
            새로 고침
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
};
