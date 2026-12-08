import { describe, expect, it } from 'vitest';

import { SINGLES } from './sermonParse';
import { categoryPlaylistIds, rowsToLibrary, type VideoRow } from './videoRows';

const row = (id: string, over: Partial<VideoRow> = {}): VideoRow => ({
  video_id: id,
  position: 0,
  title: `시리즈 1 | 제목 ${id} | 요한복음 3:16 | 이요셉 목사`,
  description: '2026년 10월 25일 성복교회 주일예배\n\n본문 내용',
  published_at: '2026-10-26T03:00:00Z',
  added_at: null,
  thumbnail: `h/${id}`,
  poster: `x/${id}`,
  playlist_ids: [],
  ...over,
});

describe('rowsToLibrary — 받아 둔 유튜브 줄 → 설교 목록(제목 · 설명은 읽을 때 뽑는다)', () => {
  it('제목 · 설명에서 설교 정보를 읽는다', () => {
    const { sermons } = rowsToLibrary([
      row('a', {
        title: '사도행전 강해 66 | 구원을 위한 영과 육의 도장깨기 | 사도행전 13:4-7 | 이요셉 목사',
      }),
    ]);
    expect(sermons).toEqual([
      {
        id: 'a',
        title: '구원을 위한 영과 육의 도장깨기',
        series: '사도행전 강해',
        no: 66,
        passage: '사도행전 13:4-7',
        preacher: '이요셉 목사',
        date: '2026-10-25',
        dateFrom: 'sermon',
        thumbnail: 'h/a',
        poster: 'x/a',
      },
    ]);
  });

  it('설명에 설교일이 없으면 올린 시각을 한국 날짜로 바꿔 쓰고 출처를 upload 로', () => {
    // UTC 10/24 15:30 = 한국 10/25 00:30
    const [a] = rowsToLibrary([
      row('a', { description: '[절기설교]', published_at: '2026-10-24T15:30:00Z' }),
    ]).sermons;
    expect(a).toMatchObject({ date: '2026-10-25', dateFrom: 'upload' });
  });

  it('설명에 없어도 제목에 날짜가 있으면 그 날짜가 설교일', () => {
    const [a] = rowsToLibrary([
      row('a', { title: '2024년 12월 31일 성복교회 송구영신예배', description: '' }),
    ]).sermons;
    expect(a).toMatchObject({ date: '2024-12-31', dateFrom: 'sermon', series: SINGLES });
  });

  it('올린 시각이 없으면 재생목록에 넣은 시각, 날짜를 알 수 없는 영상은 뺀다', () => {
    const { sermons } = rowsToLibrary([
      row('a', { description: '', published_at: null, added_at: '2026-03-01T00:00:00Z' }),
      row('b', { description: '', published_at: null }),
    ]);
    expect(sermons).toMatchObject([{ id: 'a', date: '2026-03-01', dateFrom: 'upload' }]);
  });

  it('날짜 최신순', () => {
    const { sermons } = rowsToLibrary([
      row('old', { description: '2025년 1월 5일 주일예배' }),
      row('new', { description: '2026년 11월 1일 주일예배' }),
    ]);
    expect(sermons.map(s => s.id)).toEqual(['new', 'old']);
  });

  it('띄어쓰기만 다른 시리즈 이름은 한 시리즈 — 가장 최근 편의 표기', () => {
    const { sermons } = rowsToLibrary([
      row('m150', {
        title: '마태복음 강해 150 | 부활의 능력 | 이요셉 목사',
        description: '2025년 1월 19일 주일예배',
      }),
      row('m151', {
        title: '마태복음강해 151 | 지상대위임령 | 이요셉 목사',
        description: '2025년 1월 26일 주일예배',
      }),
    ]);
    expect(sermons.map(s => [s.id, s.series])).toEqual([
      ['m151', '마태복음강해'],
      ['m150', '마태복음강해'],
    ]);
  });

  it('설명 본문 — 설교일 줄은 뺀 것, 빈 설명은 빈 글', () => {
    const { descriptions } = rowsToLibrary([
      row('a', { description: '2026년 10월 25일 주일예배\n\n[사도행전 강해 66]\n#성복교회' }),
      row('b', { description: '' }),
    ]);
    expect(descriptions.get('a')).toBe('[사도행전 강해 66]\n#성복교회');
    expect(descriptions.get('b')).toBe('');
  });
});

