import { describe, expect, it } from 'vitest';

import { toResource, toResourceRef } from './resourceModel';

const BASE = 'https://x.supabase.co';
const url = (p: string) => `${BASE}/storage/v1/object/public/media/${p}`;

describe('toResource — 설교 시트지 한 건(공개 화면 · 관리자 미리보기가 같이 쓴다)', () => {
  const base = {
    id: '7',
    section: 'sunday' as const,
    group: '사도행전 강해',
    title: '도장 깨기',
    pages: [],
    videoIds: ['YYW0D6JNrGQ'],
  };

  it('원본이 PDF · 한글이면 내려받기 파일로, 쪽은 크기를 아는 그림만', () => {
    expect(
      toResource(
        {
          ...base,
          episode: 66,
          date: '2026-10-25',
          passage: '행 1:1',
          original: { kind: 'PDF', path: 'r/a.pdf', name: '사도행전.pdf' },
          pages: [
            {
              kind: 'IMAGE',
              path: 'r/1.webp',
              width: 2600,
              height: 1838,
              variants: [
                [1280, 'r/1-1280.webp'],
                [640, 'r/1-640.webp'],
              ],
            },
            { kind: 'IMAGE', path: 'r/2.webp', width: null, height: null },
          ],
        },
        BASE
      )
    ).toEqual({
      id: '7',
      status: 'published',
      section: 'sunday',
      group: '사도행전 강해',
      episode: 66,
      title: '도장 깨기',
      date: '2026-10-25',
      passage: '행 1:1',
      file: { url: url('r/a.pdf'), name: '사도행전.pdf', kind: 'pdf' },
      // 페이지의 문서 칸은 폭별 파일(좁은 것부터), «크게 보기» 는 원본(src)
      pages: [
        {
          src: url('r/1.webp'),
          width: 2600,
          height: 1838,
          variants: [
            [640, url('r/1-640.webp')],
            [1280, url('r/1-1280.webp')],
          ],
        },
      ],
      videoIds: ['YYW0D6JNrGQ'],
    });
  });

  it('날짜가 없으면 연도, 둘 다 없으면 둘 다 뺀다 · 원본이 그림이면 내려받기 파일이 없다', () => {
    const r = toResource(
      { ...base, year: '2025', original: { kind: 'IMAGE', path: 'r/x.webp', name: 'x.jpg' } },
      BASE
    );
    expect(r).toMatchObject({ year: '2025' });
    expect(r).not.toHaveProperty('date');
    expect(r).not.toHaveProperty('file');
    expect(toResource(base, BASE)).not.toHaveProperty('year');
  });

  it('한글 파일(HWP)', () => {
    expect(
      toResource({ ...base, original: { kind: 'HWP', path: 'r/a.hwp', name: 'a.hwp' } }, BASE).file
    ).toEqual({ url: url('r/a.hwp'), name: 'a.hwp', kind: 'hwp' });
  });
});

describe('toResourceRef — 목록에 싣는 요약(쪽 그림 · 영상 id 빼고)', () => {
  it('목록이 쓰는 칸만 남기고 쪽 그림 · 영상 id 는 뺀다(자료 수 × 쪽 수만큼 화면 데이터가 커지지 않게)', () => {
    const full = toResource(
      {
        id: '7',
        section: 'sunday',
        group: '사도행전 강해',
        title: '도장 깨기',
        episode: 3,
        date: '2026-10-25',
        passage: '행 1:1',
        original: { kind: 'PDF', path: 'resources/L/a.pdf', name: 'a.pdf' },
        pages: [{ kind: 'IMAGE', path: 'resources/L/1.webp', width: 1200, height: 1698 }],
        videoIds: ['YYW0D6JNrGQ'],
      },
      BASE
    );
    expect(full.pages).toHaveLength(1);
    const ref = toResourceRef(full);
    expect(ref).not.toHaveProperty('pages');
    expect(ref).not.toHaveProperty('videoIds');
    expect(ref).toMatchObject({
      id: '7',
      title: '도장 깨기',
      group: '사도행전 강해',
      episode: 3,
      file: full.file,
    });
  });
});
