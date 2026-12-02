// 홈 히어로(설계 6.12)의 화면 값 — 관리자에서 고른 종류(사진 · 유튜브)와 대표 사진. 대표 사진은 어느 종류에서나 필수다
// (영상 전 · 좁은 화면 · 동작 줄이기 · 데이터 절약 · 영상을 못 불러올 때, 그리고 사진 띠에 내려앉는 카드).
import type { UploadedPhoto } from '@/shared/lib/photoVariant';
import { toUploadedPhoto } from '@/shared/lib/uploadedPhoto';
import type { StaticImageData } from 'next/image';

export type HomeHeroData = {
  kind: 'photo' | 'youtube';
  photo: StaticImageData | UploadedPhoto;
  alt: string;
  /** 유튜브일 때만 */
  videoId: string | null;
  /** 청년 예배 영상(홈 LP 턴테이블) — 같은 설정 줄에 둔다(관리자 «홈 히어로» 화면, 2026-11-29 사용자 결정). 늘 있다 */
  youthVideoId: string;
  /** LP 영상 위 글자 · 채널 칩(2026-12-01 — 관리자에서 고친다) */
  youthLabels: HomeHeroLabels;
};

/** LP 영상 위 작은 윗줄 · 큰 제목 · 오른쪽 아래 채널 칩(없으면 그리지 않는다) */
export type HomeHeroLabels = {
  eyebrow: string;
  title: string;
  channel: { label: string; href: string } | null;
};

/** LP 글자의 처음 값 — DB 칸의 기본값과 같다(장애 대비 화면도 쓴다) */
export const YOUTH_LABELS_DEFAULT: HomeHeroLabels = {
  eyebrow: '● 청년 예배 · YOUTH WORSHIP',
  title: '청년 예배',
  channel: { label: '청년부 유튜브 채널', href: 'https://www.youtube.com/@allliveworship' },
};

/** 청년 예배 영상의 처음 값 — DB 칸의 기본값과 같다(«옳은 길 따르라 의의 길을 | 2025 드림리바이벌 LIVE», AllLive 올리브워십) */
export const YOUTH_VIDEO_DEFAULT_ID = 'HYruCseVKZo';

/** 히어로 사진에 대체 글자를 적지 않았을 때 — 관리자 미리보기도 같은 값을 쓴다 */
export const HOME_HERO_DEFAULT_ALT = '성복교회 전경';

type FileRow = {
  path: string;
  kind: string;
  width: number | null;
  height: number | null;
  alt: string | null;
  sort: number;
  variants: unknown;
};

export type HomeHeroRow = {
  kind: 'PHOTO' | 'YOUTUBE';
  youtube_video_id: string | null;
  youth_video_id: string;
  youth_eyebrow: string;
  youth_title: string;
  youth_channel_label: string | null;
  youth_channel_href: string | null;
  photo: { files: FileRow[] } | null;
};

/** DB 행 → 화면 값. 대표 사진을 읽지 못하면 null(화면은 레포의 장애 대비 사진) */
export const rowToHomeHero = (baseUrl: string, row: HomeHeroRow): HomeHeroData | null => {
  const file = [...(row.photo?.files ?? [])]
    .filter(f => f.kind === 'IMAGE')
    .sort((a, b) => a.sort - b.sort)[0];
  const photo = file ? toUploadedPhoto(baseUrl, file) : null;
  if (!file || !photo) return null;
  const youtube = row.kind === 'YOUTUBE' && row.youtube_video_id;
  return {
    kind: youtube ? 'youtube' : 'photo',
    photo,
    alt: file.alt || HOME_HERO_DEFAULT_ALT,
    videoId: youtube ? row.youtube_video_id : null,
    youthVideoId: row.youth_video_id,
    youthLabels: {
      eyebrow: row.youth_eyebrow,
      title: row.youth_title,
      channel:
        row.youth_channel_label && row.youth_channel_href
          ? { label: row.youth_channel_label, href: row.youth_channel_href }
          : null,
    },
  };
};

/** 고르기에 쓰는 칸 — 홈 히어로 여러 모습(2026-12-01, 시안 B) */
type PickRow = {
  id: string;
  is_default: boolean;
  show_from: string | null;
  show_until: string | null;
};

const SEOUL_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
/** 서울 날짜 «YYYY-MM-DD» */
export const seoulToday = (now: Date): string => SEOUL_DATE.format(now);

/**
 * 오늘 홈에 보일 모습 — 기간(서울 날짜, 첫날 · 끝날 포함)이 오늘을 품는 모습, 겹치면 늦게 시작하는 쪽(같으면 늦게 만든 쪽 —
 * id 는 uuid v7). 없으면 «기본», «기본» 도 없으면(옮기기 전) 먼저 만든 줄. 줄이 없으면 null. 순서는 여기서만 정한다(관리자 목록의
 * «지금 홈에 보임» 과 공개 홈이 같은 답을 내게 — 넣는 순서와 상관없이).
 */
export const pickHomeHero = <T extends PickRow>(rows: readonly T[], today: string): T | null => {
  const inPeriod = rows
    .filter(r => r.show_from && r.show_until && r.show_from <= today && today <= r.show_until)
    .sort(
      (a, b) => (b.show_from ?? '').localeCompare(a.show_from ?? '') || b.id.localeCompare(a.id)
    )[0];
  const oldest = [...rows].sort((a, b) => a.id.localeCompare(b.id))[0];
  return inPeriod ?? rows.find(r => r.is_default) ?? oldest ?? null;
};

type LpRow = PickRow & {
  youth_video_id: string;
  youth_eyebrow: string;
  youth_title: string;
  youth_channel_label: string | null;
  youth_channel_href: string | null;
};

/**
 * 오늘 홈의 모습 — 첫 화면은 오늘 고른 모습(pickHomeHero), LP 영상(홈 턴테이블)은 늘 «기본» 의 것(2026-12-01 리뷰 — LP 는
 * 모습마다가 아니라 사이트에 하나: «기본» 에서 고치면 기간 모습이 걸려 있어도 바로 보인다). «기본» 이 없으면 고른 모습 그대로.
 */
export const heroForToday = <T extends LpRow>(rows: readonly T[], today: string): T | null => {
  const picked = pickHomeHero(rows, today);
  const base = rows.find(r => r.is_default);
  if (!picked || !base || base === picked) return picked;
  return {
    ...picked,
    youth_video_id: base.youth_video_id,
    youth_eyebrow: base.youth_eyebrow,
    youth_title: base.youth_title,
    youth_channel_label: base.youth_channel_label,
    youth_channel_href: base.youth_channel_href,
  };
};
