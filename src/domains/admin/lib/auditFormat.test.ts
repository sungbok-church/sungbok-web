import { describe, expect, it } from 'vitest';

import { actionLabel, formatChanges, subjectOf, tableLabel, worshipRowLabel } from './auditFormat';

describe('formatChanges', () => {
  it('예배 시간표 — 요일은 한글, 시각(starts_at)은 날짜 없는 «시:분», 안내 칸 이름은 «안내»', () => {
    expect(
      formatChanges({
        table_name: 'worship_services',
        action: 'UPDATE',
        changes: {
          day: ['SUNDAY', 'DAWN'],
          starts_at: ['11:00:00', '05:30:00'],
          note: [null, '월~금'],
        },
      })
    ).toEqual([
      { field: '요일', before: '주일', after: '새벽' },
      { field: '시각', before: '11:00', after: '05:30' },
      { field: '안내', before: '(없음)', after: '월~금' },
    ]);
    expect(tableLabel('worship_services')).toBe('예배 시간표');
  });

  it('수정 — 바뀐 칸만 «이전 → 이후», 칸 이름은 한글', () => {
    expect(
      formatChanges({
        table_name: 'groups',
        action: 'UPDATE',
        changes: { name: ['주보', '주보 담당'], is_active: [true, false] },
      })
    ).toEqual([
      { field: '이름', before: '주보', after: '주보 담당' },
      { field: '사용 여부', before: '예', after: '아니오' },
    ]);
  });

  it('개인정보 칸(새가족의 이름 · 연락처 · 남긴 말 · 메모)은 «(값 숨김)»', () => {
    expect(
      formatChanges({ table_name: 'newcomers', action: 'UPDATE', changes: { name: null } })
    ).toEqual([{ field: '이름', before: '(값 숨김)', after: '(값 숨김)' }]);
    expect(
      formatChanges({
        table_name: 'newcomers',
        action: 'INSERT',
        changes: { phone: null, status: 'new' },
      })
    ).toEqual([
      { field: '연락처', before: '', after: '(값 숨김)' },
      { field: '상태', before: '', after: 'new' },
    ]);
  });

  it('개인정보 칸이 아닌데 비어 있으면 «(없음)», 부서 범위가 비어 있으면 «모든 부서»', () => {
    expect(
      formatChanges({ table_name: 'groups', action: 'INSERT', changes: { description: null } })
    ).toEqual([{ field: '설명', before: '', after: '(없음)' }]);
    expect(
      formatChanges({ table_name: 'profiles', action: 'INSERT', changes: { department: null } })
    ).toEqual([{ field: '담당 부서', before: '', after: '모든 부서' }]);
  });

  it('콘텐츠 상태는 한글로, 등록 때 늘 빈 휴지통 칸은 보이지 않는다', () => {
    expect(
      formatChanges({
        table_name: 'bulletins',
        action: 'INSERT',
        changes: { status: 'PUBLISHED', deleted_at: null, deleted_by: null },
      })
    ).toEqual([{ field: '상태', before: '', after: '공개' }]);
    expect(
      formatChanges({
        table_name: 'bulletins',
        action: 'UPDATE',
        changes: { status: ['PUBLISHED', 'DRAFT'], deleted_at: [null, '2026-11-24T00:00:00Z'] },
      })
    ).toEqual([
      { field: '상태', before: '공개', after: '임시저장' },
      // 시각 칸은 서울 시각으로
      { field: '휴지통', before: '(없음)', after: '2026-11-24 09:00' },
    ]);
  });

  it('주일광고 · 성복의 뜰 — 메뉴(feed) · 날짜 출처는 한글로', () => {
    expect(
      formatChanges({
        table_name: 'news_videos',
        action: 'INSERT',
        changes: { feed: 'GARDEN', date_from: 'UPLOAD', thumbnail: 'https://i.ytimg.com/x' },
      })
    ).toEqual([
      { field: '메뉴', before: '', after: '성복의 뜰' },
      { field: '날짜 출처', before: '', after: '유튜브 업로드' },
      { field: '썸네일', before: '', after: 'https://i.ytimg.com/x' },
    ]);
  });

  it('id 칸은 이름표가 있으면 이름으로, 기능 · 부서는 한글로', () => {
    const names = { 'menu-1': '주보', 'group-1': '콘텐츠 담당' };
    expect(
      formatChanges(
        {
          table_name: 'group_permissions',
          action: 'INSERT',
          changes: { menu_id: 'menu-1', group_id: 'group-1', action: 'PURGE' },
        },
        names
      )
    ).toEqual([
      { field: '메뉴', before: '', after: '주보' },
      { field: '그룹', before: '', after: '콘텐츠 담당' },
      { field: '기능', before: '', after: '영구 삭제' },
    ]);
    expect(
      formatChanges({
        table_name: 'profiles',
        action: 'UPDATE',
        changes: { department: [null, 'INFANT'] },
      })
    ).toEqual([{ field: '담당 부서', before: '모든 부서', after: '영아부' }]);
  });

  it('알림 메일 — 종류는 이름으로, 끈 것은 «받지 않음», 받을 주소가 비면 «로그인 이메일»', () => {
    expect(
      formatChanges({
        table_name: 'profiles',
        action: 'UPDATE',
        changes: { notify_kinds: [[], ['NEWCOMER']], notify_email: [null, 'me@naver.com'] },
      })
    ).toEqual([
      { field: '알림 메일', before: '받지 않음', after: '새가족 접수' },
      { field: '알림 받을 이메일', before: '(로그인 이메일)', after: 'me@naver.com' },
    ]);
  });

  it('부서 담당자의 직분(role_id)도 이름표가 있으면 직분 이름으로', () => {
    const P = '0190a0b0-0000-7000-8000-0000000000c1';
    const E = '0190a0b0-0000-7000-8000-0000000000c2';
    expect(
      formatChanges(
        { table_name: 'department_staff', action: 'UPDATE', changes: { role_id: [P, E] } },
        { [P]: '목사', [E]: '전도사' }
      )
    ).toEqual([{ field: '직분', before: '목사', after: '전도사' }]);
  });

  it('등록은 «→ 값», 삭제는 «값 →», id 칸은 뺀다', () => {
    expect(
      formatChanges({
        table_name: 'codes',
        action: 'INSERT',
        changes: { id: 'x', label: '교회행사', sort: 10 },
      })
    ).toEqual([
      { field: '이름', before: '', after: '교회행사' },
      { field: '순서', before: '', after: '10' },
    ]);
    expect(
      formatChanges({
        table_name: 'codes',
        action: 'DELETE',
        changes: { id: 'x', label: '교회행사' },
      })
    ).toEqual([{ field: '이름', before: '교회행사', after: '' }]);
  });

  it('값 모양 — 없음 · 목록', () => {
    expect(
      formatChanges({
        table_name: 'menus',
        action: 'UPDATE',
        changes: {
          label: ['분류 관리', null],
          path: ['/admin/x', null],
          actions: [['READ'], ['READ', 'UPDATE']],
        },
      })
    ).toEqual([
      // 메뉴 이름을 비우면 기본 이름을 쓴다(2026-12-07)
      { field: '이름', before: '분류 관리', after: '(기본 이름)' },
      { field: '주소', before: '/admin/x', after: '(없음)' },
      { field: '기능 목록', before: '조회', after: '조회, 수정' },
    ]);
  });

  it('새가족 안내의 절차 · 과정(줄 목록)은 JSON 이 아니라 «제목 — 설명» 으로, 칸 이름은 그 표의 이름', () => {
    expect(
      formatChanges({
        table_name: 'newcomer_guide',
        action: 'UPDATE',
        changes: {
          steps: [
            [{ title: '등록카드', desc: '' }],
            [
              { title: '등록카드', desc: '' },
              { title: '심방', desc: '가정을 찾습니다.' },
            ],
          ],
          weeks: [[{ title: '교회 소개', desc: '' }], [{ title: '소개', desc: '' }]],
          heading: ['처음 오신 분께', '어서 오세요'],
        },
      })
    ).toEqual([
      { field: '등록 절차', before: '등록카드', after: '등록카드, 심방 — 가정을 찾습니다.' },
      { field: '새가족 과정', before: '교회 소개', after: '소개' },
      { field: '제목', before: '처음 오신 분께', after: '어서 오세요' },
    ]);
  });

  it('섬기는 이들 명단 · 양육·훈련 코스는 이름(담당) · 제목(과정 · 주)으로 — 담당 · 주만 바꿔도 앞뒤가 다르게', () => {
    expect(
      formatChanges({
        table_name: 'staff_page',
        action: 'UPDATE',
        changes: {
          members: [
            [{ name: '이원효', duties: ['4교구'] }],
            [
              { name: '이원효', duties: ['5교구'] },
              { name: '최미정', duties: [] },
            ],
          ],
        },
      })
    ).toEqual([{ field: '명단', before: '이원효(4교구)', after: '이원효(5교구), 최미정' }]);
    // 직분은 공통코드 id(role_id) — 이름표(names)로 «이름 직분», 옛 기록(role — 코드 값)은 그때의 이름으로
    const P = '0190a0b0-0000-7000-8000-0000000000c1';
    const E = '0190a0b0-0000-7000-8000-0000000000c2';
    expect(
      formatChanges(
        {
          table_name: 'staff_page',
          action: 'UPDATE',
          changes: {
            members: [
              [{ role: 'PASTOR', name: '이원효', duties: ['4교구'] }],
              [
                { role_id: P, name: '이원효', duties: ['4교구'] },
                { role_id: E, name: '최미정', duties: [] },
              ],
            ],
          },
        },
        { [P]: '목사', [E]: '전도사' }
      )
    ).toEqual([
      { field: '명단', before: '이원효 목사(4교구)', after: '이원효 목사(4교구), 최미정 전도사' },
    ]);
    // 직분만 바꿔도 앞뒤가 다르게 — 이름표에 없는 직분은 id 그대로(다른 참조 칸과 같게)
    expect(
      formatChanges({
        table_name: 'staff_page',
        action: 'UPDATE',
        changes: {
          members: [
            [{ role_id: P, name: '김', duties: [] }],
            [{ role_id: E, name: '김', duties: [] }],
          ],
        },
      })
    ).toEqual([{ field: '명단', before: `김 ${P}`, after: `김 ${E}` }]);
    expect(
      formatChanges({
        table_name: 'training_page',
        action: 'UPDATE',
        changes: {
          stages: [
            [{ title: '기초코스', courses: [{ name: '새가족 훈련', weeks: 5 }] }],
            [{ title: '기초코스', courses: [{ name: '새가족 훈련', weeks: 6 }] }],
          ],
        },
      })
    ).toEqual([
      { field: '코스', before: '기초코스(새가족 훈련 5주)', after: '기초코스(새가족 훈련 6주)' },
    ]);
  });

  it('양육·훈련 — 과정 설명만 바꿔도 앞뒤가 다르게(설명은 앞 20자)', () => {
    const [line] = formatChanges({
      table_name: 'training_page',
      action: 'UPDATE',
      changes: {
        stages: [
          [
            {
              title: '성장코스',
              courses: [
                {
                  name: '일대일 양육',
                  weeks: 16,
                  description: '일대일 리더와 함께하는 훈련과정입니다.',
                },
              ],
            },
          ],
          [
            {
              title: '성장코스',
              courses: [
                { name: '일대일 양육', weeks: 16, description: '리더와 함께하는 16주 과정입니다.' },
              ],
            },
          ],
        ],
      },
    });
    expect(line.before).not.toBe(line.after);
    expect(line.before).toBe('성장코스(일대일 양육 16주 — 일대일 리더와 함께하는 훈련과정입니다…)');
  });

  it('찾아오시는 길 — 전화 칸 이름은 «전화»(새가족의 «연락처» 와 다르다)', () => {
    expect(
      formatChanges({
        table_name: 'church_location',
        action: 'UPDATE',
        changes: { phone: ['02-1', '02-2'], parking: [null, '교회 주차장'] },
      })
    ).toEqual([
      { field: '전화', before: '02-1', after: '02-2' },
      { field: '주차', before: '(없음)', after: '교회 주차장' },
    ]);
  });

  it('엑셀로 받기는 건수', () => {
    expect(
      formatChanges({ table_name: 'newcomers', action: 'EXPORT', changes: { count: 12 } })
    ).toEqual([{ field: '엑셀로 받기', before: '', after: '12건' }]);
  });

  it('모르는 칸은 원래 이름 그대로', () => {
    expect(
      formatChanges({ table_name: 'groups', action: 'UPDATE', changes: { weird: [1, 2] } })[0].field
    ).toBe('weird');
  });
});

