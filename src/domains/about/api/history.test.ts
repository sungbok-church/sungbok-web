import { describe, expect, it } from 'vitest';

import { HISTORY_DEFAULTS } from './historyDefaults';
import {
  HISTORY_LEGACY_PHOTOS,
  historyColumns,
  historyPages,
  historyRange,
  type HistoryYear,
} from './history';

const BASE = 'https://x.supabase.co';
const file = (path: string) => ({ path, kind: 'IMAGE', width: 2000, height: 830, variants: null });
const y = (year: number, joined = false, n = 1): HistoryYear => ({
  year,
  joined,
  entries: Array.from({ length: n }, (_, i) => ({ date: `${i + 1}.1`, text: `일 ${i}`, note: '' })),
});

describe('historyPages', () => {
  it('쪽 · 연도 · 줄을 적은 순서 그대로, 비고는 없으면 빈 글', () => {
    const got = historyPages(
      [
        {
          photo: null,
          legacy: null,
          era: '1979 — 2000',
          alt: '설명',
          years: [
            { year: 1979, joined: false, entries: [{ date: '4.8', text: '창립', note: '창립자' }] },
            { year: 1980, joined: true, entries: [{ date: '4.12', text: '1주년' }] },
          ],
        },
      ],
      [],
      BASE
    );
    expect(got).toEqual([
      {
        photo: null,
        era: '1979 — 2000',
        alt: '설명',
        years: [
          { year: 1979, joined: false, entries: [{ date: '4.8', text: '창립', note: '창립자' }] },
          { year: 1980, joined: true, entries: [{ date: '4.12', text: '1주년', note: '' }] },
        ],
      },
    ]);
  });

  it('사진 — 묶음 안의 그 경로, 없으면 레포 사진(legacy), 그것도 없으면 null', () => {
    const page = (photo: string | null, legacy: string | null) => ({
      photo,
      legacy,
      alt: '',
      years: [{ year: 2000, joined: false, entries: [{ date: '1.1', text: 'x' }] }],
    });
    const got = historyPages(
      [page('history/L/a.webp', 'wall-1'), page(null, 'wall-2'), page('history/L/없음.webp', null)],
      [file('history/L/a.webp')],
      BASE
    );
    expect(got[0].photo).toMatchObject({
      src: `${BASE}/storage/v1/object/public/media/history/L/a.webp`,
    });
    expect(got[1].photo).toBe(HISTORY_LEGACY_PHOTOS['wall-2']);
    expect(got[2].photo).toBeNull();
  });

  it('레포 사진 이름은 목록에 있는 것만(«constructor» 같은 값으로 깨지지 않게)', () => {
    const got = historyPages(
      [{ photo: null, legacy: 'constructor', alt: '', years: [y(2000)] }],
      [],
      BASE
    );
    expect(got[0].photo).toBeNull();
  });

  it('모양이 틀린 것은 뺀다 — 연도가 정수가 아니거나 · 내용 없는 줄 · 줄 없는 해 · 해 없는 쪽', () => {
    const got = historyPages(
      [
        {
          photo: null,
          legacy: null,
          alt: 1,
          years: [
            { year: '1990', entries: [{ date: '1.1', text: 'x' }] },
            { year: 1991, entries: [{ date: '1.1', text: '' }, { date: 2, text: 'y' }, 'z'] },
            { year: 1992, joined: 'yes', entries: [{ date: '', text: '날짜 없음' }] },
          ],
        },
        { photo: null, legacy: null, alt: '', years: [] },
        'x',
      ],
      [],
      BASE
    );
    expect(got).toEqual([
      {
        photo: null,
        era: '',
        alt: '',
        years: [
          { year: 1992, joined: false, entries: [{ date: '', text: '날짜 없음', note: '' }] },
        ],
      },
    ]);
  });

  it('배열이 아니면 빈 목록', () => {
    expect(historyPages(null, [], BASE)).toEqual([]);
    expect(historyPages({}, [], BASE)).toEqual([]);
  });
});

describe('historyColumns', () => {
  it('앞 해와 한 단(joined)이면 앞 단에 붙인다 — 벽의 단 나눔', () => {
    const cols = historyColumns([y(1979), y(1980, true), y(1981), y(1982, true), y(1983)]);
    expect(cols.map(c => c.map(v => v.year))).toEqual([[1979, 1980], [1981, 1982], [1983]]);
  });

  it('첫 해가 joined 여도 새 단으로 시작한다', () => {
    expect(historyColumns([y(1990, true), y(1991, true)]).map(c => c.length)).toEqual([2]);
    expect(historyColumns([])).toEqual([]);
  });
});

describe('historyRange', () => {
  it('첫 해 — 끝 해, 한 해면 그 해만', () => {
    expect(historyRange([y(1979), y(1988)])).toBe('1979 — 1988');
    expect(historyRange([y(1997)])).toBe('1997');
    expect(historyRange([])).toBe('');
  });
});

describe('HISTORY_DEFAULTS', () => {
  it('교회 한글 파일 기준 — 1979 ~ 2025 마흔일곱 해(2001 포함), 쪽 일곱 · 시대 둘, 벽 사진은 여섯 쪽(2024 · 2025 쪽은 사진 없음)', () => {
    expect(HISTORY_DEFAULTS.map(p => p.era)).toEqual([
      '1979 — 2000',
      '1979 — 2000',
      '1979 — 2000',
      '2001 — 2025',
      '2001 — 2025',
      '2001 — 2025',
      '2001 — 2025',
    ]);
    const years = HISTORY_DEFAULTS.flatMap(p => p.years.map(y => y.year));
    expect(years).toHaveLength(47);
    expect(years[0]).toBe(1979);
    expect(years.at(-1)).toBe(2025);
    expect(years).toContain(2001);
    expect(HISTORY_DEFAULTS.map(p => !!p.photo)).toEqual([
      true,
      true,
      true,
      true,
      true,
      true,
      false,
    ]);
  });

  it('오타는 고쳤다(파크스탄 · 안수집시 · 유년뷰 · 제36년)', () => {
    const text = JSON.stringify(HISTORY_DEFAULTS);
    for (const typo of ['파크스탄', '안수집시', '유년뷰', '제36년 '])
      expect(text).not.toContain(typo);
  });

  it('쪽마다 단은 다섯 개까지(PC 한 화면에 들어가는 수)', () => {
    expect(HISTORY_DEFAULTS.every(p => historyColumns(p.years).length <= 5)).toBe(true);
  });
});
