import { loadPastors } from '@/domains/about/api/pastorsLoad.server';
import { StaffList } from '@/domains/about/components/widgets/StaffList';

// 맨 위 담임목사 칸은 관리자 «원로 · 담임목사» 의 값
export default async function Page() {
  const pastors = await loadPastors();
  return <StaffList lead={pastors.LEAD} />;
}
