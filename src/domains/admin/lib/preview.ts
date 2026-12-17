// 콘텐츠 미리보기(설계 6.10 — 사용자 결정 2026-11-20) — 등록 · 수정 화면이 저장하지 않은 지금 값을 미리보기 틀(iframe)에 보낸다.
// 서버에 아무것도 남기지 않는다. 틀은 같은 출처(관리자 주소 아래)이고, 같은 출처의 메시지만 받는다.
import type { PastorRole } from '@/domains/about/api/pastors';
import type { StaffRoleDef } from '@/domains/about/api/staff';
import type { GuideStep, GuideWeek } from '@/domains/home/api/newcomerGuide';
import type { WorshipDayCode } from '@/domains/home/api/worshipSchedule';
import type { Album, BulletinIssue } from '@/domains/news/api/news.types';
import type { DepartmentSlug } from '@/domains/next-generation/config/departmentSlug';
import type { VideoCategory, VideoRow } from '@/domains/worship-video/api/videoRows';
import type { Sermon } from '@/domains/worship-video/api/worshipVideo.types';

import type { FileItem } from './input/fileInput';
import { youtubeImages } from './newsFeed';
import { type ResourceSectionKey, SECTION_CONFIG } from './resourceSection';
import { toAlbum, toIssue } from '@/domains/news/api/newsModel';
import { toResource } from '@/domains/resources/api/resourceModel';

/** 미리보기 틀의 주소(뒤에 메뉴 key) — 이 주소만 관리자 화면이 iframe 으로 연다(CSP frame-ancestors 'self') */
export const ADMIN_PREVIEW_PATH = '/admin/preview/';

/** 틀이 준비됐다(틀 → 화면) — 화면이 지금 값을 보낸다 */
export const PREVIEW_READY = 'admin:preview-ready';
/** 지금 값(화면 → 틀) — 칸을 고칠 때마다 다시 보낸다 */
export const PREVIEW_VALUES = 'admin:preview-values';
/** 고치는 자리로 옮기기(화면 → 틀) — 수정 화면 C안에서 탭을 바꾸면 미리보기가 그 자리로 간다 */
export const PREVIEW_SCROLL = 'admin:preview-scroll';
/**
 * 고치는 자리 표시(화면 → 틀, 2026-12-13 사용자 — 시안 A «테두리 + 이름표») — 오른쪽에서 칸에 들어가거나 탭을 고르면 미리보기의 그
 * 자리(공개 화면의 data-preview-spot)에 테두리와 칸 이름을 붙인다. 칸에서 나와도 마지막 자리가 남는다
 */
export const PREVIEW_MARK = 'admin:preview-mark';
/** 표시할 자리(name — 선택자에 그대로 들어가 모양을 좁힌다)와 이름표 글자(label — 오른쪽 칸 · 탭 이름, 직분 이름의 한도 50자까지) */
export type PreviewSpot = { name: string; label: string };
const SPOT_NAME = /^[A-Za-z0-9_-]{1,80}$/;
const isPreviewSpot = (v: unknown): v is PreviewSpot => {
  const s = v as { name?: unknown; label?: unknown } | null;
  return (
    !!s &&
    typeof s === 'object' &&
    typeof s.name === 'string' &&
    SPOT_NAME.test(s.name) &&
    typeof s.label === 'string' &&
    s.label.length > 0 &&
    s.label.length <= 50
  );
};
/** 틀이 줄어 보이는 비율(PreviewPane) — 이름표 글자를 화면에서 같은 크기로. 이상한 값은 1 */
const readScale = (v: unknown) => (typeof v === 'number' && v > 0 && v <= 1 ? v : 1);

/**
 * 옮길 수 있는 자리 — 맨 위 · 정보 · 사진(다음세대 부서) · 등록 절차 · 새가족 과정(새가족 안내) · 코스마다(양육·훈련, 첫 셋). 공개
 * 화면의 data-preview-target. 섬기는 이들은 직분마다 첫 사람(«staff-<직분 코드 id>» — 직분은 «코드 관리» 에서 더해지므로 정해 두지 않는다)
 */
