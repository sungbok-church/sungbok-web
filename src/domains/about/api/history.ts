// 연혁의 값(2026-12-17 — 관리자 «교회소개 › 연혁», DB history_page 한 줄): 교회 벽 «성복의 역사적 발자취» 의 구성 그대로 쪽 목록 —
// 쪽 = 사진 한 장 + 그 밑 연도, 연도 = 날짜 · 내용 · 비고(명단 등 둘째 줄) 줄. joined(앞 해와 한 단)로 벽처럼 짧은 해 둘을 한 단에
// 묶는다(historyColumns). 처음 값(HISTORY_DEFAULTS)은 historyDefaults.ts — 공개 화면의 부품(클라이언트)이 이 파일을 쓰므로 여기서
// 가져오지 않는다(안 쓰는 40KB 가 번들에 실린다). 사진은 묶음(photos_list_id) 안의 그 경로, 올리지 않았으면 레포 사진(legacy), 그것도 없으면 null. 순수 함수.
import type { UploadedPhoto } from '@/shared/lib/photoVariant';
import { toUploadedPhoto } from '@/shared/lib/uploadedPhoto';
import type { StaticImageData } from 'next/image';

import { HISTORY_LEGACY_PHOTOS } from './historyPhotos';

export { HISTORY_LEGACY_PHOTOS };

export type HistoryEntry = { date: string; text: string; note: string };
export type HistoryYear = { year: number; joined: boolean; entries: HistoryEntry[] };
export type HistoryPage = {
  photo: StaticImageData | UploadedPhoto | null;
  /** 시대 — 벽 사진 위의 «1979–2000년대» 같은 구분(머리에 작게). 비면 안 보인다 */
  era: string;
  alt: string;
  years: HistoryYear[];
};

/** 사진 묶음의 파일 줄(공개 로더도 같은 모양으로 읽는다) */
export type HistoryFileRow = {
  path: string;
  kind: string;
  width: number | null;
  height: number | null;
  variants: unknown;
};

const obj = (o: unknown): o is Record<string, unknown> => !!o && typeof o === 'object';
const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** jsonb 연도 하나 → 화면 값. 연도가 정수가 아니거나 내용 있는 줄이 없으면 null */
const toYear = (o: Record<string, unknown>): HistoryYear | null => {
  if (!Number.isInteger(o.year)) return null;
  const entries = (Array.isArray(o.entries) ? o.entries.filter(obj) : [])
    .filter(
      e =>
        typeof e.text === 'string' && e.text && (e.date === undefined || typeof e.date === 'string')
    )
    .map(e => ({ date: str(e.date), text: e.text as string, note: str(e.note) }));
  return entries.length ? { year: o.year as number, joined: o.joined === true, entries } : null;
};

/** jsonb 쪽 목록 + 사진 묶음의 파일 → 화면 값(적은 순서 그대로). 모양이 틀린 줄 · 해 · 쪽은 뺀다 */
export const historyPages = (
  raw: unknown,
  files: readonly HistoryFileRow[],
  baseUrl: string
): HistoryPage[] => {
  const byPath = new Map(files.filter(f => f.kind === 'IMAGE').map(f => [f.path, f]));
  return (Array.isArray(raw) ? raw.filter(obj) : [])
    .map(p => {
      const file = typeof p.photo === 'string' ? byPath.get(p.photo) : undefined;
      // 목록에 있는 이름만(«constructor» 같은 값이 그대로 조회되어 사진으로 쓰이지 않게)
      const legacy =
        typeof p.legacy === 'string' && Object.hasOwn(HISTORY_LEGACY_PHOTOS, p.legacy)
          ? HISTORY_LEGACY_PHOTOS[p.legacy]
          : undefined;
      const years = (Array.isArray(p.years) ? p.years.filter(obj) : [])
        .map(toYear)
        .filter((v): v is HistoryYear => v !== null);
      return {
        photo: (file ? toUploadedPhoto(baseUrl, file) : null) ?? legacy ?? null,
        era: str(p.era),
        alt: str(p.alt),
        years,
      };
    })
    .filter(p => p.years.length > 0);
};

/** 연도 → 단(벽의 세로 칸). 앞 해와 한 단(joined)이면 앞 단에 붙인다. 첫 해는 늘 새 단 */
export const historyColumns = (years: readonly HistoryYear[]): HistoryYear[][] =>
  years.reduce<HistoryYear[][]>((cols, y) => {
    if (y.joined && cols.length) cols[cols.length - 1].push(y);
    else cols.push([y]);
    return cols;
  }, []);

/** 연도 묶음의 구간 글 — «1979 — 1988», 한 해면 «1997» */
export const historyRange = (years: readonly HistoryYear[]): string => {
  if (!years.length) return '';
  const a = years[0].year;
  const b = years[years.length - 1].year;
  return a === b ? `${a}` : `${a} — ${b}`;
};
