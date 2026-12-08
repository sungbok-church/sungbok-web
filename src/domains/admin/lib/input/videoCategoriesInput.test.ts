import { describe, expect, it } from 'vitest';

import { videoCategoriesErrors, videoCategoriesSaveSchema } from './videoCategoriesInput';

const PL = 'PLE3XUsm60vXReuAeLlqN54aIFNDyQl8yZ';
const PL2 = 'PLE3XUsm60vXQS7HcbZ2unTf-nZfjLWXsQ';
const ID = '019a0000-0000-7000-8000-000000000001';

const valid = {
  menuId: ID,
  seen: [{ id: ID, name: '금요 생수의 강', playlists: [PL] }],
  categories: [
    { id: ID, name: ' 금요 생수의 강 ', playlists: [PL] },
    { id: null, name: '월삭예배', playlists: [] },
  ],
};

describe('videoCategoriesSaveSchema — 예배 영상 › 분류의 카테고리', () => {
  it('맞는 값은 이름 앞뒤 빈칸을 지워 통과(재생목록 없는 카테고리도 저장할 수 있다)', () => {
    const r = videoCategoriesSaveSchema.safeParse(valid);
    expect(r.success && r.data.categories.map(c => c.name)).toEqual(['금요 생수의 강', '월삭예배']);
  });

  it('카테고리가 하나도 없어도 된다(모두 지우기)', () => {
    expect(videoCategoriesSaveSchema.safeParse({ ...valid, categories: [] }).success).toBe(true);
  });

  it('이름 — 비었거나 20자 넘거나 겹치면 그 줄에 단다', () => {
    expect(
      videoCategoriesErrors({
        ...valid,
        categories: [
          { id: null, name: '', playlists: [] },
          { id: null, name: '가'.repeat(21), playlists: [] },
          { id: null, name: '월삭예배', playlists: [] },
          { id: null, name: '월삭예배 ', playlists: [] },
        ],
      })
    ).toEqual({
      'categories.0.name': '카테고리 이름을 넣어 주세요.',
      'categories.1.name': '카테고리 이름은 20자까지입니다.',
      'categories.3.name': '같은 이름의 카테고리가 있습니다.',
    });
  });

  it('재생목록 — 모양이 아니거나 한 카테고리에 두 번이거나 10개를 넘으면 막는다', () => {
    const errors = (playlists: string[]) =>
      videoCategoriesErrors({ ...valid, categories: [{ id: null, name: '가', playlists }] });
    expect(errors(['없음'])['categories.0.playlists.0']).toBe('재생목록이 아닙니다.');
    expect(errors([PL, PL])['categories.0.playlists']).toBe('같은 재생목록이 두 번 들어 있습니다.');
    expect(
      errors(Array.from({ length: 11 }, (_, i) => `${PL.slice(0, 30)}${i}`))[
        'categories.0.playlists'
      ]
    ).toBe('재생목록은 카테고리마다 10개까지입니다.');
  });

  it('다른 카테고리에 같은 재생목록은 넣을 수 있다(그 영상은 두 카테고리에 다 보인다)', () => {
    expect(
      videoCategoriesSaveSchema.safeParse({
        ...valid,
        categories: [
          { id: null, name: '가', playlists: [PL, PL2] },
          { id: null, name: '나', playlists: [PL] },
        ],
      }).success
    ).toBe(true);
  });

  it('카테고리는 20개까지', () => {
    const categories = Array.from({ length: 21 }, (_, i) => ({
      id: null,
      name: `카테고리 ${i}`,
      playlists: [],
    }));
    expect(videoCategoriesErrors({ ...valid, categories }).categories).toBe(
      '카테고리는 20개까지입니다.'
    );
  });
});
