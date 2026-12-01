import { WorshipTimesTable } from '@/domains/home/components/widgets/WorshipTimes/WorshipTimesTable';
import { Section } from '@/domains/home/components/features/Section';
import { SectionTitle } from '@/domains/home/components/features/SectionTitle';
import { Reveal } from '@/shared/components/features/Reveal';
import type { WorshipServiceSummary } from '@/domains/home/data/worshipTimes';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

/**
 * 홈 «이번 주 예배» — 예배가 없으면(관리자가 모두 지웠거나 빌드 · 개발에서 DB 를 못 읽음) 표 대신 한 줄. 섹션은 늘 둔다 —
 * 히어로의 «예배 시간» 링크(#worship)가 갈 곳이 있게.
 */
export const WorshipTimes = ({ services }: { services: readonly WorshipServiceSummary[] }) => {
  return (
    <Section id="worship">
      <Reveal>
        <SectionTitle
          title="이번 주 예배"
          eyebrow="● WORSHIP"
          action={
            <Link
              href="/location"
              className="b1-link text-b1-sub text-body font-medium no-underline"
            >
              찾아오시는 길
              <ArrowRight size={15} strokeWidth={2} />
            </Link>
          }
        />
      </Reveal>

      {services.length > 0 ? (
        <WorshipTimesTable services={services} />
      ) : (
        <p className="text-b1-sub text-body m-0">예배 시간을 준비하고 있습니다.</p>
      )}
    </Section>
  );
};
