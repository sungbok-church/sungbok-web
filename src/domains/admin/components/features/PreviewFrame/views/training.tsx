'use client';

// 미리보기 틀의 한 메뉴 화면 — 메뉴마다 파일을 나눠 그 메뉴의 공개 부품만 받는다(PreviewFrame 의 useView, 2026-12-08 점검 — 전에는
// 틀 하나가 13종을 모두 받았다). 저장 전 값을 공개 화면과 같은 변환으로 그린다.
import type { PreviewPayload } from '@/domains/admin/lib/preview';
import { trainingWeeks } from '@/domains/admin/lib/previewSpot';
import { trainingStages } from '@/domains/about/api/training';
import { TrainingPath } from '@/domains/about/components/widgets/TrainingPath';

export default function TrainingPreview({
  payload,
}: {
  payload: Extract<PreviewPayload, { menu: 'training' }>;
}) {
  // 양육·훈련 — 주가 비었거나 숫자가 아닌 과정은 빠진다(저장 때 막힌다). 남는 것이 없으면 공개 화면처럼 기본값
  const stages = trainingStages(
    payload.values.stages.map(s => ({
      title: s.title,
      courses: s.courses.map(c => ({ ...c, weeks: trainingWeeks(c.weeks) })),
    }))
  );
  return <TrainingPath stages={stages} />;
}