// 분류의 카테고리(ADR 0034) — 관리자가 이름을 정하고 재생목록을 하나 이상 담는다. 영상은 자기가 든 재생목록(playlist_ids)으로
// 카테고리를 찾는다. 화면은 설교의 «묶음(series)» 칸으로 옆 목록 · 이전/다음을 그리므로 series 는 첫 카테고리다.
describe('rowsToLibrary — 카테고리', () => {
  const rows = [
    row('a', {
      title: '비교의식 극복하기 3 | 은혜의 해결책 | 사무엘상 18:6-11 | 이요셉 목사',
      playlist_ids: ['PL-FRI'],
    }),
    row('b', {
      title: "[레바브의 축복]   '중심을 잘 잡으라!'   「이요셉 목사」",
      description: '2025년 3월 1일 월삭예배',
      playlist_ids: ['PL-MON'],
    }),
    // 두 재생목록에 든 영상 — 두 카테고리에 다 든다(관리자 순서대로)
    row('c', {
      title: '2026년 11월 25일 성복교회 수요예배',
      description: '',
      playlist_ids: ['PL-MON', 'PL-FRI'],
    }),
    // 어느 카테고리의 재생목록에도 없는 영상(연결을 뺀 직후 등) — 뺀다
    row('d', { title: '2026년 11월 24일 새벽예배', description: '', playlist_ids: ['PL-OLD'] }),
  ];
  const categories = [
    { name: '금요 생수의 강', playlistIds: ['PL-FRI', 'PL-X'] },
    { name: '월삭예배', playlistIds: ['PL-MON'] },
  ];
  const by = (cats?: Parameters<typeof rowsToLibrary>[1]) =>
    Object.fromEntries(
      rowsToLibrary(rows, cats).sermons.map(s => [s.id, [s.series, s.no, s.occasion, s.categories]])
    );

  it('카테고리를 주지 않으면(교회소식) 제목의 시리즈 그대로', () => {
    expect(by(undefined)).toEqual({
      a: ['비교의식 극복하기', 3, undefined, undefined],
      b: [SINGLES, undefined, '레바브의 축복', undefined],
      c: [SINGLES, undefined, '수요예배', undefined],
      d: [SINGLES, undefined, '새벽예배', undefined],
    });
  });

  it('든 카테고리 모두(관리자 순서) — 묶음은 첫 카테고리, 시리즈 · 회차는 «이름 N편» 표시로 남긴다. 어디에도 없으면 뺀다', () => {
    expect(by(categories)).toEqual({
      a: ['금요 생수의 강', undefined, '비교의식 극복하기 3편', ['금요 생수의 강']],
      b: ['월삭예배', undefined, '레바브의 축복', ['월삭예배']],
      c: ['금요 생수의 강', undefined, '수요예배', ['금요 생수의 강', '월삭예배']],
    });
  });

  it('카테고리 이름은 띄어쓰기가 달라도 합치지 않는다(관리자가 정한 이름 그대로)', () => {
    const { sermons } = rowsToLibrary(
      [row('x', { playlist_ids: ['P1'] }), row('y', { playlist_ids: ['P2'] })],
      [
        { name: '주일 5부 예배', playlistIds: ['P1'] },
        { name: '주일 5부예배', playlistIds: ['P2'] },
      ]
    );
    expect(sermons.map(s => s.series).sort()).toEqual(['주일 5부 예배', '주일 5부예배']);
  });
});

describe('rowsToLibrary — 카테고리 이름의 띄어쓰기', () => {
  it('제목의 시리즈가 띄어쓰기만 다르면 한 카테고리(가장 최근 편의 표기)', () => {
    const { sermons } = rowsToLibrary([
      row('new', { title: '마태복음 강해 2 | 제목 | 이요셉 목사', description: '2026년 3월 8일' }),
      row('old', { title: '마태복음강해 1 | 제목 | 이요셉 목사', description: '2026년 3월 1일' }),
    ]);
    expect(sermons.map(s => s.series)).toEqual(['마태복음 강해', '마태복음 강해']);
  });
});

describe('categoryPlaylistIds — 분류의 카테고리들에 담긴 재생목록', () => {
  it('카테고리 순서 · 그 안의 재생목록 순서대로, 두 카테고리에 같은 재생목록은 한 번', () => {
    expect(
      categoryPlaylistIds([
        {
          sort: 20,
          video_playlists: [
            { playlist_id: 'PL-C', sort: 20 },
            { playlist_id: 'PL-B', sort: 10 },
          ],
        },
        {
          sort: 10,
          video_playlists: [
            { playlist_id: 'PL-B', sort: 20 },
            { playlist_id: 'PL-A', sort: 10 },
          ],
        },
      ])
    ).toEqual(['PL-A', 'PL-B', 'PL-C']);
    expect(categoryPlaylistIds([])).toEqual([]);
  });
});
