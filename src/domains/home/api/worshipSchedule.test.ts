import { describe, expect, it } from 'vitest';

import {
  departmentWorship,
  formatKoTime,
  rowsToWorshipServices,
  type WorshipRow,
} from './worshipSchedule';

const row = (over: Partial<WorshipRow>): WorshipRow => ({
  id: 'x',
  department: null,
  sort: 1,
  day: 'SUNDAY',
  name: '주일 1부',
  starts_at: '07:00:00',
  place: '예루살렘성전 3F',
  note: null,
  ...over,
});

describe('formatKoTime — DB 시각(24시) → 화면 표기(오전 · 오후 12시)', () => {
  it('오전은 앞의 0 을 뺀다', () => {
    expect(formatKoTime('07:00:00')).toBe('오전 7:00');
    expect(formatKoTime('05:30')).toBe('오전 5:30');
  });
  it('오후는 12를 뺀다', () => {
    expect(formatKoTime('13:30:00')).toBe('오후 1:30');
    expect(formatKoTime('20:05:00')).toBe('오후 8:05');
  });
  it('정오는 오후 12시, 자정은 오전 12시', () => {
    expect(formatKoTime('12:00:00')).toBe('오후 12:00');
    expect(formatKoTime('00:30:00')).toBe('오전 12:30');
  });
});

describe('rowsToWorshipServices — DB 줄 → 시간표 예배', () => {
  it('장년(부서 없음)을 먼저 순서대로, 다음세대는 부서 나이 순 → 부서 안 순서', () => {
    const out = rowsToWorshipServices([
      row({
        id: 'y2',
        department: 'YOUNG_ADULT',
        sort: 2,
        name: '수요 청년예배',
        day: 'WEDNESDAY',
      }),
      row({ id: 'a2', sort: 2, name: '주일 2부' }),
      row({ id: 'i1', department: 'INFANT', name: '영아부' }),
      row({ id: 'y1', department: 'YOUNG_ADULT', name: '청년부' }),
      row({ id: 'a1', name: '주일 1부' }),
    ]);
    expect(out.map(s => s.id)).toEqual(['a1', 'a2', 'i1', 'y1', 'y2']);
  });

  it('요일 · 시각을 화면 말로, 부서 줄은 다음세대 · 공개 주소의 부서 이름', () => {
    const [adult, gen] = rowsToWorshipServices([
      row({ id: 'a', day: 'DAWN', starts_at: '05:30:00', note: '월~금' }),
      row({ id: 'g', department: 'LOWER_ELEMENTARY', day: 'WEDNESDAY', starts_at: '20:30:00' }),
    ]);
    expect(adult).toMatchObject({
      day: '새벽',
      time: '오전 5:30',
      note: '월~금',
      gen: false,
      department: null,
    });
    expect(gen).toMatchObject({
      day: '수요일',
      time: '오후 8:30',
      gen: true,
      department: 'lower-elementary',
    });
  });

  it('안내가 없으면 note 를 두지 않는다', () => {
    expect(rowsToWorshipServices([row({})])[0]).not.toHaveProperty('note');
  });

  it('모르는 부서 값의 줄은 뺀다', () => {
    expect(
      rowsToWorshipServices([row({ department: 'NOPE' as WorshipRow['department'] })])
    ).toEqual([]);
  });
});

describe('departmentWorship — 부서 페이지의 예배 안내', () => {
  it('그 부서의 줄만 순서대로(요일 · 시각 · 장소)', () => {
    const services = rowsToWorshipServices([
      row({ id: 'a', name: '주일 1부' }),
      row({
        id: 'y2',
        department: 'YOUNG_ADULT',
        sort: 2,
        day: 'WEDNESDAY',
        starts_at: '20:30:00',
        place: '벧엘성전 4F',
      }),
      row({ id: 'y1', department: 'YOUNG_ADULT', starts_at: '13:30:00' }),
    ]);
    expect(departmentWorship(services, 'young-adult')).toEqual([
      { day: '주일', time: '오후 1:30', place: '예루살렘성전 3F' },
      { day: '수요일', time: '오후 8:30', place: '벧엘성전 4F' },
    ]);
    expect(departmentWorship(services, 'infant')).toEqual([]);
  });
});
