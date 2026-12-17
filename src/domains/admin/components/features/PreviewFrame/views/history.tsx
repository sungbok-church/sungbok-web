'use client';

// 미리보기 틀의 한 메뉴 화면 — 메뉴마다 파일을 나눠 그 메뉴의 공개 부품만 받는다(PreviewFrame 의 useView, 2026-12-08 점검 — 전에는
// 틀 하나가 13종을 모두 받았다). 저장 전 값을 공개 화면과 같은 변환으로 그린다.
import type { PreviewPayload } from '@/domains/admin/lib/preview';
import { historyTextPreview } from '@/domains/admin/lib/historyText';
import { historyPages } from '@/domains/about/api/history';
import { HistoryTimeline } from '@/domains/about/components/widgets/HistoryTimeline';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { useMemo } from 'react';

export default function HistoryPreview({
  payload,
}: {
  payload: Extract<PreviewPayload, { menu: 'history' }>;
}) {
  // 연혁 — 공개 화면과 같은 변환(historyPages). 연도가 네 자리 숫자가 아니면 그 해는 빠지고(저장 때 막힌다), 내용은 맞는 줄만
  // 값이 그대로면 같은 배열 — 자리 표시만 바뀔 때 공개 부품이 넘기기 · 스크롤 관찰을 다시 시작하지 않게
  const pages = useMemo(() => {
    const v = payload.values.pages;
    return historyPages(
      v.map(p => ({
        photo: p.photo?.path ?? null,
        legacy: p.photo ? null : p.legacy,
        era: p.era,
        alt: p.alt,
        years: p.years.flatMap(y =>
          /^\d{4}$/.test(y.year.trim())
            ? [
                {
                  year: Number(y.year.trim()),
                  joined: y.joined,
                  entries: historyTextPreview(y.content),
                },
              ]
            : []
        ),
      })),
      v.flatMap(p => (p.photo ? [{ ...p.photo, variants: p.photo.variants ?? null }] : [])),
      readSupabaseEnv()?.url ?? ''
    );
  }, [payload]);
  return <HistoryTimeline pages={pages} />;
}
