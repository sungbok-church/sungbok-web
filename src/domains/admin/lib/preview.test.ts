import { describe, expect, it } from 'vitest';

import {
  PREVIEW_MARK,
  PREVIEW_READY,
  PREVIEW_SCROLL,
  PREVIEW_VALUES,
  PREVIEW_WIDTHS,
  readPreviewMessage,
  toPreviewAlbum,
  toPreviewIssue,
  toPreviewResource,
  toPreviewSermon,
} from './preview';

const ORIGIN = 'http://127.0.0.1:3011';

describe('readPreviewMessage', () => {
  it('예배 영상 — 분류의 카테고리 · 넣은 영상', () => {
    const values = { page: 'friday', categories: [], extra: [] };
    expect(
      readPreviewMessage(
        { origin: ORIGIN, data: { type: PREVIEW_VALUES, menu: 'worship-videos', values } },
        ORIGIN
      )
    ).toEqual({ type: PREVIEW_VALUES, menu: 'worship-videos', values });
  });

  it('같은 출처 · 정한 모양의 메시지만 받는다', () => {
    const values = { date: '2026-11-29', pages: [] };
    expect(
      readPreviewMessage(
        { origin: ORIGIN, data: { type: PREVIEW_VALUES, menu: 'bulletin', values } },
        ORIGIN
      )
    ).toEqual({ type: PREVIEW_VALUES, menu: 'bulletin', values });
    expect(
      readPreviewMessage(
        { origin: ORIGIN, data: { type: PREVIEW_VALUES, menu: 'newcomer-guide', values } },
        ORIGIN
      )
    ).toMatchObject({ menu: 'newcomer-guide' });
    expect(
      readPreviewMessage(
        { origin: ORIGIN, data: { type: PREVIEW_VALUES, menu: 'location', values } },
        ORIGIN
      )
    ).toMatchObject({ menu: 'location' });
    expect(
      readPreviewMessage(
        { origin: ORIGIN, data: { type: PREVIEW_VALUES, menu: 'pastors', values } },
        ORIGIN
      )
    ).toMatchObject({ menu: 'pastors' });
    for (const menu of ['staff', 'training'])
      expect(
        readPreviewMessage({ origin: ORIGIN, data: { type: PREVIEW_VALUES, menu, values } }, ORIGIN)
      ).toMatchObject({ menu });
    expect(readPreviewMessage({ origin: ORIGIN, data: { type: PREVIEW_READY } }, ORIGIN)).toEqual({
      type: PREVIEW_READY,
    });
    expect(
      readPreviewMessage({ origin: 'https://evil.test', data: { type: PREVIEW_READY } }, ORIGIN)
    ).toBeNull();
    expect(readPreviewMessage({ origin: ORIGIN, data: 'hello' }, ORIGIN)).toBeNull();
    expect(readPreviewMessage({ origin: ORIGIN, data: { type: 'other' } }, ORIGIN)).toBeNull();
  });
});

describe('readPreviewMessage — 고치는 자리로 미리보기를 옮기기(수정 화면 C안의 탭)', () => {
  it('정한 자리 이름만 받는다(맨 위 · 부서의 정보 · 사진 · 새가족 안내의 등록 절차 · 과정)', () => {
    for (const target of [
      'info',
      'photos',
      'steps',
      'course',
      'staff-0190a0b0-0000-7000-8000-0000000000c1',
      'stage-2',
    ])
      expect(
        readPreviewMessage({ origin: ORIGIN, data: { type: PREVIEW_SCROLL, target } }, ORIGIN)
      ).toEqual({ type: PREVIEW_SCROLL, target });
    expect(
      readPreviewMessage({ origin: ORIGIN, data: { type: PREVIEW_SCROLL, target: 'nope' } }, ORIGIN)
    ).toBeNull();
    expect(
      readPreviewMessage({ origin: ORIGIN, data: { type: PREVIEW_SCROLL, target: 'top' } }, ORIGIN)
    ).toEqual({ type: PREVIEW_SCROLL, target: 'top' });
    expect(
      readPreviewMessage({ origin: ORIGIN, data: { type: PREVIEW_SCROLL, target: 'body' } }, ORIGIN)
    ).toBeNull();
  });

  it('연혁의 자리는 쪽 번호마다(«history-1» ~ «history-12») — 모양이 틀린 이름은 받지 않는다', () => {
    for (const target of ['history-1', 'history-12'])
      expect(
        readPreviewMessage({ origin: ORIGIN, data: { type: PREVIEW_SCROLL, target } }, ORIGIN)
      ).toEqual({ type: PREVIEW_SCROLL, target });
    for (const target of ['history-', 'history-0', 'history-123', 'history-1"]'])
      expect(
        readPreviewMessage({ origin: ORIGIN, data: { type: PREVIEW_SCROLL, target } }, ORIGIN)
      ).toBeNull();
  });

  it('섬기는 이들의 자리는 직분(공통코드) id 마다 — 모양이 틀린 이름은 받지 않는다', () => {
    for (const target of ['staff-', 'staff-"]', `staff-${'a'.repeat(65)}`, 'staff-a b'])
      expect(
        readPreviewMessage({ origin: ORIGIN, data: { type: PREVIEW_SCROLL, target } }, ORIGIN)
      ).toBeNull();
  });
});

