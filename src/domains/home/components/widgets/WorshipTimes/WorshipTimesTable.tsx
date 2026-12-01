import { WorshipTimesDesktop } from '@/domains/home/components/widgets/WorshipTimes/desktop';
import { WorshipTimesMobile } from '@/domains/home/components/widgets/WorshipTimes/mobile';
import { buildWorshipTable, type WorshipServiceSummary } from '@/domains/home/data/worshipTimes';

/**
 * 예배 시간표(제목 없이 표만) — 홈 «이번 주 예배» 섹션과 찾아오시는 길 페이지가 함께 쓴다. 값은 DB(관리자 «예배 시간표»).
 * 휴대폰·태블릿: 그룹 리스트 / PC(lg 이상): 정류장 타임라인 — 타임라인은 1024 미만에서 열이 좁아 줄이 깨진다.
 */
export const WorshipTimesTable = ({ services }: { services: readonly WorshipServiceSummary[] }) => {
  const table = buildWorshipTable(services);
  return (
    <>
      <div className="lg:hidden">
        <WorshipTimesMobile table={table} />
      </div>
      <div className="hidden lg:block">
        <WorshipTimesDesktop table={table} />
      </div>
    </>
  );
};