export const PREVIEW_TARGETS = [
  'top',
  'info',
  'photos',
  'steps',
  'course',
  'stage-1',
  'stage-2',
  'stage-3',
] as const;
export type PreviewTarget =
  (typeof PREVIEW_TARGETS)[number] | `staff-${string}` | `history-${number}`;
/** 섬기는 이들의 직분 자리 — id 모양(uuid · 기본값의 코드 값)만(선택자에 그대로 들어간다) */
const STAFF_TARGET = /^staff-[A-Za-z0-9_-]{1,64}$/;
/** 연혁의 쪽 자리 — 쪽 번호(1 ~ 12, 공개 화면의 data-preview-target «history-<쪽>») */
const HISTORY_TARGET = /^history-(?:[1-9]|1[0-2])$/;
const isPreviewTarget = (v: unknown): v is PreviewTarget =>
  (PREVIEW_TARGETS as readonly unknown[]).includes(v) ||
  (typeof v === 'string' && (STAFF_TARGET.test(v) || HISTORY_TARGET.test(v)));

/** 미리보기 폭 — 실제 기기처럼 배치가 바뀌게 틀의 폭을 바꾼다 */
export const PREVIEW_WIDTHS = [
  { key: 'pc', label: 'PC', width: 1280 },
  { key: 'tablet', label: '태블릿', width: 768 },
  { key: 'phone', label: '휴대폰', width: 375 },
] as const;

export type BulletinPreviewValues = { date: string; pages: FileItem[] };

/** 주일광고 · 성복의 뜰 — 분류는 이름으로(공개 화면이 이름을 보인다) */
export type NewsPreviewValues = {
  title: string;
  categoryLabel: string;
  date: string;
  videoId: string | null;
  description: string;
  /**
   * 날짜가 유튜브 업로드 날짜다 — 유튜브에서 옮겨 온 글을 날짜를 고치지 않은 채 수정 중. 공개 화면은 «업로드» 를 붙인다
   * (저장하면서 날짜를 고치면 서버가 행사 날짜로 바꾼다 — newsVideoActions)
   */
  dateFromUpload?: boolean;
};

/** 교회앨범 — 분류는 이름으로 */
export type AlbumPreviewValues = { title: string; categoryLabel: string; images: FileItem[] };

/** 설교 시트지 — 묶음은 이름으로, 회차 · 날짜 · 연도는 폼의 글자 그대로 */
export type ResourcePreviewValues = {
  section: ResourceSectionKey;
  seriesLabel: string;
  episode: string;
  title: string;
  date: string;
  year: string;
  passage: string;
  file: FileItem[];
  pages: FileItem[];
  videoIds: string[];
};

/** 다음세대 부서 — 직분은 이름으로, 담당자 사진은 한 장(없으면 null) */
export type DepartmentPreviewValues = {
  slug: DepartmentSlug;
  ages: string;
  tagline: string;
  intro: string;
  extra: string;
  photos: FileItem[];
  staff: { name: string; roleLabel: string; greeting: string; photo: FileItem | null }[];
  /** 고치는 중인 예배 줄(요일 값 · «HH:MM» · 장소) — 시각이 빈 줄은 틀이 뺀다 */
  worship: { day: WorshipDayCode; startsAt: string; place: string }[];
};

/** 홈 히어로 — 종류 · 대표 사진(한 장) · 유튜브 주소(글자 그대로 — 틀이 영상 id 로 바꾼다) */
export type HomeHeroPreviewValues = {
  kind: 'PHOTO' | 'YOUTUBE';
  photo: FileItem | null;
  video: string;
};