describe('readPreviewMessage — 고치는 자리 표시(칸 · 탭을 고르면 미리보기의 그 자리에 테두리 + 칸 이름)', () => {
  const mark = (data: Record<string, unknown>) =>
    readPreviewMessage({ origin: ORIGIN, data: { type: PREVIEW_MARK, ...data } }, ORIGIN);

  it('자리 이름 · 칸 이름 · 틀이 줄어 보이는 비율을 받는다', () => {
    expect(mark({ spot: { name: 'headline', label: '큰 글' }, scale: 0.56 })).toEqual({
      type: PREVIEW_MARK,
      spot: { name: 'headline', label: '큰 글' },
      scale: 0.56,
    });
    // 줄 자리(섬기는 이들의 직분 코드 id · 순서)
    expect(mark({ spot: { name: 'staff-0193-ab_c-2', label: '담당' }, scale: 1 })?.type).toBe(
      PREVIEW_MARK
    );
  });

  it('표시를 지운다(null) — 비율이 없거나 이상하면 1', () => {
    expect(mark({ spot: null })).toEqual({ type: PREVIEW_MARK, spot: null, scale: 1 });
    for (const scale of [0, -1, 2, Number.NaN, '0.5'])
      expect(mark({ spot: null, scale })).toEqual({ type: PREVIEW_MARK, spot: null, scale: 1 });
  });

  it('선택자에 들어가는 이름 · 긴 이름표는 받지 않는다', () => {
    for (const name of ['', 'a b', 'x"]', 'a'.repeat(81)])
      expect(mark({ spot: { name, label: '이름' }, scale: 1 })).toBeNull();
    for (const label of ['', 3, 'ㄱ'.repeat(51)])
      expect(mark({ spot: { name: 'title', label }, scale: 1 })).toBeNull();
    expect(mark({ spot: 'title', scale: 1 })).toBeNull();
    // 직분 이름(공통코드, 50자까지)이 탭 이름표가 된다
    expect(mark({ spot: { name: 'staff-a', label: 'ㄱ'.repeat(50) }, scale: 1 })?.type).toBe(
      PREVIEW_MARK
    );
  });
});

describe('toPreviewIssue', () => {
  it('폼의 값(저장 전) → 공개 화면의 호 — 그림만, Storage 주소로', () => {
    expect(
      toPreviewIssue(
        {
          date: '2026-11-29',
          pages: [
            {
              path: 'bulletin/l/1.webp',
              kind: 'IMAGE',
              width: 1200,
              height: 854,
              bytes: 1,
              originalName: '1.webp',
              alt: null,
              variants: [[640, 'bulletin/l/1-640.webp']],
            },
          ],
        },
        'https://x.supabase.co'
      )
    ).toEqual({
      id: '2026-11-29',
      status: 'published',
      date: '2026-11-29',
      pages: [
        {
          src: 'https://x.supabase.co/storage/v1/object/public/media/bulletin/l/1.webp',
          width: 1200,
          height: 854,
          // 올릴 때 만든 폭별 파일도 공개 주소로(쪽 고르기 썸네일이 작은 파일을 받는다)
          variants: [
            [640, 'https://x.supabase.co/storage/v1/object/public/media/bulletin/l/1-640.webp'],
          ],
        },
      ],
    });
  });
});

describe('PREVIEW_WIDTHS', () => {
  it('PC · 태블릿 · 휴대폰', () => {
    expect(PREVIEW_WIDTHS.map(w => [w.label, w.width])).toEqual([
      ['PC', 1280],
      ['태블릿', 768],
      ['휴대폰', 375],
    ]);
  });
});

describe('readPreviewMessage — 영상(주일광고 · 성복의 뜰)', () => {
  it('두 메뉴의 값도 받는다, 모르는 메뉴는 버린다', () => {
    const values = {
      title: 't',
      categoryLabel: '주일광고',
      date: '2026-11-29',
      videoId: null,
      description: '',
    };
    expect(
      readPreviewMessage(
        { origin: ORIGIN, data: { type: PREVIEW_VALUES, menu: 'garden', values } },
        ORIGIN
      )
    ).toEqual({ type: PREVIEW_VALUES, menu: 'garden', values });
    expect(
      readPreviewMessage(
        { origin: ORIGIN, data: { type: PREVIEW_VALUES, menu: 'users', values } },
        ORIGIN
      )
    ).toBeNull();
  });
});

