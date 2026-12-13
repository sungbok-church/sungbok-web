// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { staffMembers } from '@/domains/about/api/staff';
import { TRAINING_DEFAULTS, trainingStages } from '@/domains/about/api/training';

import {
  firstSpot,
  focusFieldIds,
  spotTable,
  staffMemberShown,
  trainingCourseShown,
  trainingWeeks,
} from './previewSpot';

/** 포커스가 들어간 곳 → 자리(수정 화면이 그릴 때마다 하는 계산) */
const spotOfFocus = (target: Element, root: Element, resolve: Parameters<typeof firstSpot>[1]) =>
  firstSpot(focusFieldIds(target, root), resolve);

const panel = (html: string) => {
  const root = document.createElement('div');
  root.innerHTML = html;
  document.body.replaceChildren(root);
  return root;
};

const SPOTS: Record<string, { name: string; label: string }> = {
  'pastor-headline': { name: 'headline', label: '큰 글' },
  'pastor-photo': { name: 'photo', label: '사진' },
};
const resolve = (id: string) => SPOTS[id] ?? null;

describe('firstSpot(focusFieldIds) — 포커스가 들어간 칸 → 미리보기의 자리', () => {
  it('칸의 id 로', () => {
    const root = panel('<input id="pastor-headline" />');
    expect(spotOfFocus(root.querySelector('input')!, root, resolve)).toEqual(
      SPOTS['pastor-headline']
    );
  });

  it('id 가 없는 안쪽 단추(파일 칸 등)는 그 칸(Field)의 라벨이 가리키는 id 로', () => {
    const root = panel(
      '<div data-slot="field"><label for="pastor-photo">사진</label><div id="x"><button>파일 고르기</button></div></div>'
    );
    expect(spotOfFocus(root.querySelector('button')!, root, resolve)).toEqual(
      SPOTS['pastor-photo']
    );
  });

  it('id 를 가진 바깥 상자로 — 라벨이 없을 때', () => {
    const root = panel('<div id="pastor-photo"><button>올리기</button></div>');
    expect(spotOfFocus(root.querySelector('button')!, root, resolve)).toEqual(
      SPOTS['pastor-photo']
    );
  });

  it('자리가 없는 칸 · 탭 단추는 null(탭의 자리로 돌아간다)', () => {
    const root = panel('<button role="tab">인사말</button><input id="pastor-email" />');
    expect(spotOfFocus(root.querySelector('button')!, root, resolve)).toBeNull();
    expect(spotOfFocus(root.querySelector('input')!, root, resolve)).toBeNull();
  });

  it('패널 바깥은 보지 않는다', () => {
    const root = panel('<input id="in" />');
    const outside = document.createElement('div');
    outside.id = 'pastor-headline';
    outside.appendChild(root);
    document.body.replaceChildren(outside);
    expect(spotOfFocus(root.querySelector('input')!, root, resolve)).toBeNull();
  });
});

describe('spotTable — 칸 id → 자리 표', () => {
  it('표에 있는 id 만(객체의 기본 이름은 자리가 아니다)', () => {
    const resolve = spotTable({ 'loc-phone': { name: 'phone', label: '전화' } });
    expect(resolve('loc-phone')).toEqual({ name: 'phone', label: '전화' });
    expect(resolve('loc-email')).toBeNull();
    expect(resolve('constructor')).toBeNull();
    expect(resolve('toString')).toBeNull();
  });
});

describe('focusFieldIds — 포커스가 들어간 칸의 id 후보(가까운 것부터)', () => {
  it('포커스된 것 · 그 칸의 라벨이 가리키는 id · id 를 가진 바깥 상자', () => {
    const root = panel(
      '<div id="row-1"><div data-slot="field"><label for="pastor-photo">사진</label><div><button id="pick">고르기</button></div></div></div>'
    );
    expect(focusFieldIds(root.querySelector('button')!, root)).toEqual([
      'pick',
      'pastor-photo',
      'row-1',
    ]);
  });

  it('패널 바깥(떠 있는 창 등)은 빈 목록', () => {
    const root = panel('<input id="in" />');
    const popup = document.createElement('input');
    popup.id = 'pastor-headline';
    document.body.appendChild(popup);
    expect(focusFieldIds(popup, root)).toEqual([]);
  });
});

// 줄 번호로 자리를 정하니, 공개 화면이 빼는 줄과 폼이 건너 세는 줄이 같아야 한다 — 공개 변환에 조건이 더해지면 여기서 깨진다
describe('공개 화면이 그리는 줄 — 폼이 건너 세는 줄과 같다', () => {
  const courses = [
    { name: '제자훈련', weeks: '12' },
    { name: '', weeks: '12' },
    { name: '제자훈련', weeks: '' },
    { name: '제자훈련', weeks: '  ' },
    { name: '제자훈련', weeks: '1.5' },
    { name: '제자훈련', weeks: 'abc' },
    { name: '제자훈련', weeks: ' 8 ' },
    { name: '제자훈련', weeks: '0' },
  ];
  it.each(courses)('양육·훈련 과정 %o', c => {
    const drawn =
      trainingStages([
        { title: 't', courses: [{ ...c, weeks: trainingWeeks(c.weeks), description: '' }] },
      ]) !== TRAINING_DEFAULTS;
    expect(trainingCourseShown(c)).toBe(drawn);
  });

  it.each([{ name: '홍길동' }, { name: '' }])('섬기는 이들 %o', m => {
    const drawn =
      staffMembers(
        [{ role_id: 'r', name: m.name, duties: [] }],
        [{ id: 'r', label: '목사' }],
        [],
        ''
      ).length === 1;
    expect(staffMemberShown(m)).toBe(drawn);
  });
});
