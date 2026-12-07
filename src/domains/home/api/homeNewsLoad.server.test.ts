import { describe, expect, it } from 'vitest';

import { toHomeNewsItems } from './homeNewsLoad.server';

const BASE = 'https://x.supabase.co';
const file = (sort: number) => ({
  path: `album/l/${sort}.webp`,
  kind: 'IMAGE',
  width: 700,
  height: 998,
  sort,
  variants: [[640, `album/l/${sort}-640.webp`]] as unknown,
});

describe('toHomeNewsItems', () => {
  it('교회앨범 — 표지는 첫 장(폭별 파일 포함), 날짜는 등록일의 서울 날짜, 주소는 번호', () => {
    const [item] = toHomeNewsItems(
      [
        {
          slug: '5',
          title: '중.고등부 연합수련회',
          // 서울 8월 1일 새벽 = UTC 7월 31일 — 서버(UTC)에서 그대로 자르면 하루 어긋난다
          created_at: '2026-07-31T17:30:00+00:00',
          categories: { label: '다음세대' },
          file_lists: { files: [file(2), file(1)] },
        },
      ],
      [],
      BASE
    );
    expect(item).toEqual({
      title: '중.고등부 연합수련회',
      category: '다음세대',
      date: '2026-08-01',
      image: {
        type: 'photo',
        photo: {
          src: `${BASE}/storage/v1/object/public/media/album/l/1.webp`,
          width: 700,
          height: 998,
          variants: [[640, `${BASE}/storage/v1/object/public/media/album/l/1-640.webp`]],
        },
      },
      href: '/news/album/5',
    });
  });

  it('그림이 없는 앨범은 뺀다', () => {
    expect(
      toHomeNewsItems(
        [
          {
            slug: '6',
            title: '빈 앨범',
            created_at: '2026-12-01T00:00:00Z',
            categories: null,
            file_lists: { files: [] },
          },
        ],
        [],
        BASE
      )
    ).toEqual([]);
  });

  it('성복의 뜰 — 글의 날짜, 큰 표지(poster — 헤드라인이 320px 썸네일을 늘려 흐리지 않게), 없으면 썸네일 · 유튜브 기본 썸네일, 주소는 영상 id', () => {
    const items = toHomeNewsItems(
      [],
      [
        {
          title: '가을 부흥집회 3일차',
          date: '2026-11-27',
          video_id: 'abcdefghijk',
          thumbnail: 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg',
          poster: 'https://i.ytimg.com/vi/abcdefghijk/maxresdefault.jpg',
          categories: { label: '부흥집회' },
        },
        {
          title: '교회 소식',
          date: '2026-11-20',
          video_id: 'zyxwvutsrqp',
          thumbnail: null,
          poster: null,
          categories: null,
        },
      ],
      BASE
    );
    expect(items).toEqual([
      {
        title: '가을 부흥집회 3일차',
        category: '부흥집회',
        date: '2026-11-27',
        image: { type: 'youtube', src: 'https://i.ytimg.com/vi/abcdefghijk/maxresdefault.jpg' },
        href: '/news/garden/abcdefghijk',
      },
      {
        title: '교회 소식',
        category: '',
        date: '2026-11-20',
        image: { type: 'youtube', src: 'https://i.ytimg.com/vi/zyxwvutsrqp/hqdefault.jpg' },
        href: '/news/garden/zyxwvutsrqp',
      },
    ]);
  });

  it('큰 표지가 없으면 등록할 때 확인한 썸네일', () => {
    const [item] = toHomeNewsItems(
      [],
      [
        {
          title: '교회 소식',
          date: '2026-11-20',
          video_id: 'zyxwvutsrqp',
          thumbnail: 'https://i.ytimg.com/vi/zyxwvutsrqp/hqdefault.jpg',
          poster: null,
          categories: null,
        },
      ],
      BASE
    );
    expect(item.image).toEqual({
      type: 'youtube',
      src: 'https://i.ytimg.com/vi/zyxwvutsrqp/hqdefault.jpg',
    });
  });
});
