'use client';

// 미리보기 틀의 한 메뉴 화면 — 메뉴마다 파일을 나눠 그 메뉴의 공개 부품만 받는다(PreviewFrame 의 useView, 2026-12-08 점검 — 전에는
// 틀 하나가 13종을 모두 받았다). 저장 전 값을 공개 화면과 같은 변환으로 그린다.
import type { PreviewPayload } from '@/domains/admin/lib/preview';
import { toPastor } from '@/domains/about/api/pastors';
import { PastorIntro } from '@/domains/about/components/widgets/PastorIntro';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { toUploadedPhoto } from '@/shared/lib/uploadedPhoto';

export default function PastorsPreview({
  payload,
}: {
  payload: Extract<PreviewPayload, { menu: 'pastors' }>;
}) {
  const v = payload.values;
  const base = readSupabaseEnv()?.url ?? '';
  // 교회소개 › 원로목사 · 담임목사의 편지지(사진 · 서명을 올리지 않았으면 레포의 그림)
  return (
    <PastorIntro
      pastor={toPastor({
        ...v,
        photo: v.photo ? toUploadedPhoto(base, v.photo) : null,
        sign: v.sign ? toUploadedPhoto(base, v.sign) : null,
      })}
    />
  );
}