describe('toPreviewSermon', () => {
  it('폼의 값 → 공개 «영상 한 편» 화면의 영상 — 분류 이름이 묶음 자리에', () => {
    expect(
      toPreviewSermon({
        title: '11월 29일 주일 광고',
        categoryLabel: '주일광고',
        date: '2026-11-29',
        videoId: 'Cm0wL9_z9uM',
        description: '광고',
      })
    ).toEqual({
      id: 'Cm0wL9_z9uM',
      title: '11월 29일 주일 광고',
      series: '주일광고',
      date: '2026-11-29',
      dateFrom: 'sermon',
      thumbnail: 'https://i.ytimg.com/vi/Cm0wL9_z9uM/hqdefault.jpg',
      poster: 'https://i.ytimg.com/vi/Cm0wL9_z9uM/hqdefault.jpg',
    });
  });
  it('유튜브에서 옮겨 와 날짜를 아직 고치지 않은 글은 공개 화면처럼 «업로드» 날짜로 그린다', () => {
    expect(
      toPreviewSermon({
        title: 't',
        categoryLabel: '주일광고',
        date: '2026-11-29',
        videoId: 'Cm0wL9_z9uM',
        description: '',
        dateFromUpload: true,
      })?.dateFrom
    ).toBe('upload');
  });
  it('영상이 없으면 null(그릴 것이 없다)', () => {
    expect(
      toPreviewSermon({
        title: 't',
        categoryLabel: '',
        date: '2026-11-29',
        videoId: null,
        description: '',
      })
    ).toBeNull();
  });
});

describe('toPreviewAlbum', () => {
  it('폼의 값 → 공개 앨범 화면의 한 건 — 그림만, Storage 주소로', () => {
    expect(
      toPreviewAlbum(
        {
          title: '여름성경학교',
          categoryLabel: '다음세대',
          images: [
            {
              path: 'album/l/1.webp',
              kind: 'IMAGE',
              width: 700,
              height: 998,
              bytes: 1,
              originalName: '1.webp',
              alt: null,
            },
          ],
        },
        'https://x.supabase.co'
      )
    ).toEqual({
      id: 'preview',
      status: 'published',
      title: '여름성경학교',
      category: '다음세대',
      images: [
        {
          src: 'https://x.supabase.co/storage/v1/object/public/media/album/l/1.webp',
          width: 700,
          height: 998,
          variants: [],
        },
      ],
    });
  });
  it('앨범 메뉴의 값도 받는다', () => {
    const values = { title: 't', categoryLabel: '', images: [] };
    expect(
      readPreviewMessage(
        { origin: ORIGIN, data: { type: PREVIEW_VALUES, menu: 'album', values } },
        ORIGIN
      )
    ).toEqual({ type: PREVIEW_VALUES, menu: 'album', values });
  });
});

describe('toPreviewResource', () => {
  const f = (path: string, kind: 'PDF' | 'IMAGE') => ({
    path,
    kind,
    width: kind === 'IMAGE' ? 1200 : null,
    height: kind === 'IMAGE' ? 1698 : null,
    bytes: 1,
    originalName: kind === 'PDF' ? '시트지.pdf' : '1.webp',
    alt: null,
  });
  it('폼의 값 → 공개 «문서 열람» 의 한 건 — 원본 · 쪽 그림 · 영상 링크(유튜브)', () => {
    const { resource, videoLinks } = toPreviewResource(
      {
        section: 'SUNDAY',
        seriesLabel: '사도행전 강해',
        episode: '66',
        title: '도장 깨기',
        date: '2026-10-25',
        year: '',
        passage: '사도행전 13:4-7',
        file: [f('resources/l/a.pdf', 'PDF')],
        pages: [f('resources/l/1.webp', 'IMAGE')],
        videoIds: ['YYW0D6JNrGQ'],
      },
      'https://x.supabase.co'
    );
    expect(resource).toEqual({
      id: 'preview',
      status: 'published',
      section: 'sunday',
      group: '사도행전 강해',
      episode: 66,
      title: '도장 깨기',
      date: '2026-10-25',
      passage: '사도행전 13:4-7',
      file: {
        url: 'https://x.supabase.co/storage/v1/object/public/media/resources/l/a.pdf',
        name: '시트지.pdf',
        kind: 'pdf',
      },
      pages: [
        {
          src: 'https://x.supabase.co/storage/v1/object/public/media/resources/l/1.webp',
          width: 1200,
          height: 1698,
          variants: [],
        },
      ],
      videoIds: ['YYW0D6JNrGQ'],
    });
    expect(videoLinks).toEqual([
      {
        videoId: 'YYW0D6JNrGQ',
        href: 'https://www.youtube.com/watch?v=YYW0D6JNrGQ',
        external: true,
      },
    ]);
  });
  it('날짜가 없으면 연도, 원본이 없으면 file 없음', () => {
    const { resource } = toPreviewResource(
      {
        section: 'SEASONAL',
        seriesLabel: '명절',
        episode: '',
        title: 't',
        date: '',
        year: '2025',
        passage: '',
        file: [],
        pages: [],
        videoIds: [],
      },
      ''
    );
    expect(resource).toMatchObject({ section: 'seasonal', year: '2025' });
    expect(resource).not.toHaveProperty('file');
    expect(resource).not.toHaveProperty('date');
  });
});
