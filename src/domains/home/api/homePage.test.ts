import { describe, expect, it } from 'vitest';

import {
  HOME_PAGE_DEFAULTS,
  type HomePageRow,
  mottoLines,
  rowToHomePage,
  stripRows,
} from './homePage';

const BASE = 'https://x.supabase.co';
const ROW = {
  motto_eyebrow: '2026년 표어',
  motto_text: '새 사람을 입고\n묵은 땅을 기경하라',
  motto_accent: '묵은 땅',
  motto_verse: '에베소서 4:22–24 · 호세아 10:12',
  youth_video_id: 'abcDEF12345',
  youth_eyebrow: '● 청년 예배',
  youth_title: '청년 예배',
  youth_channel_label: '청년부 유튜브 채널',
  youth_channel_href: 'https://www.youtube.com/@x',
  youth_when: '매주 토요일 오후 7시 · 비전홀',
  strip: null as HomePageRow['strip'],
};
const file = (sort: number, kind = 'IMAGE') => ({
  path: `home/s/${sort}.webp`,
  kind,
  width: 1600,
  height: 1000,
  alt: null,
  sort,
  variants: null as unknown,
});

describe('rowToHomePage', () => {
  it('표어 · LP · 모이는 때를 화면 값으로', () => {
    const page = rowToHomePage(BASE, ROW);
    expect(page.motto).toEqual({
      eyebrow: '2026년 표어',
      text: '새 사람을 입고\n묵은 땅을 기경하라',
      accent: '묵은 땅',
      verse: '에베소서 4:22–24 · 호세아 10:12',
    });
    expect(page.youth).toEqual({
      videoId: 'abcDEF12345',
      labels: {
        eyebrow: '● 청년 예배',
        title: '청년 예배',
        channel: { label: '청년부 유튜브 채널', href: 'https://www.youtube.com/@x' },
      },
      when: '매주 토요일 오후 7시 · 비전홀',
    });
  });

  it('채널 링크가 없으면 null, 모이는 때가 없으면 null', () => {
    const page = rowToHomePage(BASE, {
      ...ROW,
      youth_channel_label: null,
      youth_channel_href: null,
      youth_when: null,
    });
    expect(page.youth.labels.channel).toBeNull();
    expect(page.youth.when).toBeNull();
  });

  it('사진 띠 — 올린 그림을 순서대로(그림이 아닌 파일은 뺀다), 없으면 null(화면이 레포의 사진)', () => {
    expect(rowToHomePage(BASE, ROW).strip).toBeNull();
    expect(rowToHomePage(BASE, { ...ROW, strip: { files: [] } }).strip).toBeNull();
    const strip = rowToHomePage(BASE, {
      ...ROW,
      strip: { files: [file(2), file(3, 'PDF'), file(1)] },
    }).strip;
    expect(strip?.map(p => p.src)).toEqual([
      `${BASE}/storage/v1/object/public/media/home/s/1.webp`,
      `${BASE}/storage/v1/object/public/media/home/s/2.webp`,
    ]);
  });

  it('기본값 — DB 를 읽지 못했을 때의 홈(지금 코드의 값과 같다)', () => {
    expect(HOME_PAGE_DEFAULTS.youth.videoId).toBe('HYruCseVKZo');
    expect(HOME_PAGE_DEFAULTS.strip).toBeNull();
    expect(HOME_PAGE_DEFAULTS.motto.accent).toBe('묵은 땅');
  });
});

describe('mottoLines', () => {
  it('줄바꿈으로 줄을 나누고, 색을 넣을 낱말을 그 자리에서 가른다', () => {
    expect(mottoLines('새 사람을 입고\n묵은 땅을 기경하라', '묵은 땅')).toEqual([
      [{ text: '새 사람을 입고', accent: false }],
      [
        { text: '묵은 땅', accent: true },
        { text: '을 기경하라', accent: false },
      ],
    ]);
  });

  it('색 낱말이 없거나 표어에 없으면 색 없이', () => {
    expect(mottoLines('한 줄', null)).toEqual([[{ text: '한 줄', accent: false }]]);
    expect(mottoLines('한 줄', '없는 말')).toEqual([[{ text: '한 줄', accent: false }]]);
  });

  it('빈 줄은 뺀다', () => {
    expect(mottoLines('가\n\n나', null)).toHaveLength(2);
  });
});

describe('stripRows', () => {
  it('세 줄 — 첫 줄은 히어로 자리를 셋째 칸에, 둘째 · 셋째 줄은 같은 사진을 다른 순서로', () => {
    const photos = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const [top, bottom, third] = stripRows(photos, 2);
    expect(top.slice(0, 4)).toEqual([{ src: 'a' }, { src: 'b' }, { hero: true }, { src: 'c' }]);
    expect(bottom.map(t => t.src)).toEqual(['e', 'f', 'g', 'h', 'a', 'b', 'c', 'd']);
    expect(third.map(t => t.src)).toEqual(['c', 'd', 'e', 'f', 'g', 'h', 'a', 'b']);
  });

  it('사진이 적으면 줄마다 8칸이 될 때까지 되풀이한다 — 띠가 흐르다 끝이 비지 않게', () => {
    const [top, bottom, third] = stripRows(['a', 'b', 'c'], 2);
    expect(top.filter(t => t.src)).toHaveLength(9);
    expect(top.filter(t => t.hero)).toHaveLength(1);
    expect(bottom).toHaveLength(9);
    expect(third).toHaveLength(9);
    const [one] = stripRows(['a'], 2);
    expect(one).toEqual([
      ...Array(2).fill({ src: 'a' }),
      { hero: true },
      ...Array(6).fill({ src: 'a' }),
    ]);
  });
});