describe('labels', () => {
  it('표 · 동작 이름', () => {
    expect(tableLabel('group_permissions')).toBe('그룹 권한');
    expect(tableLabel('unknown_table')).toBe('unknown_table');
    expect(actionLabel('INSERT')).toBe('등록');
    expect(actionLabel('EXPORT')).toBe('엑셀로 받기');
  });
});

describe('subjectOf', () => {
  it('바뀐 값에 이름(name · label · title)이 있으면 그것을 대상 이름으로', () => {
    expect(
      subjectOf({ table_name: 'groups', action: 'INSERT', changes: { name: '주보 담당' } })
    ).toBe('주보 담당');
    expect(
      subjectOf({ table_name: 'codes', action: 'UPDATE', changes: { label: ['행사', '교회행사'] } })
    ).toBe('교회행사');
    expect(
      subjectOf({ table_name: 'groups', action: 'UPDATE', changes: { is_active: [true, false] } })
    ).toBeNull();
  });

  it('새가족 이름은 값이 없으므로(값 숨김) 대상 이름도 없다', () => {
    expect(
      subjectOf({ table_name: 'newcomers', action: 'INSERT', changes: { name: null } })
    ).toBeNull();
  });

  it('표마다 다른 칸 이름(분류의 slug = 영문 이름, 앨범의 slug = 주소 번호)', () => {
    expect(
      formatChanges({
        table_name: 'categories',
        action: 'INSERT',
        changes: { slug: 'church-event' },
      })
    ).toEqual([{ field: '영문 이름', before: '', after: 'church-event' }]);
    expect(
      formatChanges({ table_name: 'albums', action: 'INSERT', changes: { slug: '1000' } })[0].field
    ).toBe('주소 번호');
  });
});

