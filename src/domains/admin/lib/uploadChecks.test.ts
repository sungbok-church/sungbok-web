import { describe, expect, it } from 'vitest';

import { albumChecks, bulletinChecks, bulletinNeighbors, previousBulletin } from './uploadChecks';

const page = (w = 2000, h = 1414, name = 'p.webp') => ({ width: w, height: h, originalName: name });

describe('bulletinChecks — 주보 올리기 전 확인(매주 놓치기 쉬운 것)', () => {
  const base = {
    date: '2026-11-29',
    pages: [page(), page()],
    existingDates: ['2026-11-22'],
    last: { date: '2026-11-22', pages: 2 },
  };
  it('모두 맞으면 확인됨만', () => {
    expect(bulletinChecks(base)).toEqual([
      { level: 'ok', text: '11월 29일은 주일입니다.' },
      { level: 'ok', text: '같은 날 주보가 없습니다.' },
      { level: 'ok', text: '주보 파일 2장 — 지난주와 같습니다.' },
      { level: 'ok', text: '모두 펼친 두 면(가로) 그림입니다.' },
    ]);
  });
  it('주일이 아니면 · 장수가 다르면 · 세로 그림이면 알려만 준다', () => {
    const r = bulletinChecks({ ...base, date: '2026-11-28', pages: [page(), page(1000, 1414)] });
    expect(r[0]).toEqual({
      level: 'warn',
      text: '11월 28일은 토요일입니다. 주일 날짜가 맞는지 확인해 주세요.',
    });
    expect(bulletinChecks({ ...base, pages: [page(), page(), page()] })[2]).toEqual({
      level: 'warn',
      text: '주보 파일 3장 — 지난주(11월 22일)는 2장이었습니다.',
    });
    expect(r[3]).toEqual({
      level: 'warn',
      text: '2번째 장이 세로 그림입니다. 펼친 두 면을 한 장으로 올렸는지 확인해 주세요.',
    });
  });
  it('날짜 · 파일이 없거나 같은 날 주보가 있으면 저장할 수 없다', () => {
    expect(bulletinChecks({ ...base, date: '' })[0]).toEqual({
      level: 'error',
      text: '주일 날짜를 골라 주세요.',
    });
    expect(bulletinChecks({ ...base, date: '2026-11-22' })[1]).toEqual({
      level: 'error',
      text: '11월 22일 주보가 이미 있습니다. 그 주보를 고치거나 날짜를 바꿔 주세요.',
    });
    expect(bulletinChecks({ ...base, pages: [] })[2]).toEqual({
      level: 'error',
      text: '주보 파일을 올려 주세요.',
    });
    // 파일이 없으면 «펼친 두 면» 줄은 없다(볼 그림이 없다)
    expect(bulletinChecks({ ...base, pages: [] })).toHaveLength(3);
  });
  it('다른 주보를 읽지 못했으면(null) «같은 날 주보» 줄을 빼고 지난주 비교도 하지 않는다', () => {
    const r = bulletinChecks({ ...base, existingDates: null, last: null });
    expect(r.map(c => c.text)).not.toContain('같은 날 주보가 없습니다.');
    expect(r).toHaveLength(3);
  });
  it('지난주 주보가 없으면(첫 주보) 장수만', () => {
    expect(bulletinChecks({ ...base, last: null })[2]).toEqual({
      level: 'ok',
      text: '주보 파일 2장.',
    });
  });
});

describe('albumChecks — 앨범 올리기 전 확인', () => {
  const base = {
    title: '추수감사 예배',
    images: [page(1600, 1067, 'a.jpg')],
    existingTitles: [],
    max: 30,
  };
  it('모두 맞으면 확인됨만 — 첫 장이 목록 썸네일', () => {
    expect(albumChecks(base)).toEqual([
      { level: 'ok', text: '제목이 있습니다.' },
      { level: 'ok', text: '사진 1장(30장까지).' },
      { level: 'ok', text: '1장(a.jpg)이 목록 썸네일이 됩니다.' },
    ]);
  });
  it('같은 제목 · 다 참은 알려만, 제목 · 사진이 없으면 저장할 수 없다', () => {
    expect(albumChecks({ ...base, existingTitles: [' 추수감사 예배'] })[0].level).toBe('warn');
    const full = albumChecks({ ...base, images: Array.from({ length: 30 }, () => page()) });
    expect(full).toContainEqual({
      level: 'warn',
      text: '30장이 다 찼습니다. 더 올리려면 앨범을 나눠 주세요.',
    });
    expect(albumChecks({ ...base, title: ' ' })[0]).toEqual({
      level: 'error',
      text: '제목을 적어 주세요.',
    });
    expect(albumChecks({ ...base, images: [] })).toEqual([
      { level: 'ok', text: '제목이 있습니다.' },
      { level: 'error', text: '사진을 올려 주세요.' },
    ]);
  });
});

describe('previousBulletin — 지난주(고른 날짜보다 앞선 가장 늦은) 주보', () => {
  const others = [
    { date: '2026-11-15', pages: 4 },
    { date: '2026-11-22', pages: 3 },
    { date: '2026-12-06', pages: 4 },
  ];
  it('앞선 것 중 가장 늦은 것, 없거나 날짜가 비면 null', () => {
    expect(previousBulletin(others, '2026-11-29')).toEqual({ date: '2026-11-22', pages: 3 });
    expect(previousBulletin(others, '2026-11-01')).toBeNull();
    expect(previousBulletin(others, '')).toBeNull();
  });
});

describe('bulletinNeighbors — 고른 날짜의 «같은 날 · 지난주» 재료(받은 다른 주보에서)', () => {
  const list = [
    { date: '2026-12-06', pages: 4 },
    { date: '2026-11-22', pages: 3 },
  ];
  it('다 받았으면(since 없음) 받은 날짜 모두 · 지난주', () => {
    expect(bulletinNeighbors({ list, since: null }, '2026-11-29')).toEqual({
      existingDates: ['2026-12-06', '2026-11-22'],
      last: { date: '2026-11-22', pages: 3 },
    });
  });
  it('받은 범위보다 이른 날이면 «같은 날» 을 판단하지 않는다(null) — 범위 밖에 있을 수 있다', () => {
    expect(bulletinNeighbors({ list, since: '2026-11-22' }, '2026-11-15')).toEqual({
      existingDates: null,
      last: null,
    });
    // 범위의 첫날부터는 판단한다
    expect(bulletinNeighbors({ list, since: '2026-11-22' }, '2026-11-22').existingDates).toEqual([
      '2026-12-06',
      '2026-11-22',
    ]);
  });
  it('읽지 못했으면(null) 둘 다 판단하지 않는다', () => {
    expect(bulletinNeighbors(null, '2026-11-29')).toEqual({ existingDates: null, last: null });
  });
});
