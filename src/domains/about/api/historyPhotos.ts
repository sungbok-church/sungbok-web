// 연혁의 레포 사진(2026-12-17) — 교회 벽 «성복의 역사적 발자취» 를 휴대폰으로 찍어 쪽마다 자른 것(2001 ~ 2023 긴 사진은 이어 붙여 넷으로 — 4 ~ 7쪽). DB history_page 의 legacy 이름 → 그림.
// 관리자에서 사진을 올리면 그 사진이 먼저다. 원본 인쇄 파일을 받으면 바꾼다. 순수 데이터.
import wall1 from '@/assets/images/history/wall-1.webp';
import wall2 from '@/assets/images/history/wall-2.webp';
import wall3 from '@/assets/images/history/wall-3.webp';
import wall4 from '@/assets/images/history/wall-4.webp';
import wall5 from '@/assets/images/history/wall-5.webp';
import wall6 from '@/assets/images/history/wall-6.webp';
import wall7 from '@/assets/images/history/wall-7.webp';
import type { StaticImageData } from 'next/image';

export const HISTORY_LEGACY_PHOTOS: Readonly<Record<string, StaticImageData>> = {
  'wall-1': wall1,
  'wall-2': wall2,
  'wall-3': wall3,
  'wall-4': wall4,
  'wall-5': wall5,
  'wall-6': wall6,
  'wall-7': wall7,
};
