'use client';

// 미리보기 틀의 한 메뉴 화면 — 메뉴마다 파일을 나눠 그 메뉴의 공개 부품만 받는다(PreviewFrame 의 useView, 2026-12-08 점검 — 전에는
// 틀 하나가 13종을 모두 받았다). 저장 전 값을 공개 화면과 같은 변환으로 그린다.
import type { PreviewPayload } from '@/domains/admin/lib/preview';
import { Directions } from '@/domains/location/components/widgets/Directions';
import { toChurchLocation } from '@/shared/api/churchLocation';

// 찾아오시는 길 › 오시는 길 본문(지도 · 주소 · 주차 · 대중교통 · 전화)
export default function LocationPreview({
  payload,
}: {
  payload: Extract<PreviewPayload, { menu: 'location' }>;
}) {
  return <Directions location={toChurchLocation(payload.values)} />;
}
