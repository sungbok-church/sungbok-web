import { describe, expect, it } from 'vitest';

import { filterHistoryRows, historyOptions, toHistoryRows } from './historyRows';

const item = (
  id: number,
  at: string,
  actorName: string,
  table_name: string,
  action: string,
  changes: unknown
) => ({ id, at, actorName, table_name, action, changes });

describe('toHistoryRows — 이력 한 건을 고정 칸 표의 줄로(바뀐 칸마다 한 줄)', () => {
  it('수정은 바뀐 칸마다 한 줄 — 같은 건의 이어지는 줄은 first=false', () => {
    const rows = toHistoryRows(
      [
        item(2, '2026-12-01T05:20:00Z', '김재원', 'departments', 'UPDATE', {
          ages: ['5~7세', '6~7세'],
          tagline: ['함께 자라는', '말씀으로 자라는'],
        }),
      ],
      {},
      'departments'
    );
    expect(rows).toEqual([
      expect.objectContaining({
        entryId: 2,
        first: true,
        actor: '김재원',
        work: '수정',
        field: '대상 나이',
        before: '5~7세',
        after: '6~7세',
      }),
      expect.objectContaining({
        entryId: 2,
        first: false,
        field: '사진 위 한 줄',
        before: '함께 자라는',
        after: '말씀으로 자라는',
      }),
    ]);
  });

  it('보이는 값이 같은 줄(사진 묶음을 새로 만들어도 «파일 3개 → 파일 3개»)은 빼고, 다 같으면 그 건을 뺀다', () => {
    const rows = toHistoryRows(
      [
        item(3, '2026-12-01T05:20:00Z', '김재원', 'departments', 'UPDATE', {
          tagline: ['가', '나'],
          photos_list_id: ['a', 'b'],
        }),
        item(2, '2026-12-01T05:19:00Z', '김재원', 'department_staff', 'UPDATE', {
          photo_list_id: ['c', 'd'],
        }),
      ],
      { a: '파일 3개', b: '파일 3개', c: '파일 1개', d: '파일 1개' },
      'departments'
    );
    expect(rows.map(r => [r.entryId, r.field])).toEqual([[3, '사진 위 한 줄']]);
  });

  it('값을 남기지 않는 개인정보 칸은 «(값 숨김)» 이 같아도 남긴다(바뀐 것은 보인다)', () => {
    const rows = toHistoryRows(
      [item(5, '2026-12-01T05:20:00Z', '김재원', 'newcomers', 'UPDATE', { phone: null })],
      {},
      'newcomers'
    );
    expect(rows).toEqual([
      expect.objectContaining({ entryId: 5, before: '(값 숨김)', after: '(값 숨김)' }),
    ]);
  });

  it('그 글 자신의 등록 · 삭제는 한 줄(항목 · 값 없음)', () => {
    const rows = toHistoryRows(
      [
        item(1, '2026-11-20T00:00:00Z', '시스템', 'bulletins', 'INSERT', {
          date: '2026-11-22',
          status: 'DRAFT',
        }),
      ],
      {},
      'bulletins'
    );
    expect(rows).toEqual([
      expect.objectContaining({
        entryId: 1,
        first: true,
        work: '등록',
        field: null,
        before: '',
        after: '',
      }),
    ]);
  });

  it('딸린 표(부서 담당자 등)의 등록 · 삭제는 항목 = 그 표 이름, 값 = 그 줄의 이름', () => {
    const rows = toHistoryRows(
      [
        item(5, '2026-11-28T01:00:00Z', '김재원', 'department_staff', 'INSERT', { name: '이사랑' }),
        item(4, '2026-11-27T01:00:00Z', '김재원', 'department_staff', 'DELETE', { name: '최믿음' }),
      ],
      {},
      'departments'
    );
    expect(rows.map(r => [r.work, r.field, r.before, r.after])).toEqual([
      ['등록', '부서 담당자', '', '이사랑'],
      ['삭제', '부서 담당자', '최믿음', ''],
    ]);
  });

  it('이름 칸이 없는 딸린 줄(그룹 권한 · 소속 · 영상 연결)은 그 줄의 값을 이어 적는다', () => {
    const rows = toHistoryRows(
      [
        item(7, '2026-11-28T01:00:00Z', '김재원', 'group_permissions', 'INSERT', {
          menu_id: 'm1',
          action: 'UPDATE',
        }),
        item(6, '2026-11-27T01:00:00Z', '김재원', 'resource_videos', 'DELETE', {
          video_id: 'YYW0D6JNrGQ',
        }),
      ],
      { m1: '주보' },
      'groups'
    );
    expect(rows.map(r => [r.work, r.field, r.before, r.after])).toEqual([
      ['등록', '그룹 권한', '', '주보 · 수정'],
      ['삭제', '시트지 영상 연결', 'YYW0D6JNrGQ', ''],
    ]);
  });

  it('홈 히어로가 «기본» 이 될 때 앞 «기본» 에서 이어받은 LP 칸은 뺀다 — 사이트의 LP 는 그대로다(거짓 «LP 바뀜» 막기)', () => {
    const rows = toHistoryRows(
      [
        item(9, '2026-12-02T01:00:00Z', '김재원', 'home_hero', 'UPDATE', {
          is_default: [false, true],
          show_from: ['2026-12-20', null],
          youth_video_id: ['OLD', 'NEW'],
          youth_title: ['옛 제목', '새 제목'],
        }),
        // «기본» 이 되지 않는 수정의 LP 칸은 그대로 보인다
        item(8, '2026-12-01T01:00:00Z', '김재원', 'home_hero', 'UPDATE', {
          youth_title: ['가', '나'],
        }),
      ],
      {},
      'home_hero'
    );
    expect(rows.filter(r => r.entryId === 9).map(r => r.field)).toEqual(['기본', '보이기 시작일']);
    expect(rows.filter(r => r.entryId === 8).map(r => r.field)).toEqual(['LP 제목']);
  });

  it('표 전체의 이력에서 수정은 어느 줄인지 앞에 붙인다(rowNames — 예배 시간표 «장년 수요예배 · 시각»)', () => {
    const rows = toHistoryRows(
      [
        {
          ...item(5, '2026-12-02T01:00:00Z', '김재원', 'worship_services', 'UPDATE', {
            starts_at: ['19:30:00', '20:00:00'],
          }),
          rowId: 'w1',
        },
        // 이름을 모르는 줄은 그대로
        {
          ...item(4, '2026-12-02T00:00:00Z', '김재원', 'worship_services', 'UPDATE', {
            place: ['본당', '소예배실'],
          }),
          rowId: 'w2',
        },
      ],
      {},
      null,
      { w1: '장년 수요예배' }
    );
    expect(rows.map(r => r.field)).toEqual(['장년 수요예배 · 시각', '장소']);
  });

  it('표 전체의 이력(메뉴 · 분류)은 등록 · 삭제에도 그 줄의 이름을 적는다', () => {
    const rows = toHistoryRows(
      [item(9, '2026-11-28T01:00:00Z', '김재원', 'categories', 'INSERT', { label: '수련회' })],
      {},
      null
    );
    expect(rows[0]).toMatchObject({ field: '분류', after: '수련회' });
  });
});