/** 새가족 안내 — 배경 사진(없으면 레포의 사진) · 글 · 등록 절차 · 새가족 과정 */
export type NewcomerGuidePreviewValues = {
  bg: FileItem | null;
  /** 카드 아래 주소 한 줄(«찾아오시는 길» 의 값 — 여기서 고치지 않는다) */
  address: string;
  eyebrow: string;
  heading: string;
  lead: string;
  steps: GuideStep[];
  weeks: GuideWeek[];
};

/** 찾아오시는 길 — 폼의 글자 그대로(여러 줄 칸은 줄바꿈 그대로 — 틀이 화면 값으로 바꾼다) */
export type ChurchLocationPreviewValues = {
  address: string;
  addressDetail: string;
  phone: string;
  phoneHours: string;
  fax: string;
  email: string;
  parking: string;
  transit: string;
};

/** 원로 · 담임목사 — 글 · 사진 · 서명(없으면 null — 틀이 레포의 그림을 쓴다) */
export type PastorPreviewValues = {
  role: PastorRole;
  name: string;
  salutation: string;
  headline: string;
  greeting: string;
  photo: FileItem | null;
  sign: FileItem | null;
};

/**
 * 섬기는 이들 — 직분(탭 순서 · 이름 — 공통코드 STAFF_ROLE)과 폼의 줄 그대로(담당은 줄바꿈 글자, 사진은 한 장 또는 null — 없으면
 * 레포 사진 legacy)
 */
export type StaffPreviewValues = {
  roles: StaffRoleDef[];
  members: {
    roleId: string;
    name: string;
    duties: string;
    photo: FileItem | null;
    legacy: string | null;
  }[];
};

/** 양육·훈련 — 폼의 줄 그대로(주는 글자 — 숫자가 아니면 틀이 그 과정을 뺀다) */
export type TrainingPreviewValues = {
  stages: { title: string; courses: { name: string; weeks: string; description: string }[] }[];
};

/**
 * 연혁 — 폼의 쪽 그대로(사진은 한 장 또는 null — 없으면 벽 사진 legacy, 연도는 글자, 내용은 여러 줄 글 — 틀이 맞는 줄만 그린다)
 */
export type HistoryPreviewValues = {
  pages: {
    photo: FileItem | null;
    legacy: string | null;
    era: string;
    alt: string;
    years: { year: string; joined: boolean; content: string }[];
  }[];
};

/**
 * 예배 영상(설교 목록) — 분류 이름(page)과 저장 전 카테고리, 넣었지만 아직 받지 않은 재생목록의 영상(extra). 받아 둔 영상은
 * 틀이 읽는다(많아서 보내지 않는다)
 */
export type WorshipVideoPreviewValues = {
  page: string;
  categories: VideoCategory[];
  extra: VideoRow[];
};

/** 메뉴마다 보내는 값 */
export type PreviewPayload =
  | { menu: 'worship-videos'; values: WorshipVideoPreviewValues }
  | { menu: 'home-hero'; values: HomeHeroPreviewValues }
  | { menu: 'newcomer-guide'; values: NewcomerGuidePreviewValues }
  | { menu: 'location'; values: ChurchLocationPreviewValues }
  | { menu: 'pastors'; values: PastorPreviewValues }
  | { menu: 'staff'; values: StaffPreviewValues }
  | { menu: 'training'; values: TrainingPreviewValues }
  | { menu: 'history'; values: HistoryPreviewValues }
  | { menu: 'departments'; values: DepartmentPreviewValues }
  | { menu: 'resources'; values: ResourcePreviewValues }
  | { menu: 'bulletin'; values: BulletinPreviewValues }
  | { menu: 'album'; values: AlbumPreviewValues }
  | { menu: 'announcements' | 'garden'; values: NewsPreviewValues };

export type PreviewMenu = PreviewPayload['menu'];

const PREVIEW_MENUS: readonly string[] = [
  'bulletin',
  'announcements',
  'garden',
  'album',
  'resources',
  'departments',
  'home-hero',
  'newcomer-guide',
  'location',
  'pastors',
  'staff',
  'training',
  'history',
  'worship-videos',
];

