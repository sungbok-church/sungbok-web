'use client';

// 미리보기 틀의 한 메뉴 화면 — 메뉴마다 파일을 나눠 그 메뉴의 공개 부품만 받는다(PreviewFrame 의 useView, 2026-12-08 점검 — 전에는
// 틀 하나가 13종을 모두 받았다). 저장 전 값을 공개 화면과 같은 변환으로 그린다.
import type { PreviewPayload } from '@/domains/admin/lib/preview';

import { WorshipListPreview } from '../WorshipListPreview';

export default function WorshipVideosPreview({
  payload,
}: {
  payload: Extract<PreviewPayload, { menu: 'worship-videos' }>;
}) {
  return <WorshipListPreview values={payload.values} />;
}
