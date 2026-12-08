import { Reveal } from '@/shared/components/features/Reveal';
import type { ChurchLocation } from '@/shared/api/churchLocation';

const CHURCH = {
  name: '성복교회',
  wordmark: 'SUNGBOK',
  copyright: '© 2026 성복교회. All rights reserved.',
} as const;

const Dot = () => <span className="text-b1-border px-2.5">·</span>;

/** 전화 · 메일 · 주소는 관리자 «찾아오시는 길», 담임목사 이름은 «원로 · 담임목사» 의 값(사이트 틀이 읽어 넘긴다) */
export const Footer = ({
  location,
  pastorName,
}: {
  location: ChurchLocation;
  pastorName: string;
}) => (
  <footer
    data-site-footer
    className="bg-b1-surface border-t-b1-border relative z-10 border-t px-5 py-16 text-center md:py-20"
  >
    <Reveal>
      <div className="text-b1-text text-[26px] font-bold tracking-[-0.01em] md:text-[30px]">
        {CHURCH.name}
        <span className="b1-mono text-b1-muted text-eyebrow ml-2 align-middle font-medium tracking-[0.12em]">
          {CHURCH.wordmark}
        </span>
      </div>

      <p className="text-b1-sub text-caption md:text-body-sm mx-auto mt-5 flex max-w-[640px] flex-wrap items-center justify-center leading-[1.9] break-words">
        <span>담임목사 {pastorName}</span>
        <Dot />
        <a href={location.phoneHref} className="hover:text-b1-text transition-colors">
          {location.phone}
        </a>
        {location.email && (
          <>
            <Dot />
            <a href={`mailto:${location.email}`} className="hover:text-b1-text transition-colors">
              {location.email}
            </a>
          </>
        )}
        <Dot />
        <span>{location.address}</span>
      </p>

      <div className="b1-mono text-b1-muted text-caption mt-8 tracking-[0.04em]">
        {CHURCH.copyright}
      </div>
    </Reveal>
  </footer>
);
