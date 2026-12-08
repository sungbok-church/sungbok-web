'use client';

// 미리보기 틀의 한 메뉴 화면 — 메뉴마다 파일을 나눠 그 메뉴의 공개 부품만 받는다(PreviewFrame 의 useView, 2026-12-08 점검 — 전에는
// 틀 하나가 13종을 모두 받았다). 저장 전 값을 공개 화면과 같은 변환으로 그린다.
import type { PreviewPayload } from '@/domains/admin/lib/preview';
import { HOME_HERO_DEFAULT_ALT, type HomeHeroData } from '@/domains/home/api/homeHero';
import { HomeHero } from '@/domains/home/components/widgets/HomeHero';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { toUploadedPhoto } from '@/shared/lib/uploadedPhoto';
import { parseYoutubeVideoId } from '@/shared/lib/youtube';

export default function HomeHeroPreview({
  payload,
}: {
  payload: Extract<PreviewPayload, { menu: 'home-hero' }>;
}) {
  const v = payload.values;
  const photo = v.photo ? toUploadedPhoto(readSupabaseEnv()?.url ?? '', v.photo) : null;
  if (!photo) return null;
  const videoId = v.kind === 'YOUTUBE' ? (parseYoutubeVideoId(v.video) ?? null) : null;
  const hero: HomeHeroData = {
    kind: videoId ? 'youtube' : 'photo',
    photo,
    alt: v.photo?.alt || HOME_HERO_DEFAULT_ALT,
    videoId,
  };
  // 첫 화면만(LP 턴테이블은 홈 화면 home_page 로 옮겼다 — 2026-12-07)
  return <HomeHero hero={hero} />;
}
