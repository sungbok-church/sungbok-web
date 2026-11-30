import { WorshipTimesTable } from '@/domains/home/components/widgets/WorshipTimes/WorshipTimesTable';
import { Section } from '@/domains/home/components/features/Section';
import { SectionTitle } from '@/domains/home/components/features/SectionTitle';
import { Reveal } from '@/shared/components/features/Reveal';
import type { WorshipServiceSummary } from '@/domains/home/data/worshipTimes';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

/** 홈 «이번 주 예배» — 예배를 못 읽었으면(빌드 · 개발에서 DB 실패) 섹션째 그리지 않는다 */
export const WorshipTimes = ({ services }: { services: readonly WorshipServiceSummary[] }) => {
  if (services.length === 0) return null;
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

      <WorshipTimesTable services={services} />
    </Section>
  );
};
