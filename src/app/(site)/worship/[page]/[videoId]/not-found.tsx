'use client';

import { VideoNotFound } from '@/domains/worship-video/components/features/VideoNotFound';
import { usePathname } from 'next/navigation';

// 목록에 없는 영상(지워졌거나 잘못된 주소) — 안내와 그 분류의 목록 링크. not-found 는 주소 값을 받지 못해 주소에서 읽는다
export default function NotFound() {
  const page = usePathname().split('/')[2] ?? 'sunday';
  return <VideoNotFound page={page} />;
}
