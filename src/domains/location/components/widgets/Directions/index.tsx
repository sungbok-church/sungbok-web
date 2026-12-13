// 찾아오시는 길 › 오시는 길 본문. 지도 + 주소(복사) + 지도 앱 링크, 옆에 주차·대중교통·전화.
// 홈에 있던 지도 섹션(LocationMap)을 여기로 옮겼다(2026-11-16, ADR 0015) — 홈에는 «처음 오신 분께» 의
// 주소 한 줄과 이 페이지로 오는 링크만 남는다. 길찾기 자체는 네이버·카카오 지도가 맡는다(새 창).
// 도착 시나리오 멘트(«안내 위원이 …»)는 두지 않는다 — 사실만 적는다(DESIGN.md §2).
import { ArrowUpRight, Bus, Car, MapPin, Phone, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import type { ChurchLocation } from '@/shared/api/churchLocation';
import { FOCUS, OUTLINE_BTN } from '@/shared/components/ui/controlStyles';
import { cn } from '@/shared/lib/utils';

import { CopyAddressButton } from './CopyAddressButton';
import { MapEmbed } from './MapEmbed';

const CARD = 'bg-b1-surface ring-b1-border rounded-xl shadow-sm ring-1';
const MAP_LINK = 'text-label min-h-11 gap-1.5 px-4';

const NewTab = () => (
  <>
    <ArrowUpRight size={14} strokeWidth={2} aria-hidden />
    <span className="sr-only">(새 창)</span>
  </>
);

const InfoCard = ({
  icon: Icon,
  title,
  spot,
  children,
}: {
  icon: LucideIcon;
  title: string;
  /** 관리자 수정 화면에서 고치는 칸의 자리(미리보기가 테두리 + 칸 이름을 붙인다) */
  spot: string;
  children: ReactNode;
}) => (
  <li
    data-preview-spot={spot}
    className={cn(CARD, 'flex items-start gap-4 p-5 lg:flex-1 lg:items-center lg:gap-3 xl:gap-4')}
  >
    <span
      aria-hidden
      className="bg-b1-bg border-b1-border flex size-10 shrink-0 items-center justify-center rounded-full border"
    >
      <Icon size={18} strokeWidth={1.8} className="text-b1-accent" />
    </span>
    <div className="min-w-0">
      <h3 className="text-b1-text text-title">{title}</h3>
      {children}
    </div>
  </li>
);

// break-words — 관리자가 넣는 글(띄어쓰기 없는 긴 구절 · 주소)이 좁은 화면에서 옆으로 넘치지 않게(전역은 keep-all)
const INFO_TEXT = 'text-b1-sub text-body-sm mt-1 break-words';

/** 여러 줄 칸 — 줄마다 한 줄(관리자가 줄바꿈으로 나눈 그대로) */
const Lines = ({ lines, className }: { lines: string[]; className: string }) => (
  <p className={className}>
    {lines.map((line, i) => (
      <span key={i} className="block">
        {line}
      </span>
    ))}
  </p>
);

/** 값은 관리자 «찾아오시는 길»(페이지가 읽어 넘긴다 — 관리자 미리보기는 고치는 중인 값) */
export const Directions = ({ location }: { location: ChurchLocation }) => (
  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6">
    <div className={cn(CARD, 'overflow-hidden lg:col-span-8')}>
      <MapEmbed query={location.mapQuery} title="성복교회 위치" />
      <div className="flex flex-col gap-4 p-5 md:p-7 xl:flex-row xl:items-center xl:justify-between">
        <div
          data-preview-spot="address"
          className="flex items-start justify-between gap-3 xl:justify-start xl:gap-5"
        >
          <address className="flex items-start gap-2.5 not-italic">
            <MapPin
              size={18}
              strokeWidth={1.8}
              aria-hidden
              className="text-b1-accent mt-1 shrink-0"
            />
            <span>
              <span className="text-b1-text text-title block break-words">{location.address}</span>
              {location.addressDetail && (
                <span className="text-b1-sub text-body-sm mt-0.5 block break-words">
                  {location.addressDetail}
                </span>
              )}
            </span>
          </address>
          <CopyAddressButton address={location.address} />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <a
            href={location.naverMap}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              FOCUS,
              MAP_LINK,
              'bg-b1-accent text-b1-bg duration-fast inline-flex items-center justify-center rounded-md font-semibold transition-opacity hover:opacity-90'
            )}
          >
            네이버 지도
            <NewTab />
          </a>
          <a
            href={location.kakaoMap}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(OUTLINE_BTN, FOCUS, MAP_LINK)}
          >
            카카오 지도
            <NewTab />
          </a>
        </div>
      </div>
    </div>

    {/* lg 미만은 한 줄에 하나 — 세 칸으로 나누면 칸이 좁아(약 210px) 시간·역 이름이 단어 중간에서 끊긴다 */}
    <ul role="list" className="flex flex-col gap-3 lg:col-span-4">
      {/* 비운 칸(주차 · 대중교통)은 카드를 그리지 않는다 */}
      {location.parking.length > 0 && (
        <InfoCard icon={Car} title="주차" spot="parking">
          <Lines lines={location.parking} className={INFO_TEXT} />
        </InfoCard>
      )}
      {location.transit.length > 0 && (
        <InfoCard icon={Bus} title="대중교통" spot="transit">
          <Lines lines={location.transit} className={INFO_TEXT} />
        </InfoCard>
      )}
      <InfoCard icon={Phone} title="전화" spot="phone">
        <a
          href={location.phoneHref}
          className={cn(
            FOCUS,
            'text-b1-text text-body hover:text-b1-accent duration-fast inline-flex min-h-11 items-center rounded-sm font-semibold tabular-nums transition-colors'
          )}
        >
          {location.phone}
        </a>
        {location.phoneHours.length > 0 && (
          <Lines lines={location.phoneHours} className="text-b1-sub text-body-sm break-words" />
        )}
        {location.fax && (
          <p className="text-b1-sub text-body-sm tabular-nums">팩스 {location.fax}</p>
        )}
      </InfoCard>
    </ul>
  </div>
);
