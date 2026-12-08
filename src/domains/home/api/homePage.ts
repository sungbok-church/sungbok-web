// 홈 화면의 값(2026-12-07 — 관리자 «홈» 화면, DB home_page 한 줄): 표어 · 사진 띠 · 청년 예배 LP. 첫 화면(히어로)은 homeHero.
// 사진 띠가 비면 null — 화면이 레포의 사진(HomeLead/flowPhotos)을 쓴다. 순수 함수.
import type { UploadedPhoto } from '@/shared/lib/photoVariant';
import { bySort, toUploadedPhoto } from '@/shared/lib/uploadedPhoto';

/** LP 영상 위 작은 윗줄 · 큰 제목 · 오른쪽 아래 채널 링크(없으면 그리지 않는다) */
export type HomeLpLabels = {
  eyebrow: string;
  title: string;
  channel: { label: string; href: string } | null;
};

export type HomePageData = {
  motto: { eyebrow: string; text: string; accent: string | null; verse: string | null };
  /** 사진 띠 — 올린 순서. null 이면 레포의 사진 */
  strip: UploadedPhoto[] | null;
  /** 청년 예배 LP(홈 턴테이블) — 영상 · 글자 · 모이는 때·곳(없으면 그 줄을 그리지 않는다) */
  youth: { videoId: string; labels: HomeLpLabels; when: string | null };
};

/** DB 칸의 기본값과 같다 — DB 를 한 번도 읽지 못했을 때(장애 대비 · 빌드)와 관리자 미리보기의 처음 값 */
export const HOME_PAGE_DEFAULTS: HomePageData = {
  motto: {
    eyebrow: '2026년 표어',
    text: '새 사람을 입고\n묵은 땅을 기경하라',
    accent: '묵은 땅',
    verse: '에베소서 4:22–24 · 호세아 10:12',
  },
  strip: null,
  youth: {
    videoId: 'HYruCseVKZo',
    labels: {
      eyebrow: '● 청년 예배 · YOUTH WORSHIP',
      title: '청년 예배',
      channel: { label: '청년부 유튜브 채널', href: 'https://www.youtube.com/@allliveworship' },
    },
    when: '매주 토요일 오후 7시 · 비전홀',
  },
};

type FileRow = {
  path: string;
  kind: string;
  width: number | null;
  height: number | null;
  alt: string | null;
  sort: number;
  variants: unknown;
};

export type HomePageRow = {
  motto_eyebrow: string;
  motto_text: string;
  motto_accent: string | null;
  motto_verse: string | null;
  youth_video_id: string;
  youth_eyebrow: string;
  youth_title: string;
  youth_channel_label: string | null;
  youth_channel_href: string | null;
  youth_when: string | null;
  strip: { files: FileRow[] } | null;
};

/** DB 행 → 화면 값 */
export const rowToHomePage = (baseUrl: string, row: HomePageRow): HomePageData => {
  const strip = bySort((row.strip?.files ?? []) as FileRow[])
    .filter(f => f.kind === 'IMAGE')
    .flatMap(f => {
      const photo = toUploadedPhoto(baseUrl, f);
      return photo ? [photo] : [];
    });
  return {
    motto: {
      eyebrow: row.motto_eyebrow,
      text: row.motto_text,
      accent: row.motto_accent,
      verse: row.motto_verse,
    },
    strip: strip.length > 0 ? strip : null,
    youth: {
      videoId: row.youth_video_id,
      labels: {
        eyebrow: row.youth_eyebrow,
        title: row.youth_title,
        channel:
          row.youth_channel_label && row.youth_channel_href
            ? { label: row.youth_channel_label, href: row.youth_channel_href }
            : null,
      },
      when: row.youth_when,
    },
  };
};

export type MottoPiece = { text: string; accent: boolean };

/** 표어 → 줄(줄바꿈)마다 조각 — 색을 넣을 낱말은 처음 나오는 한 곳만 accent. 빈 줄은 뺀다 */
export const mottoLines = (text: string, accent: string | null): MottoPiece[][] => {
  let marked = false;
  return text
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const at = accent && !marked ? line.indexOf(accent) : -1;
      if (at < 0 || !accent) return [{ text: line, accent: false }];
      marked = true;
      return [
        { text: line.slice(0, at), accent: false },
        { text: accent, accent: true },
        { text: line.slice(at + accent.length), accent: false },
      ].filter(p => p.text.length > 0);
    });
};

export type StripTile<T> = { src?: T; hero?: true };

const rotate = <T>(list: readonly T[], by: number) => [...list.slice(by), ...list.slice(0, by)];

/**
 * 사진 띠 세 줄(줄마다 8칸 이상) — 첫 줄은 heroAt 번째 칸이 히어로 자리(히어로가 내려앉는다), 둘째 · 셋째 줄은 같은 사진을 반 · 삼분의 일만큼
 * 돌린 순서(같은 사진이 위아래에 나란히 서지 않게).
 */
/** 한 줄의 최소 칸 수 — 띠는 같은 줄을 세 벌 이어 흐르므로 사진이 적으면 넓은 화면에서 끝이 빈다(레포 사진은 9장) */
const MIN_TILES = 8;

export const stripRows = <T>(photos: readonly T[], heroAt: number): StripTile<T>[][] => {
  // 사진이 적으면 8칸이 될 때까지 되풀이한다(한 벌을 통째로 — 순서가 어긋나지 않게)
  const times = photos.length > 0 ? Math.ceil(MIN_TILES / photos.length) : 0;
  const tiles = Array.from({ length: times * photos.length }, (_, i) => ({
    src: photos[i % photos.length],
  }));
  const at = Math.min(heroAt, tiles.length);
  return [
    [...tiles.slice(0, at), { hero: true as const }, ...tiles.slice(at)],
    rotate(tiles, Math.floor(tiles.length / 2)),
    rotate(tiles, Math.floor(tiles.length / 3)),
  ];
};
