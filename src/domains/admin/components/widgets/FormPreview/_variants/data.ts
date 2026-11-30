// 관리자 상세 · 수정 화면 가독성 시안의 가짜 값 — 저장하지 않는다(시안 전용, 확정 뒤 폴더째 지운다).
import dep01 from '@/assets/images/main/department/dep01.webp';
import dep02 from '@/assets/images/main/department/dep02.webp';
import dep03 from '@/assets/images/main/department/dep03.webp';
import dep04 from '@/assets/images/main/department/dep04.webp';
import dep05 from '@/assets/images/main/department/dep05.webp';
import main01 from '@/assets/images/main/main01.webp';
import worship from '@/assets/images/main/worship.webp';
import type { StaticImageData } from 'next/image';

export type Screen =
  | 'dept'
  | 'hero'
  | 'resource'
  | 'detail'
  | 'bulletin'
  | 'album'
  | 'worship'
  | 'list-bulletin'
  | 'list-resources'
  | 'list-album'
  | 'list-garden'
  | 'buttons'
  | 'menus';

export const SCREENS: { id: Screen; label: string }[] = [
  { id: 'dept', label: '다음세대 부서' },
  { id: 'hero', label: '홈 히어로' },
  { id: 'resource', label: '설교 시트지 수정' },
  { id: 'detail', label: '설교 시트지 상세' },
  { id: 'bulletin', label: '주보 등록' },
  { id: 'album', label: '교회앨범 등록' },
  { id: 'worship', label: '예배 시간표' },
  { id: 'list-bulletin', label: '주보 목록' },
  { id: 'list-resources', label: '시트지 목록' },
  { id: 'list-album', label: '앨범 목록' },
  { id: 'list-garden', label: '성복의 뜰 목록' },
  { id: 'buttons', label: '단추 색' },
  { id: 'menus', label: '메뉴 관리' },
];

/** 교회앨범 — 공개 목록에 이미 있는 앨범(운영과 같은 4개)과 분류(reference.sql ALBUM_CATEGORY) */
export const ALBUM = {
  title: '2026 추수감사절 찬양축제',
  existing: [
    { title: '2026 가을특별부흥집회', category: '교회행사', photos: 1 },
    { title: '여름성경학교 · 유치부·영아부', category: '다음세대', photos: 6 },
    { title: '중·고등부 연합수련회', category: '다음세대', photos: 8 },
    { title: '여름성경학교 · 영아부·초등부', category: '다음세대', photos: 7 },
  ],
  categories: [
    { key: 'c-event', label: '교회행사', active: true, used: 1, slug: 'church-event' },
    { key: 'c-nextgen', label: '다음세대', active: true, used: 3, slug: 'next-generation' },
  ],
};

/** 주보 — 새로 올리는 주일과 이미 있는 주보(공개 목록 · 같은 날 확인용) */
export const BULLETIN = {
  date: '2026-11-22',
  existing: [
    { date: '2026-11-15', pages: 4 },
    { date: '2026-11-08', pages: 4 },
    { date: '2026-11-01', pages: 4 },
    { date: '2026-10-25', pages: 4 },
  ],
};

/** 예배 요일 — 홈 예배 시간표가 묶는 기준(home/data/worshipTimes.ts 의 WorshipDay) */
export const WORSHIP_DAYS = ['주일', '새벽', '수요일', '금요일'] as const;

/** 예배 한 줄 — 부서 화면과 예배 시간표 화면이 같은 값을 고친다 */
export type WorshipRow = {
  key: string;
  day: string;
  name: string;
  time: string;
  place: string;
  note?: string;
  /** 다음세대 부서 예배면 그 부서 — 그 부서 담당자도 이 줄을 고칠 수 있다 */
  dept?: string;
};