export type PreviewMessage =
  | { type: typeof PREVIEW_READY }
  | { type: typeof PREVIEW_SCROLL; target: PreviewTarget }
  | { type: typeof PREVIEW_MARK; spot: PreviewSpot | null; scale: number }
  | ({ type: typeof PREVIEW_VALUES } & PreviewPayload);

/** postMessage 를 받을 때 — 같은 출처 · 정한 모양만. 아니면 null */
export const readPreviewMessage = (
  event: { origin: string; data: unknown },
  origin: string
): PreviewMessage | null => {
  if (event.origin !== origin) return null;
  const data = event.data as {
    type?: unknown;
    menu?: unknown;
    values?: unknown;
    target?: unknown;
    spot?: unknown;
    scale?: unknown;
  } | null;
  if (!data || typeof data !== 'object') return null;
  if (data.type === PREVIEW_READY) return { type: PREVIEW_READY };
  if (data.type === PREVIEW_SCROLL && isPreviewTarget(data.target))
    return { type: PREVIEW_SCROLL, target: data.target };
  if (data.type === PREVIEW_MARK && (data.spot === null || isPreviewSpot(data.spot)))
    return {
      type: PREVIEW_MARK,
      spot: data.spot && { name: data.spot.name, label: data.spot.label },
      scale: readScale(data.scale),
    };
  if (
    data.type === PREVIEW_VALUES &&
    typeof data.menu === 'string' &&
    PREVIEW_MENUS.includes(data.menu) &&
    data.values
  )
    return { type: PREVIEW_VALUES, menu: data.menu, values: data.values } as PreviewMessage;
  return null;
};

/** 주보 폼의 지금 값 → 공개 화면(BulletinPage)이 그리는 호 하나 — 공개 로더와 같은 변환(toIssue) */
export const toPreviewIssue = (values: BulletinPreviewValues, baseUrl: string): BulletinIssue =>
  toIssue(values.date, values.pages, baseUrl);

/** 주일광고 · 성복의 뜰 폼의 지금 값 → 공개 «영상 한 편» 화면(SermonWatchPage)의 영상. 영상이 없으면 null */
export const toPreviewSermon = (values: NewsPreviewValues): Sermon | null =>
  values.videoId
    ? {
        id: values.videoId,
        title: values.title,
        series: values.categoryLabel,
        date: values.date,
        dateFrom: values.dateFromUpload ? 'upload' : 'sermon',
        ...youtubeImages(values.videoId, false),
      }
    : null;

/** 교회앨범 폼의 지금 값 → 공개 앨범 화면(AlbumPage)의 한 건 — 공개 로더와 같은 변환(toAlbum) */
export const toPreviewAlbum = (values: AlbumPreviewValues, baseUrl: string): Album =>
  toAlbum(
    { id: 'preview', title: values.title, category: values.categoryLabel },
    values.images,
    baseUrl
  );

/** 설교 시트지 폼의 지금 값 → 공개 «문서 열람»(ResourceViewPage)의 한 건과 영상 링크(미리보기는 유튜브로) — 공개 로더와 같은 변환(toResource) */
export const toPreviewResource = (values: ResourcePreviewValues, baseUrl: string) => {
  const original = values.file[0];
  const resource = toResource(
    {
      id: 'preview',
      section: SECTION_CONFIG[values.section].publicSection,
      group: values.seriesLabel,
      episode: Number(values.episode),
      title: values.title,
      ...(values.date ? { date: values.date } : values.year ? { year: values.year } : {}),
      ...(values.passage ? { passage: values.passage } : {}),
      ...(original
        ? { original: { kind: original.kind, path: original.path, name: original.originalName } }
        : {}),
      pages: values.pages,
      videoIds: values.videoIds,
    },
    baseUrl
  );
  const videoLinks = values.videoIds.map(videoId => ({
    videoId,
    href: `https://www.youtube.com/watch?v=${videoId}`,
    external: true,
  }));
  return { resource, videoLinks };
};
