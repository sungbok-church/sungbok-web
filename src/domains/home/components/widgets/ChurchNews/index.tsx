import { ArrowRight } from 'lucide-react';
import { Photo } from '@/shared/components/features/Photo';
import { YoutubeThumb } from '@/shared/components/features/YoutubeThumb';
import Link from 'next/link';

import type { HomeNewsData, HomeNewsImage } from '@/domains/home/api/homeNews';
import { Section } from '@/domains/home/components/features/Section';
import { SectionTitle } from '@/domains/home/components/features/SectionTitle';
import { Reveal } from '@/shared/components/features/Reveal';

// 분류 이름은 관리자가 짓는다(길이가 정해져 있지 않다) — 알약 안에서 꺾이지 않고, 아주 길면 말줄임
const CHIP = 'bg-b1-accent-soft text-b1-accent max-w-[10em] shrink-0 truncate whitespace-nowrap';

/** 앨범 표지(올린 사진) 또는 성복의 뜰 영상 썸네일(16:9 만 — 4:3 썸네일의 검은 띠가 보이지 않게) */
const Cover = ({
  image,
  sizes,
  className,
}: {
  image: HomeNewsImage;
  sizes: string;
  className: string;
}) =>
  image.type === 'photo' ? (
    <Photo src={image.photo} alt="" fill sizes={sizes} className={className} />
  ) : (
    <YoutubeThumb src={image.src} alt="" wide fill sizes={sizes} className={className} />
  );

/**
 * 홈 '교회 소식' 섹션 — 성복의 뜰 · 교회앨범의 최신 공개 글(homeNewsLoad.server, 2026-12-07).
 * 좌측 헤드라인(가장 최근 글) + 우측 카드(다음 4개) + 우측 정렬 더보기 링크. 글이 없으면 그리지 않는다.
 * 헤드라인은 우측 카드 컬럼 높이에 맞춰 채운다(md:items-stretch + h-full). 그림은 옆 제목과 같은 내용이라 대체 글을 비운다.
 */
export const ChurchNews = ({ news }: { news: HomeNewsData | null }) => {
  if (!news) return null;
  const { headline, cards } = news;

  // 다음세대 하늘이 흰(#f6fafe = --color-b1-bg)으로 완결돼 내려오므로, 여기는 순수 흰 위에서 시작한다(경계 없음).
  return (
    <Section>
      <Reveal>
        <SectionTitle tier="editorial" eyebrow="● CHURCH NEWS" title="교회 소식" />
      </Reveal>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-stretch md:gap-8">
        {/* 좌측 헤드라인 */}
        <Reveal className="md:col-span-5">
          <Link href={headline.href} className="group block h-full no-underline">
            <div className="bg-b1-placeholder relative h-full min-h-[320px] overflow-hidden rounded-2xl">
              <Cover
                image={headline.image}
                sizes="(max-width:768px) 100vw, 42vw"
                className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
              {headline.category && (
                <div className="absolute top-5 left-5 flex">
                  <span className={`text-caption rounded-full px-2 py-[3px] font-bold ${CHIP}`}>
                    {headline.category}
                  </span>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 p-6">
                <div className="b1-mono text-caption mb-2 text-white/75">{headline.date}</div>
                <h3 className="m-0 line-clamp-3 text-[22px] leading-[1.28] font-bold tracking-[-0.02em] text-white md:text-[27px]">
                  {headline.title}
                </h3>
              </div>
            </div>
          </Link>
        </Reveal>

        {/* 우측 카드 뉴스 */}
        <div className="flex flex-col md:col-span-7">
          <div className="flex flex-col gap-3">
            {cards.map((p, i) => (
              <Reveal key={p.href} delay={i * 60}>
                <Link
                  href={p.href}
                  className="b1-card-hover border-b1-border bg-b1-surface group flex items-stretch gap-4 overflow-hidden rounded-2xl border no-underline"
                >
                  <div className="bg-b1-placeholder relative w-[100px] shrink-0 self-stretch overflow-hidden sm:w-[120px]">
                    <Cover
                      image={p.image}
                      sizes="120px"
                      className="object-cover transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-center py-3.5 pr-1 pl-1">
                    <div className="mb-1 flex items-center gap-2">
                      {p.category && (
                        <span
                          className={`text-caption rounded-full px-2 py-[2px] font-bold ${CHIP}`}
                        >
                          {p.category}
                        </span>
                      )}
                      <span className="b1-mono text-b1-muted text-caption shrink-0">{p.date}</span>
                    </div>
                    <div className="text-b1-text group-hover:text-b1-accent text-body-sm line-clamp-2 font-bold tracking-[-0.01em] transition-colors">
                      {p.title}
                    </div>
                  </div>
                  <ArrowRight
                    size={15}
                    strokeWidth={2}
                    className="text-b1-muted mr-4 shrink-0 self-center transition-transform duration-300 group-hover:translate-x-0.5"
                  />
                </Link>
              </Reveal>
            ))}
          </div>

          {/* 더 보기 — 우측 정렬 텍스트 링크 */}
          <Reveal delay={260}>
            <div className="mt-3 flex justify-end">
              <Link
                href="/news"
                className="b1-link text-b1-sub hover:text-b1-accent text-caption flex items-center gap-1.5 font-semibold no-underline"
              >
                교회 소식 더 보기
                <ArrowRight size={14} strokeWidth={2.2} />
              </Link>
            </div>
          </Reveal>
        </div>
      </div>
    </Section>
  );
};
