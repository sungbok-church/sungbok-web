import { describe, expect, it } from 'vitest';

import { STAFF_DEFAULT_ROLES, STAFF_DEFAULTS, STAFF_LEGACY_PHOTOS, staffMembers } from './staff';

const BASE = 'https://x.supabase.co';
const file = (path: string) => ({
  path,
  kind: 'IMAGE',
  width: 800,
  height: 1000,
  sort: 1,
  variants: null,
});
const P = '0190a0b0-0000-7000-8000-0000000000c1';
const E = '0190a0b0-0000-7000-8000-0000000000c2';
const C = '0190a0b0-0000-7000-8000-0000000000c3';
/** 공통코드 STAFF_ROLE — 코드 순서 그대로(간사를 맨 앞으로 옮긴 모양) */
const ROLES = [
  { id: C, code: 'COORDINATOR', label: '간사' },
  { id: P, code: 'PASTOR', label: '목사' },
  { id: E, code: 'EVANGELIST', label: '전도사' },
];

describe('staffMembers', () => {
  it('직분은 코드의 순서 · 이름으로, 같은 직분 안에서는 적은 순서 그대로', () => {
    const got = staffMembers(
      [
        { role_id: P, name: '목사1', duties: [], photo: null, legacy: null },
        { role_id: C, name: '간사1', duties: ['1교구'], photo: null, legacy: null },
        { role_id: P, name: '목사2', duties: ['청년부'], photo: null, legacy: null },
      ],
      ROLES,
      [],
      BASE
    );
    expect(got.map(m => [m.name, m.roleId, m.roleLabel])).toEqual([
      ['간사1', C, '간사'],
      ['목사1', P, '목사'],
      ['목사2', P, '목사'],
    ]);
  });

  it('사진 — 묶음 안의 그 경로, 없으면 레포 사진(legacy), 그것도 없으면 null', () => {
    const got = staffMembers(
      [
        { role_id: P, name: 'a', duties: [], photo: 'staff/L/a.webp', legacy: 'lee-wonhyo' },
        { role_id: P, name: 'b', duties: [], photo: null, legacy: 'lee-wonhyo' },
        { role_id: P, name: 'c', duties: [], photo: 'staff/L/없음.webp', legacy: null },
      ],
      ROLES,
      [file('staff/L/a.webp')],
      BASE
    );
    expect(got[0].photo).toMatchObject({
      src: `${BASE}/storage/v1/object/public/media/staff/L/a.webp`,
    });
    expect(got[1].photo).toBe(STAFF_LEGACY_PHOTOS['lee-wonhyo']);
    expect(got[2].photo).toBeNull();
  });

  it('옛 모양(role: 코드 값)만 있는 줄도 그 코드의 직분으로 — DB 를 먼저 옮긴 뒤 옛 코드가 저장한 줄(ADR 0037)', () => {
    expect(
      staffMembers(
        [
          { role: 'PASTOR', name: '옛 모양' },
          { role: 'PASTOR', role_id: E, name: '둘 다' },
        ],
        ROLES,
        [],
        BASE
      ).map(m => [m.name, m.roleId, m.roleLabel])
    ).toEqual([
      ['옛 모양', P, '목사'],
      ['둘 다', E, '전도사'],
    ]);
  });

  it('모양이 틀린 줄(이름 없음 · 직분 코드에 없는 직분 · 모르는 옛 직분)은 빼고, 담당은 글자만', () => {
    expect(
      staffMembers(
        [
          { role_id: '0190a0b0-0000-7000-8000-0000000000ff', name: 'x' },
          { role: 'ELDER', name: '모르는 옛 직분' },
          { role_id: P },
          { role_id: P, name: 'ok', duties: ['a', 3, ''] },
          'x',
        ],
        ROLES,
        [],
        BASE
      ).map(m => [m.name, m.duties])
    ).toEqual([['ok', ['a']]]);
    expect(staffMembers({}, ROLES, [], BASE)).toEqual([]);
  });

  it('레포 사진 이름은 그 목록에 있는 것만(«constructor» 같은 이름이 들어와도 사진으로 쓰지 않는다)', () => {
    expect(
      staffMembers(
        [{ role_id: P, name: 'x', duties: [], photo: null, legacy: 'constructor' }],
        ROLES,
        [],
        BASE
      )[0].photo
    ).toBeNull();
  });

  it('기본값 — 코드에 있던 17명, 모두 레포 사진, 기본 직분(목사 · 전도사 · 간사) 순서', () => {
    expect(STAFF_DEFAULT_ROLES.map(r => r.label)).toEqual(['목사', '전도사', '간사']);
    expect(STAFF_DEFAULTS).toHaveLength(17);
    expect(STAFF_DEFAULTS.every(m => m.photo)).toBe(true);
    expect(STAFF_DEFAULTS[0]).toMatchObject({
      name: '이원효',
      roleLabel: '목사',
      duties: ['수석목사', '4교구'],
    });
    expect(STAFF_DEFAULTS.at(-1)).toMatchObject({ name: '천지현', roleLabel: '간사' });
  });
});