describe('filterHistoryRows · historyOptions — 사용자 · 항목 · 기간(서울 날짜)', () => {
  const rows = toHistoryRows(
    [
      item(3, '2026-12-01T05:20:00Z', '김재원', 'departments', 'UPDATE', {
        ages: ['5~7세', '6~7세'],
      }),
      // 서울 11월 30일 08:30(UTC 전날 23:30)
      item(2, '2026-11-29T23:30:00Z', '박은혜', 'departments', 'UPDATE', { tagline: ['가', '나'] }),
      item(1, '2026-11-20T00:00:00Z', '시스템', 'departments', 'INSERT', { slug: 'kindergarten' }),
    ],
    {},
    'departments'
  );
  const none = { actor: null, field: null, from: '', to: '' };

  it('고를 거리 — 나온 사용자 · 항목만(항목 없는 줄은 빼고)', () => {
    expect(historyOptions(rows)).toEqual({
      actors: ['김재원', '박은혜', '시스템'],
      fields: ['대상 나이', '사진 위 한 줄'],
    });
  });

  it('사용자 · 항목으로 거른다 — 항목을 고르면 항목 없는 줄(등록)은 빠진다', () => {
    expect(filterHistoryRows(rows, { ...none, actor: '박은혜' }).map(r => r.entryId)).toEqual([2]);
    expect(filterHistoryRows(rows, { ...none, field: '대상 나이' }).map(r => r.entryId)).toEqual([
      3,
    ]);
  });

  it('기간은 서울 날짜로 — 끝일도 그날 끝까지', () => {
    expect(
      filterHistoryRows(rows, { ...none, from: '2026-11-30', to: '2026-11-30' }).map(r => r.entryId)
    ).toEqual([2]);
    expect(filterHistoryRows(rows, { ...none, to: '2026-11-29' }).map(r => r.entryId)).toEqual([1]);
  });
});
