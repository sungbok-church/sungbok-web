import { loadStaff } from '@/domains/about/api/aboutListsLoad.server';
import { loadPastors } from '@/domains/about/api/pastorsLoad.server';
import { StaffList } from '@/domains/about/components/widgets/StaffList';

// 맨 위 담임목사 칸은 관리자 «원로 · 담임목사», 명단은 «섬기는 이들»(서버 캐시 — 저장하면 바로)
export default async function Page() {
  const [pastors, members] = await Promise.all([loadPastors(), loadStaff()]);
  return <StaffList lead={pastors.LEAD} members={members} />;
}
