import { describe, expect, it } from 'vitest';

import { STAFF_DEFAULTS, STAFF_LEGACY_PHOTOS, staffMembers } from './staff';

const BASE = 'https://x.supabase.co';
const file = (path: string) => ({
  path,
  kind: 'IMAGE',
  width: 800,
  height: 1000,
  sort: 1,
  variants: null,
});

describe('staffMembers', () => {
  it('직함 순서(목사 → 전도사 → 간사)로, 같은 직함 안에서는 적은 순서 그대로', () => {
    const got = staffMembers(
      [
        { role: 'COORDINATOR', name: '간사1', duties: ['1교구'], photo: null, legacy: null },
        { role: 'PASTOR', name: '목사1', duties: [], photo: null, legacy: null },
        { role: 'PASTOR', name: '목사2', duties: ['청년부'], photo: null, legacy: null },
      ],
      [],
      BASE
    );
    expect(got.map(m => [m.name, m.roleLabel])).toEqual([
      ['목사1', '목사'],
      ['목사2', '목사'],
      ['간사1', '간사'],
    ]);
  });

  it('사진 — 묶음 안의 그 경로, 없으면 레포 사진(legacy), 그것도 없으면 null', () => {
    const got = staffMembers(
      [
        { role: 'PASTOR', name: 'a', duties: [], photo: 'staff/L/a.webp', legacy: 'lee-wonhyo' },
        { role: 'PASTOR', name: 'b', duties: [], photo: null, legacy: 'lee-wonhyo' },
        { role: 'PASTOR', name: 'c', duties: [], photo: 'staff/L/없음.webp', legacy: null },
      ],
      [file('staff/L/a.webp')],
      BASE
    );
    expect(got[0].photo).toMatchObject({
      src: `${BASE}/storage/v1/object/public/media/staff/L/a.webp`,
    });
    expect(got[1].photo).toBe(STAFF_LEGACY_PHOTOS['lee-wonhyo']);
    expect(got[2].photo).toBeNull();
  });

  it('모양이 틀린 줄(이름 없음 · 모르는 직함)은 빼고, 담당은 글자만', () => {
    expect(
      staffMembers(
        [
          { role: 'BISHOP', name: 'x' },
          { role: 'PASTOR' },
          { role: 'PASTOR', name: 'ok', duties: ['a', 3, ''] },
          'x',
        ],
        [],
        BASE
      ).map(m => [m.name, m.duties])
    ).toEqual([['ok', ['a']]]);
    expect(staffMembers({}, [], BASE)).toEqual([]);
  });

  it('레포 사진 이름은 그 목록에 있는 것만(«constructor» 같은 이름이 들어와도 사진으로 쓰지 않는다)', () => {
    expect(
      staffMembers(
        [{ role: 'PASTOR', name: 'x', duties: [], photo: null, legacy: 'constructor' }],
        [],
        BASE
      )[0].photo
    ).toBeNull();
  });

  it('기본값 — 코드에 있던 17명, 모두 레포 사진', () => {
    expect(STAFF_DEFAULTS).toHaveLength(17);
    expect(STAFF_DEFAULTS.every(m => m.photo)).toBe(true);
    expect(STAFF_DEFAULTS[0]).toMatchObject({ name: '이원효', duties: ['수석목사', '4교구'] });
  });
});