/** 지금 홈 예배 시간표(home/data/worshipTimes.ts)와 같은 값 */
export const WORSHIP_SCHEDULE: { label: string; rows: WorshipRow[] }[] = [
  {
    label: '장년 예배',
    rows: [
      { key: 'a1', day: '주일', name: '주일 1부', time: '오전 7:00', place: '예루살렘성전 3F' },
      { key: 'a2', day: '주일', name: '주일 2부', time: '오전 9:00', place: '예루살렘성전 3F' },
      { key: 'a3', day: '주일', name: '주일 3부', time: '오전 11:30', place: '예루살렘성전 3F' },
      { key: 'a4', day: '주일', name: '주일 4부', time: '오후 1:30', place: '예루살렘성전 3F' },
      { key: 'a5', day: '주일', name: '주일 5부', time: '오후 3:30', place: '예루살렘성전 3F' },
      {
        key: 'a6',
        day: '새벽',
        name: '새벽예배',
        time: '오전 5:30',
        place: '임마누엘성전 3F',
        note: '월~금',
      },
      { key: 'a7', day: '수요일', name: '수요예배', time: '오후 7:30', place: '임마누엘성전 3F' },
      {
        key: 'a8',
        day: '금요일',
        name: '금요생수의강',
        time: '오후 8:30',
        place: '예루살렘성전 3F',
      },
    ],
  },
  {
    label: '다음세대 예배',
    rows: [
      {
        key: 'g1',
        day: '주일',
        name: '영아부',
        time: '오전 11:30',
        place: '사랑성전 1F',
        dept: '영아부',
      },
      {
        key: 'g2',
        day: '주일',
        name: '유치부',
        time: '오전 11:30',
        place: '믿음성전 2F',
        dept: '유치부',
      },
      {
        key: 'g3',
        day: '주일',
        name: '유년부',
        time: '오전 11:30',
        place: '소망성전 2F',
        dept: '유년부',
      },
      {
        key: 'g4',
        day: '주일',
        name: '초등부',
        time: '오전 11:30',
        place: '화평성전 4F',
        dept: '초등부',
      },
      {
        key: 'g5',
        day: '주일',
        name: '중등부',
        time: '오전 11:30',
        place: '벧엘성전 4F',
        dept: '중등부',
      },
      {
        key: 'g6',
        day: '주일',
        name: '고등부',
        time: '오전 9:00',
        place: '벧엘성전 4F',
        dept: '고등부',
      },
      {
        key: 'g7',
        day: '주일',
        name: '영어예배',
        time: '오후 2:00',
        place: '벧엘성전 4F',
        dept: '영어예배부',
      },
      {
        key: 'g8',
        day: '주일',
        name: '청년부',
        time: '오후 1:30',
        place: '예루살렘성전 3F',
        dept: '청년부',
      },
      {
        key: 'g9',
        day: '수요일',
        name: '수요 청년예배',
        time: '오후 8:30',
        place: '벧엘성전 4F',
        dept: '청년부',
      },
    ],
  },
];

export type Photo = { src: StaticImageData; alt: string };
export type Staff = { name: string; role: string; greeting: string; photo: Photo | null };

/** 직분 목록 — 지금 DB(reference.sql STAFF_ROLE)와 같은 셋. used = 이 직분을 고른 담당자 수(모든 부서) */
export const ROLE_LIST = [
  { key: 'r-pastor', label: '목사', active: true, used: 1 },
  { key: 'r-evangelist', label: '전도사', active: true, used: 6 },
  { key: 'r-coordinator', label: '간사', active: true, used: 4 },
];
export const ROLES = ROLE_LIST.map(r => r.label);

export const DEPT = {
  name: '유치부',
  // 지금 유치부 값(departmentInfo.ts) — 시안에서는 이 부서 화면과 «예배 시간표» 화면에서 고친다
  worship: { day: '주일', time: '오전 11:30', place: '믿음성전 2F' },
  services: [
    {
      key: 'g2',
      day: '주일',
      name: '유치부',
      time: '오전 11:30',
      place: '믿음성전 2F',
      dept: '유치부',
    },
  ] satisfies WorshipRow[],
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
      role: '간사',
      greeting: '부모님과 함께 아이들의 믿음을 세워 가겠습니다.',
      photo: null,
    },
  ] satisfies Staff[],
  extra: '처음 오시는 가정은 예배 20분 전 믿음성전 2F 안내석으로 오세요.',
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

/** 분류마다 고르는 묶음 — 지금 DB(reference.sql RESOURCE_*)와 같은 값. used = 그 묶음의 시트지 수 */
export const SERIES_BY_SECTION: Record<
  string,
  { key: string; label: string; active: boolean; used: number; slug: string }[]
> = {
  '주일 강해': [{ key: 's-acts', label: '사도행전 강해', active: true, used: 40, slug: 'acts' }],
  시리즈: [
    {
      key: 's-dhh',
      label: '죽음, 그리고 천국과 지옥',
      active: true,
      used: 4,
      slug: 'death-heaven-hell',
    },
    { key: 's-rw', label: '우리를 살리는 예배', active: true, used: 3, slug: 'reviving-worship' },
    {
      key: 's-pw',
      label: '하나님께서 기뻐 받으시는 예배',
      active: true,
      used: 2,
      slug: 'pleasing-worship',
    },
    {
      key: 's-spf',
      label: '성령의 능력, 성령의 열매',
      active: true,
      used: 3,
      slug: 'spirit-power-fruit',
    },
    {
      key: 's-rsg',
      label: '우리를 살리는 소그룹',
      active: true,
      used: 2,
      slug: 'reviving-small-group',
    },
  ],
  '가정 · 명절 · 절기': [
    { key: 's-fw', label: '가정예배', active: true, used: 1, slug: 'family-worship' },
    { key: 's-hd', label: '명절', active: true, used: 1, slug: 'holiday' },
    { key: 's-ft', label: '절기', active: true, used: 1, slug: 'feast' },
  ],
};

export const RESOURCE = {
  section: '주일 강해',
  series: '사도행전 강해',
  episode: '68',
  title: '리더십의 이양과 순종의 기준',
  date: '2026-11-29',
  year: '',
  passage: '사도행전 13:13-14',
  file: { name: '사도행전강해68_시트지.pdf', size: '1.2MB' },
  pages: 2,
  videos: 'https://www.youtube.com/watch?v=uNPR3QMtDVo',
  videoTitle: '사도행전 강해 68 | 리더십의 이양과 순종의 기준',
  slug: 'acts-68',
  status: '공개' as const,
  updated: '11-29 20:14 · 홍길동',
  created: '11-29 19:50',
};
