import type { ListFile } from '@/domains/admin/lib/listThumb';
import { Photo } from '@/shared/components/features/Photo';
import { YoutubeThumb } from '@/shared/components/features/YoutubeThumb';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { toUploadedPhoto } from '@/shared/lib/uploadedPhoto';
import { cn } from '@/shared/lib/utils';
import { FileTextIcon } from 'lucide-react';
import { youtubeThumbUrl } from '@/shared/lib/youtube';

/**
 * 콘텐츠 목록의 작은 그림(2026-11-30 C안 — 공개 목록처럼) — 올린 그림의 첫 장 · 유튜브 썸네일 · 파일 표시. 옆 제목과 같은 내용이라
 * 대체 글은 비운다. 화면 아래쪽 줄은 보일 때 싣는다(next/image 기본 lazy).
 */
export const ListThumb = (
  props:
    | { kind: 'image'; file: ListFile | null }
    | { kind: 'youtube'; videoId: string | null }
    | { kind: 'file' }
) => {
  const box = 'bg-muted relative block shrink-0 overflow-hidden rounded-md border';
  if (props.kind === 'file')
    return (
      <span
        aria-hidden
        className={cn(box, 'text-primary bg-background grid h-12 w-10 place-items-center')}
      >
        <FileTextIcon />
      </span>
    );
  if (props.kind === 'youtube')
    return (
      <span aria-hidden className={cn(box, 'aspect-video w-24')}>
        {props.videoId && (
          <YoutubeThumb
            src={youtubeThumbUrl(props.videoId, 'mqdefault')}
            alt=""
            fill
            sizes="96px"
            className="object-cover"
          />
        )}
      </span>
    );
  const photo = props.file ? toUploadedPhoto(readSupabaseEnv()?.url ?? '', props.file) : null;
  return (
    <span aria-hidden className={cn(box, 'aspect-[4/3] w-16')}>
      {photo && <Photo src={photo} alt="" fill sizes="64px" className="object-cover" />}
    </span>
  );
};
