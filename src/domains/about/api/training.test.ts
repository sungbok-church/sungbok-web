import { describe, expect, it } from 'vitest';

import { TRAINING_DEFAULTS, trainingStages } from './training';

describe('trainingStages', () => {
  it('코스 › 과정을 화면 값으로(주는 숫자)', () => {
    expect(
      trainingStages([
        { title: '기초코스', courses: [{ name: '새가족 훈련', weeks: 5, description: '설명' }] },
      ])
    ).toEqual([
      { title: '기초코스', courses: [{ name: '새가족 훈련', weeks: 5, description: '설명' }] },
    ]);
  });

  it('모양이 틀린 과정은 빼고(이름 · 주 없음), 과정이 없는 코스도 뺀다 — 비면 기본값', () => {
    expect(
      trainingStages([
        {
          title: '가',
          courses: [{ name: 'a', weeks: '5' }, { weeks: 3 }, { name: 'b', weeks: 2 }],
        },
        { title: '나', courses: [] },
        { courses: [{ name: 'c', weeks: 1 }] },
      ])
    ).toEqual([{ title: '가', courses: [{ name: 'b', weeks: 2, description: '' }] }]);
    expect(trainingStages(null)).toEqual(TRAINING_DEFAULTS);
  });

  it('기본값 — 코드에 있던 세 코스', () => {
    expect(TRAINING_DEFAULTS.map(s => s.title)).toEqual(['기초코스', '성장코스', '섬김코스']);
  });
});
