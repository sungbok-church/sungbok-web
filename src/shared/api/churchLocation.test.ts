import { describe, expect, it } from 'vitest';

import {
  CHURCH_LOCATION_DEFAULTS,
  lines,
  rowToChurchLocation,
  toChurchLocation,
} from './churchLocation';

const ROW = {
  address: '서울특별시 동대문구 장안벚꽃로 139',
  address_detail: '성복교회 예루살렘성전',
  phone: '02-2245-5840',
  phone_hours: '평일 09:00 – 18:00\n주일 종일 응대',
  fax: ' 02-2246-7780 ',
  email: 'sungbok1979@naver.com',
  parking: '교회 주차장\n\n예배 시간 무료 이용 ',
  transit: null,
};

describe('rowToChurchLocation', () => {
  it('칸을 화면 값으로 — 여러 줄 칸은 줄 목록(빈 줄 · 앞뒤 빈칸 없이), 빈 칸은 빈 목록 · null', () => {
    const loc = rowToChurchLocation(ROW);
    expect(loc).toMatchObject({
      address: '서울특별시 동대문구 장안벚꽃로 139',
      addressDetail: '성복교회 예루살렘성전',
      phone: '02-2245-5840',
      phoneHours: ['평일 09:00 – 18:00', '주일 종일 응대'],
      fax: '02-2246-7780',
      email: 'sungbok1979@naver.com',
      parking: ['교회 주차장', '예배 시간 무료 이용'],
      transit: [],
    });
  });

  it('전화 링크 · 지도 검색어는 값에서 만든다(지도는 «성복교회 + 주소»)', () => {
    const loc = rowToChurchLocation({ ...ROW, phone: '02 2245-5840' });
    expect(loc.phoneHref).toBe('tel:0222455840');
    expect(decodeURIComponent(loc.mapQuery)).toBe('성복교회 서울특별시 동대문구 장안벚꽃로 139');
    expect(loc.naverMap).toBe(`https://map.naver.com/p/search/${loc.mapQuery}`);
    expect(loc.kakaoMap).toBe(`https://map.kakao.com/?q=${loc.mapQuery}`);
  });

  it('이메일 · 팩스가 없으면 null', () => {
    expect(rowToChurchLocation({ ...ROW, email: null }).email).toBeNull();
    expect(rowToChurchLocation({ ...ROW, fax: null }).fax).toBeNull();
  });

  it('기본값 — DB 를 읽지 못했을 때(코드에 있던 값과 같다)', () => {
    expect(CHURCH_LOCATION_DEFAULTS.phone).toBe('02-2245-5840');
    // 팩스는 예전 홈페이지 «찾아오시는 길» 의 값(2026-12-10)
    expect(CHURCH_LOCATION_DEFAULTS.fax).toBe('02-2246-7780');
    expect(CHURCH_LOCATION_DEFAULTS.transit).toEqual([
      '지하철 5호선 장한평역 도보 7분',
      '버스 장안초교 정류장 하차',
    ]);
  });
});

describe('toChurchLocation · lines', () => {
  it('관리자 폼의 글자 그대로도 같은 화면 값으로(미리보기)', () => {
    expect(
      toChurchLocation({
        address: '주소',
        addressDetail: '',
        phone: '010',
        phoneHours: '',
        fax: ' ',
        email: '',
        parking: '가\n나',
        transit: '',
      })
    ).toMatchObject({
      addressDetail: null,
      email: null,
      fax: null,
      parking: ['가', '나'],
      phoneHours: [],
    });
  });

  it('lines — null 이면 빈 목록', () => {
    expect(lines(null)).toEqual([]);
    expect(lines(' 가 \n\n 나')).toEqual(['가', '나']);
  });
});
