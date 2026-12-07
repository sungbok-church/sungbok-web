import { loadPastors } from '@/domains/about/api/pastorsLoad.server';
import { PastorIntro } from '@/domains/about/components/widgets/PastorIntro';

// 값은 관리자 «교회소개 › 원로 · 담임목사»(서버 캐시 — 저장하면 바로 바뀐다)
export default async function Page() {
  const pastors = await loadPastors();
  return <PastorIntro pastor={pastors.EMERITUS} />;
}
