import { describe, expect, it } from 'vitest';

import { churchLocationSaveSchema } from './churchLocationInput';

const valid = {
  address: ' 서울특별시 동대문구 장안벚꽃로 139 ',
  addressDetail: '성복교회 예루살렘성전',
  phone: '02-2245-5840',
  phoneHours: '평일 09:00 – 18:00\n주일 종일 응대',
  fax: '02-2246-7780',
  email: 'sungbok1979@naver.com',
  parking: '교회 주차장',
  transit: '',
  updatedAt: 't1',
};

describe('churchLocationSaveSchema', () => {
  it('앞뒤 빈칸을 지우고, 비운 칸은 null', () => {
    expect(churchLocationSaveSchema.parse({ ...valid, email: ' ', fax: ' ' })).toMatchObject({
      address: '서울특별시 동대문구 장안벚꽃로 139',
      transit: null,
      email: null,
      fax: null,
    });
  });

  it('주소 · 전화는 꼭', () => {
    const r = churchLocationSaveSchema.safeParse({ ...valid, address: '', phone: '' });
    expect(r.error?.issues.map(i => [i.path.join('.'), i.message])).toEqual([
      ['address', '주소를 넣어 주세요.'],
      ['phone', '전화번호를 넣어 주세요.'],
    ]);
  });

  it('전화 · 팩스는 숫자 · - 로, 이메일은 이메일 모양으로(DB 와 같다)', () => {
    const r = churchLocationSaveSchema.safeParse({
      ...valid,
      phone: '교회 전화',
      fax: '팩스',
      email: 'mail',
    });
    expect(r.error?.issues.map(i => [i.path.join('.'), i.message])).toEqual([
      ['phone', '전화번호는 숫자와 - 로 적어 주세요.'],
      ['fax', '팩스 번호는 숫자와 - 로 적어 주세요.'],
      ['email', '이메일 주소를 확인해 주세요.'],
    ]);
  });

  it('글자 수 한도(DB 와 같다)', () => {
    expect(
      churchLocationSaveSchema.safeParse({ ...valid, parking: '가'.repeat(201) }).success
    ).toBe(false);
  });
});
