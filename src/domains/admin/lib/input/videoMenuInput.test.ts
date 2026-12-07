import { describe, expect, it } from 'vitest';

import { nextVideoSlug, videoMenuErrors, videoMenuSaveSchema } from './videoMenuInput';

const valid = {
  id: null,
  seen: null,
  parent: 'worship',
  slug: 'dawn',
  label: '새벽예배',
};

describe('videoMenuSaveSchema — 메뉴 관리 › 분류(이름 · 영문 주소)', () => {
  it('맞는 값은 앞뒤 빈칸을 지워 통과', () => {
    const r = videoMenuSaveSchema.safeParse({ ...valid, label: ' 새벽예배 ' });
    expect(r.success && r.data.label).toBe('새벽예배');
  });

  it('재생목록 · 카테고리 방식은 받지 않는다(«예배 영상» 화면에서 고친다)', () => {
    const r = videoMenuSaveSchema.safeParse({ ...valid, chips: 'PLAYLIST', playlists: [] });
    expect(r.success && Object.keys(r.data).sort()).toEqual(
      ['id', 'label', 'parent', 'seen', 'slug'].sort()
    );
  });

  it('칸별 오류 — 이름 · 영문 주소', () => {
    expect(videoMenuErrors({ ...valid, label: '', slug: 'Dawn!' })).toEqual({
      label: '이름을 넣어 주세요.',
      slug: '영문 주소는 영문 소문자로 시작하고 영문 소문자 · 숫자 · - 만 씁니다.',
    });
    expect(videoMenuErrors({ ...valid, label: '가'.repeat(21) }).label).toBe(
      '이름은 20자까지입니다.'
    );
  });

  it('교회소식 영상 메뉴 이름(announcements · garden)은 영문 주소로 쓰지 못한다', () => {
    expect(videoMenuErrors({ ...valid, slug: 'garden' }).slug).toBe('이미 쓰는 영문 주소입니다.');
  });

  it('고칠 때는 id · 연 때의 수정 시각이 있어야 한다', () => {
    expect(
      videoMenuSaveSchema.safeParse({
        ...valid,
        id: '019a0000-0000-7000-8000-000000000001',
        seen: null,
      }).success
    ).toBe(false);
  });
});

describe('영문 주소 자동(비워 두면)', () => {
  it('새 분류는 영문 주소를 비워도 된다(저장할 때 정한다)', () => {
    expect(videoMenuSaveSchema.safeParse({ ...valid, slug: '' }).success).toBe(true);
    expect(videoMenuSaveSchema.safeParse({ ...valid, slug: '  ' }).success).toBe(true);
  });

  it('고칠 때는 비울 수 없다', () => {
    expect(
      videoMenuSaveSchema.safeParse({
        ...valid,
        id: '019a0000-0000-7000-8000-000000000001',
        seen: 't',
        slug: '',
      }).success
    ).toBe(false);
  });

  it('nextVideoSlug — v + 이미 쓴 v 번호 중 가장 큰 것 + 1', () => {
    expect(nextVideoSlug([])).toBe('v1');
    expect(nextVideoSlug(['sunday', 'friday'])).toBe('v1');
    expect(nextVideoSlug(['sunday', 'v1', 'v3', 'vx', 'v02'])).toBe('v4');
  });
});
