import { loadChurchHistory } from '@/domains/about/api/aboutListsLoad.server';
import { HistoryTimeline } from '@/domains/about/components/widgets/HistoryTimeline';

// 연혁 — 관리자 «교회소개 › 연혁»(서버 캐시 — 저장하면 바로)
export default async function Page() {
  return <HistoryTimeline pages={await loadChurchHistory()} />;
}