describe('worshipRowLabel', () => {
  it('부서가 비면 «장년», 있으면 부서 이름 + 예배 이름', () => {
    expect(worshipRowLabel({ department: null, name: '수요예배' })).toBe('장년 수요예배');
    expect(worshipRowLabel({ department: 'YOUNG_ADULT', name: '청년예배' })).toMatch(
      /^청년.* 청년예배$/
    );
  });
});

describe('formatChanges — 연혁(history_page)', () => {
  const page = (years: unknown[], over = {}) => ({
    photo: null,
    legacy: 'wall-1',
    alt: '사진',
    years,
    ...over,
  });
  const yr = (year: number, entries: unknown[], joined = false) => ({ year, joined, entries });
  const e = (date: string, text: string, note = '') => ({ date, text, note });

  it('쪽 목록은 통째가 아니라 바뀐 해만 «N년: 앞 → 뒤» 로(날짜 내용 · 둘째 줄은 괄호)', () => {
    const before = [
      page([yr(1979, [e('4.8', '창립', '창립자')]), yr(1980, [e('4.12', '1주년')], true)]),
    ];
    const after = [
      page([
        yr(1979, [e('4.8', '창립', '창립자')]),
        yr(1980, [e('4.12', '1주년'), e('9.9', '안수')], true),
      ]),
    ];
    expect(
      formatChanges({
        table_name: 'history_page',
        action: 'UPDATE',
        changes: { pages: [before, after] },
      })
    ).toEqual([{ field: '1980년', before: '4.12 1주년', after: '4.12 1주년 · 9.9 안수' }]);
  });

  it('해를 더하거나 빼면 «(없음)», 쪽 나눔 · 사진 설명 · 사진이 바뀌면 그 줄도', () => {
    const before = [page([yr(1979, [e('4.8', '창립', '창립자')])])];
    const after = [
      page([yr(1979, [e('4.8', '창립', '창립자')])], {
        alt: '새 설명',
        legacy: null,
        photo: 'history/L/a.webp',
      }),
      page([yr(2024, [e('1.1', '새해')])]),
    ];
    expect(
      formatChanges({
        table_name: 'history_page',
        action: 'UPDATE',
        changes: { pages: [before, after] },
      })
    ).toEqual([
      { field: '쪽 나눔', before: '1979', after: '1979 | 2024' },
      { field: '1번째 쪽 사진', before: '벽 사진', after: '올린 사진' },
      { field: '1번째 쪽 사진 설명', before: '사진', after: '새 설명' },
      { field: '2번째 쪽 사진', before: '(없음)', after: '벽 사진' },
      { field: '2024년', before: '(없음)', after: '1.1 새해' },
    ]);
  });

  it('«앞 해와 한 단» 만 바꿔도 쪽 나눔 줄이 나온다(한 단은 «+» 로)', () => {
    const one = (joined: boolean) => [
      page([yr(1979, [e('4.8', '창립')]), yr(1980, [e('4.12', '1주년')], joined)]),
    ];
    expect(
      formatChanges({
        table_name: 'history_page',
        action: 'UPDATE',
        changes: { pages: [one(true), one(false)] },
      })
    ).toEqual([{ field: '쪽 나눔', before: '1979+1980', after: '1979 1980' }]);
  });

  it('같은 해가 두 번 있어도 그 해의 줄을 모두 이어 비교한다(뒤의 것이 앞의 것을 덮지 않게)', () => {
    const two = (text: string) => [page([yr(1990, [e('1.1', '가')]), yr(1990, [e('2.2', text)])])];
    expect(
      formatChanges({
        table_name: 'history_page',
        action: 'UPDATE',
        changes: { pages: [two('나'), two('다')] },
      })
    ).toEqual([{ field: '1990년', before: '1.1 가 · 2.2 나', after: '1.1 가 · 2.2 다' }]);
  });

  it('사진 없는 쪽을 더해도 «(없음) → (없음)» 줄은 없다', () => {
    const before = [page([yr(1979, [e('4.8', '창립')])], { legacy: null })];
    const after = [...before, page([yr(2024, [e('1.1', '새해')])], { legacy: null })];
    expect(
      formatChanges({
        table_name: 'history_page',
        action: 'UPDATE',
        changes: { pages: [before, after] },
      }).map(l => l.field)
    ).toEqual(['쪽 나눔', '2024년']);
  });

  it('쪽의 시대가 바뀌면 그 줄도', () => {
    const one = (era: string) => [page([yr(1979, [e('4.8', '창립')])], { era })];
    expect(
      formatChanges({
        table_name: 'history_page',
        action: 'UPDATE',
        changes: { pages: [one('1979 — 2000'), one('1979 — 1999')] },
      })
    ).toEqual([{ field: '1번째 쪽 시대', before: '1979 — 2000', after: '1979 — 1999' }]);
  });

  it('처음 만들 때는 쪽 · 해 수만', () => {
    expect(
      formatChanges({
        table_name: 'history_page',
        action: 'INSERT',
        changes: { pages: [page([yr(1979, [e('4.8', '창립')]), yr(1980, [e('1.1', 'x')], true)])] },
      })
    ).toEqual([{ field: '쪽', before: '', after: '1쪽 · 2개 해' }]);
  });
});
