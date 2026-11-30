// 관리자 상세 · 수정 화면 가독성 시안의 가짜 값 — 저장하지 않는다(시안 전용, 확정 뒤 폴더째 지운다).
import dep01 from '@/assets/images/main/department/dep01.webp';
import dep02 from '@/assets/images/main/department/dep02.webp';
import dep03 from '@/assets/images/main/department/dep03.webp';
import dep04 from '@/assets/images/main/department/dep04.webp';
import dep05 from '@/assets/images/main/department/dep05.webp';
import main01 from '@/assets/images/main/main01.webp';
import worship from '@/assets/images/main/worship.webp';
import type { StaticImageData } from 'next/image';

export type Screen = 'dept' | 'hero' | 'resource' | 'detail';

export const SCREENS: { id: Screen; label: string }[] = [
  { id: 'dept', label: '다음세대 부서' },
  { id: 'hero', label: '홈 히어로' },
  { id: 'resource', label: '설교 시트지 수정' },
  { id: 'detail', label: '설교 시트지 상세' },
];

export type Photo = { src: StaticImageData; alt: string };
export type Staff = { name: string; role: string; greeting: string; photo: Photo | null };

export const ROLES = ['담당 목사', '전도사', '부장', '교사'];

export const DEPT = {
  name: '유치부',
  // 부서 설정값(관리자 칸이 아니다) — 공개 정보 줄의 앞 두 항목
  worship: { day: '주일', time: '오전 11:00', place: '교육관 2층' },
  ages: '5~7세',
  tagline: '하나님의 사랑 안에서 자라는 아이들',
  intro:
    '유치부는 말씀과 찬양, 놀이로 하나님을 처음 만나는 곳입니다.\n매주 성경 이야기를 듣고, 함께 만들고, 함께 기도합니다.',
  staff: [
    {
      name: '김은혜',
      role: '전도사',
      greeting: '아이들이 예배를 기다리는 주일이 되도록 함께하겠습니다.',
      photo: { src: dep05, alt: '김은혜 전도사' },
    },
    {
      name: '박소망',
      role: '부장',
      greeting: '부모님과 함께 아이들의 믿음을 세워 가겠습니다.',
      photo: null,
    },
  ] satisfies Staff[],
  extra: '처음 오시는 가정은 예배 20분 전 교육관 2층 안내석으로 오세요.',
  photos: [
    { src: dep01, alt: '유치부 예배 시간' },
    { src: dep02, alt: '성경 이야기 시간' },
    { src: dep03, alt: '찬양하는 아이들' },
    { src: dep04, alt: '만들기 활동' },
  ] satisfies Photo[],
};

export const HERO = {
  kind: 'PHOTO' as 'PHOTO' | 'YOUTUBE',
  photo: { src: main01, alt: '성복교회 본당 외관' } satisfies Photo,
  video: '',
  lpVideo: 'https://www.youtube.com/watch?v=HYruCseVKZo',
  lpPoster: worship,
};

export const SECTIONS = ['주일 강해', '시리즈', '가정 · 명절 · 절기'];
export const SERIES = ['사도행전 강해', '로마서 강해', '산상수훈'];

export const RESOURCE = {
  section: '주일 강해',
  series: '사도행전 강해',
  episode: '68',
  title: '리더십의 이양과 순종의 기준',
  date: '2026-11-29',
  year: '',
  passage: '사도행전 13:13-14',
  file: { name: '사도행전강해68_시트지.pdf', size: '1.2MB' },
  pages: 4,
  videos: 'https://www.youtube.com/watch?v=uNPR3QMtDVo',
  videoTitle: '사도행전 강해 68 | 리더십의 이양과 순종의 기준',
  slug: 'acts-68',
  status: '공개' as const,
  updated: '11-29 20:14 · 홍길동',
  created: '11-29 19:50',
};
