import { describe, expect, it } from 'vitest';

import {
  entriesToText,
  historyTextPreview,
  MAX_HISTORY_ENTRIES,
  parseHistoryText,
} from './historyText';

describe('parseHistoryText', () => {
  it('한 줄에 «날짜 내용», «-» 로 시작하는 줄은 위 줄의 둘째 줄(비고)', () => {
    expect(
      parseHistoryText(
        '4.8 서울시 동대문구 답십리동에 성복교회 창립\n- 창립자 : 이태희 목사\n\n  9.9   권병근 전도사 목사안수  '
      )
    ).toEqual({
      ok: true,
      entries: [
        {
          date: '4.8',
          text: '서울시 동대문구 답십리동에 성복교회 창립',
          note: '창립자 : 이태희 목사',
        },
        { date: '9.9', text: '권병근 전도사 목사안수', note: '' },
      ],
    });
  });

  it('날짜는 «월.일», 기간은 «~» 로(같은 달이면 끝 날만)', () => {
    const r = parseHistoryText(
      '4.23~25 사모영성훈련\n2.8~3.21 성지순례\n11.28~12.3 취임\n1.1~1.13 대성회'
    );
    expect(r.ok && r.entries.map(e => e.date)).toEqual([
      '4.23~25',
      '2.8~3.21',
      '11.28~12.3',
      '1.1~1.13',
    ]);
  });

  it('내용 없는 «-» 줄은 건너뛴다(빈 줄이 공개 화면에 하나 더 보이지 않게)', () => {
    const r = parseHistoryText('4.23 임직식\n- 장로 : 가\n-\n- 권사 : 나');
    expect(r.ok && r.entries[0].note).toBe('장로 : 가\n권사 : 나');
  });

  it('비고가 여러 줄이면 줄바꿈으로 잇는다', () => {
    const r = parseHistoryText('4.23 임직식\n- 장로 : 가 나\n-안수집사 : 다 라');
    expect(r.ok && r.entries[0].note).toBe('장로 : 가 나\n안수집사 : 다 라');
  });

  it('날짜로 시작하지 않는 줄 · 내용 없는 줄 · 맨 앞의 «-» 줄은 몇 번째 줄인지 알린다', () => {
    expect(parseHistoryText('4.8 창립\n창립 감사예배')).toEqual({
      ok: false,
      error: '2번째 줄은 날짜로 시작해 주세요(예: 4.8 창립 감사예배).',
    });
    expect(parseHistoryText('4.8')).toEqual({
      ok: false,
      error: '1번째 줄에 날짜 뒤 내용을 넣어 주세요.',
    });
    expect(parseHistoryText('- 창립자')).toEqual({
      ok: false,
      error: '1번째 줄: «-» 줄(둘째 줄)은 그 위에 내용 줄이 있어야 합니다.',
    });
    expect(parseHistoryText('13.1 x')).toEqual({
      ok: false,
      error: '1번째 줄은 날짜로 시작해 주세요(예: 4.8 창립 감사예배).',
    });
  });

  it('비었으면 · 줄이 너무 많거나 길면 막는다', () => {
    expect(parseHistoryText(' \n ')).toEqual({
      ok: false,
      error: '내용을 한 줄 이상 넣어 주세요.',
    });
    const many = Array.from({ length: MAX_HISTORY_ENTRIES + 1 }, () => '1.1 x').join('\n');
    expect(parseHistoryText(many)).toEqual({
      ok: false,
      error: `한 해의 내용은 ${MAX_HISTORY_ENTRIES}줄까지입니다.`,
    });
    expect(parseHistoryText(`1.1 ${'가'.repeat(201)}`)).toEqual({
      ok: false,
      error: '1번째 줄의 내용은 200자까지입니다.',
    });
    expect(parseHistoryText(`1.1 가\n- ${'가'.repeat(501)}`)).toEqual({
      ok: false,
      error: '2번째 줄(둘째 줄)은 500자까지입니다.',
    });
  });
});

describe('entriesToText', () => {
  it('저장된 줄 → 글(읽어 다시 나누면 같다)', () => {
    const entries = [
      { date: '4.8', text: '창립', note: '창립자 : 이태희 목사' },
      { date: '4.23', text: '임직식', note: '장로 : 가\n권사 : 나' },
      { date: '9.9', text: '안수', note: '' },
    ];
    const text = entriesToText(entries);
    expect(text).toBe(
      '4.8 창립\n- 창립자 : 이태희 목사\n4.23 임직식\n- 장로 : 가\n- 권사 : 나\n9.9 안수'
    );
    expect(parseHistoryText(text)).toEqual({ ok: true, entries });
  });
});

describe('historyTextPreview', () => {
  it('미리보기는 치는 중인 줄 때문에 그 해가 통째로 사라지지 않게 — 맞는 줄만 그린다', () => {
    expect(historyTextPreview('4.8 창립\n- 창립자\n4.\n- 떠도는 둘째 줄\n9.9 안수')).toEqual([
      { date: '4.8', text: '창립', note: '창립자' },
      { date: '9.9', text: '안수', note: '' },
    ]);
    expect(historyTextPreview('')).toEqual([]);
  });
});
