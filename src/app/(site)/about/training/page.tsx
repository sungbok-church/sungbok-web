import { loadTraining } from '@/domains/about/api/aboutListsLoad.server';
import { TrainingPath } from '@/domains/about/components/widgets/TrainingPath';

// 값은 관리자 «교회소개 › 양육·훈련»(서버 캐시 — 저장하면 바로)
export default async function Page() {
  return <TrainingPath stages={await loadTraining()} />;
}
