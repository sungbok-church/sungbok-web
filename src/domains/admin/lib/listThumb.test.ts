import { describe, expect, it } from 'vitest';

import { coverFile, LIST_COVER, LIST_COVER_TABLE } from './listThumb';

const f = (path: string, sort: number, kind = 'IMAGE') => ({
  path,
  kind,
  width: 10,
  height: 10,
  sort,
  variants: null,
});

describe('coverFile — 목록 썸네일로 쓸 첫 그림 · 파일 수', () => {
  it('DB 가 순서대로 한 장만 준 표지 + 따로 센 장수', () => {
    expect(coverFile({ files: [f('a', 1)] }, { files: [{ count: 12 }] })).toEqual({
      cover: f('a', 1),
      count: 12,
    });
  });
  it('묶음이 없거나 첫 파일이 그림이 아니면 표지 없음', () => {
    expect(coverFile(null, null)).toEqual({ cover: null, count: 0 });
    expect(coverFile({ files: [f('p', 0, 'PDF')] }, { files: [{ count: 1 }] })).toEqual({
      cover: null,
      count: 1,
    });
  });
  it('읽을 칸(표지 한 장 · 장수) — 표지 묶음 이름으로 순서 · 한 장을 건다', () => {
    expect(LIST_COVER).toBe(
      'cover:file_lists(files(path, kind, width, height, sort, variants)), pages:file_lists(files(count))'
    );
    expect(LIST_COVER_TABLE).toBe('cover.files');
  });
});
