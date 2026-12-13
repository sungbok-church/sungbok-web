// 처음 오신 분께 — 풀블리드 + 스크롤 고정 배경(background-attachment:fixed) + 글래스 카드.
// 상세 절차(등록·5주 과정)와 등록·문의 폼은 우하단 플로팅 패널(RegisterPanel)에서.
// 배경 사진 · 윗줄 · 제목 · 소개 글 · 등록 절차 · 새가족 과정은 관리자 «새가족 › 안내»(DB newcomer_guide) — 배경 사진이 비면 레포의
// 사진. 관리자 미리보기는 섹션(FirstVisitSection)과 창의 안내(GuideLists)를 따로 그린다.
// 홈의 지도 섹션은 찾아오시는 길 페이지로 옮겼다(ADR 0015) — 여기에는 주소 한 줄과 그 페이지 링크만 둔다.
// 고정 배경은 마우스 기기(pointer: fine)에서만 쓴다. iOS Safari(폰·아이패드)는 fixed 배경을 페이지 전체 높이에
// 맞춰 cover 해서 사진 한 귀퉁이만 수십 배 확대돼(흐릿한 색 덩어리) 보인다 — 터치 기기는 일반 스크롤 배경.
'use client';

import { ArrowRight, MapPin } from 'lucide-react';
import Link from 'next/link';
import { useRef } from 'react';

import repoBg from '@/assets/images/main/first-visit.webp';
import { eyebrowIsLatin, type NewcomerGuideData } from '@/domains/home/api/newcomerGuide';
import type { ChurchLocation } from '@/shared/api/churchLocation';
import { pickVariant } from '@/shared/lib/photoVariant';
import { useNearViewport } from '@/shared/lib/hooks/useNearViewport';
import { cn } from '@/shared/lib/utils';

import { SECTION } from './data';
import { MorphPanel, usePanelFlow } from './RegisterPanel';

// 사진 위의 조작 요소 — 기본 포커스 선(accent 반투명)은 어두운 사진·글래스 위에서 잘 안 보여 흰 선으로 둔다
const FOCUS_ON_PHOTO =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

/** 배경 그림 주소 — 올린 사진은 넓은 화면을 채우는 폭별 파일(고정 배경이라 화면 폭만큼), 없으면 레포의 사진 */
const BG_WIDTH = 1920;
const bgUrl = (bg: NewcomerGuideData['bg']) =>
  bg ? pickVariant(bg.variants, bg.src, BG_WIDTH) : repoBg.src;

export const FirstVisit = ({
  guide,
  location,
}: {
  guide: NewcomerGuideData;
  location: ChurchLocation;
}) => {
  const flow = usePanelFlow();
  return (
    <>
      <FirstVisitSection guide={guide} address={location.address} onOpen={flow.openPanel} />
      <MorphPanel flow={flow} guide={guide} contact={location} />
    </>
  );
};

/** 섹션 — 홈과 관리자 미리보기가 같이 쓴다(미리보기는 창 없이) */
export const FirstVisitSection = ({
  guide,
  address,
  onOpen,
}: {
  guide: NewcomerGuideData;
  /** 카드 아래 주소 한 줄(«찾아오시는 길» 의 값) */
  address: string;
  onOpen: () => void;
}) => {
  // CSS 배경은 화면 밖이어도 페이지를 열자마자 받는다 — 페이지 맨 아래 섹션이라 첫 화면과 회선을 다투지 않게
  // 두 화면 거리 안에 들어왔을 때 붙인다. 그 전에는 어두운 바탕(bg-b1-text)이 깔려 흰 글씨 대비를 지킨다.
  const sectionRef = useRef<HTMLElement>(null);
  const near = useNearViewport(sectionRef);
  return (
    <section
      ref={sectionRef}
      id="first-visit"
      // data-preview-spot — 관리자 «새가족 › 안내» 수정 화면에서 고치는 칸의 자리(미리보기가 테두리 + 칸 이름을 붙인다)
      data-preview-spot="bg"
      className="relative flex min-h-[80vh] items-center overflow-hidden"
    >
      <div
        aria-hidden
        className="bg-b1-text absolute inset-0 bg-cover bg-center pointer-fine:bg-fixed"
        style={near ? { backgroundImage: `url(${bgUrl(guide.bg)})` } : undefined}
      />
      <div aria-hidden className="absolute inset-0 bg-slate-950/35" />
      <div className="relative z-10 w-full px-[6vw]">
        <div className="mx-auto max-w-[1320px]">
          {/* 태블릿 · PC 에서는 카드 · 제목을 넓고 크게 — 고정 460px · 580px 도 좁았다(2026-12-01 사용자 두 번) */}
          <div
            data-preview-spot="intro"
            className="max-w-[460px] rounded-3xl border border-white/25 bg-white/10 p-8 text-white backdrop-blur-md md:max-w-[560px] md:p-10 lg:max-w-[640px] xl:max-w-[740px] xl:p-14 2xl:max-w-[820px] 2xl:p-16"
          >
            {/* 윗줄 — 영문이면 작은 고정폭 글꼴(«● NEW FAMILY»), 한글이면 13px 아래로 내려가지 않게 본문 글꼴. 점은 꾸밈 */}
            {guide.eyebrow && (
              <div
                data-preview-spot="eyebrow"
                className={cn(
                  'mb-4 text-white/80',
                  eyebrowIsLatin(guide.eyebrow)
                    ? 'b1-mono text-eyebrow tracking-[0.2em]'
                    : 'text-caption font-semibold'
                )}
              >
                <span aria-hidden>● </span>
                {guide.eyebrow}
              </div>
            )}
            <h2
              data-preview-spot="heading"
              className="text-h1 m-0 leading-[1.12] font-bold tracking-[-0.02em] break-words"
            >
              {guide.heading}
            </h2>
            {/* 관리자가 바꾼 줄은 그대로(pre-line), 긴 낱말은 끊는다 */}
            <p
              data-preview-spot="lead"
              className="text-body-sm xl:text-body mt-4 leading-[1.8] break-words whitespace-pre-line text-white/90"
            >
              {guide.lead}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2">
              <button
                type="button"
                onClick={onOpen}
                className={cn(
                  FOCUS_ON_PHOTO,
                  'text-b1-accent text-label inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 font-bold transition-transform hover:-translate-y-0.5'
                )}
              >
                {SECTION.ctaLabel}
                <ArrowRight size={16} />
              </button>
              <Link
                href="/location"
                className={cn(
                  FOCUS_ON_PHOTO,
                  'text-label inline-flex min-h-11 items-center border-b-2 border-transparent px-1 font-semibold text-white transition-colors hover:border-white'
                )}
              >
                {SECTION.directionsLabel}
              </Link>
            </div>
            <p className="text-caption mt-6 flex items-start gap-1.5 border-t border-white/25 pt-5 text-white/90">
              <MapPin size={15} strokeWidth={1.8} aria-hidden className="mt-0.5 shrink-0" />
              {address}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
