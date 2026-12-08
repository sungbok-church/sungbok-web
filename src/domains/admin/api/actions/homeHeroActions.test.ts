import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createHomeHero,
  deleteHomeHero,
  duplicateHomeHero,
  saveHomeHero,
  setHomeHeroDefault,
} from './homeHeroActions';

const LIST = '0190a0b0-0000-7000-8000-000000000001';
const HERO = '0190a0b0-0000-7000-8000-0000000000a1';

type Row = { id: string; name: string; is_default: boolean; photo_list_id: string } & Record<
  string,
  unknown
>;
const m = vi.hoisted(() => ({
  allowed: new Set(['CREATE', 'UPDATE', 'DELETE']),
  row: null as Row | null,
  keep: vi.fn(),
  write: vi.fn(),
  copy: vi.fn(),
  versioned: vi.fn(),
  insert: vi.fn(),
  del: vi.fn(),
  rpc: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock('next/cache', () => ({ updateTag: m.updateTag, revalidatePath: m.revalidatePath }));
vi.mock('../server/adminContext.server', () => ({
  actionPermission: vi.fn(async (menu: string, action: string) =>
    menu === 'home-hero' && m.allowed.has(action) ? { user: { id: 'u' } } : null
  ),
  NO_PERMISSION: { ok: false, error: { code: 'NO_PERMISSION', message: '권한이 없습니다.' } },
}));
vi.mock('../server/fileList.server', () => ({
  keepFileList: m.keep,
  writeFileList: m.write,
  copyFileList: m.copy,
}));
vi.mock('../server/versionedUpdate.server', () => ({ updateVersioned: m.versioned }));
vi.mock('@/shared/api/supabase/serverClient.server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: m.row, error: null }) }) }),
      insert: async (row: unknown) => m.insert(row),
      // .delete().eq('id').eq('updated_at').select() — 건 조건을 그대로 넘긴다
      delete: () => {
        const filters: Record<string, unknown> = {};
        const chain = {
          eq: (column: string, value: unknown) => ((filters[column] = value), chain),
          select: async () => m.del(filters),
        };
        return chain;
      },
    }),
    rpc: async (name: string, args: unknown) => m.rpc(name, args),
  })),
}));

const photo = {
  path: `home-hero/${LIST}/0190a0b0-0000-7000-8000-000000000002.webp`,
  kind: 'IMAGE',
  width: 2000,
  height: 1333,
  bytes: 1,
  originalName: 'a.webp',
  alt: '전경',
};
const input = {
  name: '성탄 2026',
  periodOn: true,
  showFrom: '2026-12-20',
  showUntil: '2026-12-26',
  kind: 'YOUTUBE',
  photo: [photo],
  video: 'https://youtu.be/K-_StsRioZE',
  updatedAt: 't1',
};
const columns = {
  name: '성탄 2026',
  show_from: '2026-12-20',
  show_until: '2026-12-26',
  kind: 'YOUTUBE',
  youtube_video_id: 'K-_StsRioZE',
};

beforeEach(() => {
  m.allowed = new Set(['CREATE', 'UPDATE', 'DELETE']);
  m.row = { id: HERO, is_default: false, photo_list_id: LIST, ...columns };
  m.keep.mockResolvedValue({ ok: true, data: { listId: 'L-keep' } });
  m.write.mockResolvedValue({ ok: true, data: { listId: 'L-new' } });
  m.copy.mockResolvedValue({ ok: true, data: { listId: 'L-copy' } });
  m.versioned.mockResolvedValue({ ok: true, data: { updatedAt: 't2' }, message: '저장했습니다.' });
  m.insert.mockResolvedValue({ error: null });
  m.del.mockResolvedValue({ data: [{ id: HERO }], error: null });
  m.rpc.mockResolvedValue({ data: true, error: null });
});
afterEach(() => vi.clearAllMocks());

describe('saveHomeHero — 한 모습 고치기', () => {
  it('사진이 그대로면 지금 묶음(keepFileList), 이름 · 기간 · 종류를 고치고 공개 홈 태그를 지운다', async () => {
    const res = await saveHomeHero(HERO, input);
    expect(m.keep).toHaveBeenCalledWith(
      expect.anything(),
      'home-hero',
      [expect.objectContaining({ path: photo.path })],
      LIST
    );
    expect(m.versioned).toHaveBeenCalledWith(expect.anything(), 'home_hero', HERO, 't1', {
      ...columns,
      photo_list_id: 'L-keep',
    });
    expect(res).toMatchObject({ ok: true });
    expect(m.updateTag).toHaveBeenCalledWith('home-hero');
    expect(m.revalidatePath).toHaveBeenCalledWith('/admin/home-hero', 'layout');
  });
  it('«기본» 에는 기간을 저장하지 않는다(늘 보이는 모습)', async () => {
    m.row = { ...m.row!, is_default: true };
    await saveHomeHero(HERO, input);
    expect(m.versioned.mock.calls[0][4]).toMatchObject({ show_from: null, show_until: null });
  });
  it('화면을 연 때의 수정 시각이 비면(손으로 만든 요청) «충돌» — DB 에 빈 시각을 보내지 않는다', async () => {
    expect(await saveHomeHero(HERO, { ...input, updatedAt: '' })).toMatchObject({
      error: { code: 'CONFLICT' },
    });
    expect(m.versioned).not.toHaveBeenCalled();
  });
  it('수정 권한이 없으면 · 없는 모습이면 거절', async () => {
    m.allowed.delete('UPDATE');
    expect(await saveHomeHero(HERO, input)).toMatchObject({ error: { code: 'NO_PERMISSION' } });
    m.allowed.add('UPDATE');
    m.row = null;
    expect(await saveHomeHero(HERO, input)).toMatchObject({ error: { code: 'NOT_FOUND' } });
    expect(m.versioned).not.toHaveBeenCalled();
  });
});

describe('createHomeHero — 새 모습(«기본» 이 아닌 채로)', () => {
  it('사진을 새 묶음에 적고 한 줄을 넣는다 — 만든 id 를 돌려준다', async () => {
    const res = await createHomeHero(input);
    expect(m.write).toHaveBeenCalledWith(expect.anything(), 'home-hero', [
      expect.objectContaining({ path: photo.path }),
    ]);
    expect(m.insert).toHaveBeenCalledWith(
      expect.objectContaining({ ...columns, photo_list_id: 'L-new' })
    );
    expect(m.insert.mock.calls[0][0]).not.toHaveProperty('is_default');
    expect(res).toMatchObject({ ok: true, data: { id: m.insert.mock.calls[0][0].id } });
  });
  it('등록 권한이 없으면 거절', async () => {
    m.allowed.delete('CREATE');
    expect(await createHomeHero(input)).toMatchObject({ error: { code: 'NO_PERMISSION' } });
    expect(m.write).not.toHaveBeenCalled();
  });
});

describe('setHomeHeroDefault · deleteHomeHero · duplicateHomeHero', () => {
  it('«홈에 보이기» — DB 함수로 «기본» 을 바꾼다', async () => {
    expect(await setHomeHeroDefault(HERO)).toMatchObject({
      ok: true,
      message: '기본 모습을 바꿨습니다.',
    });
    expect(m.rpc).toHaveBeenCalledWith('set_home_hero_default', { p_id: HERO });
    m.rpc.mockResolvedValue({ data: false, error: null });
    expect(await setHomeHeroDefault(HERO)).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });
  it('지우기 — «기본» 은 지울 수 없다고 알린다', async () => {
    expect(await deleteHomeHero(HERO, 't1')).toMatchObject({ ok: true });
    m.row = { ...m.row!, is_default: true };
    expect(await deleteHomeHero(HERO, 't1')).toMatchObject({
      ok: false,
      error: { code: 'NOT_ALLOWED' },
    });
    m.allowed.delete('DELETE');
    expect(await deleteHomeHero(HERO, 't1')).toMatchObject({ error: { code: 'NO_PERMISSION' } });
  });
  it('지우기 — 화면을 연 때의 수정 시각으로만 지운다(그사이 누가 고쳤으면 «충돌»)', async () => {
    await deleteHomeHero(HERO, 't1');
    expect(m.del).toHaveBeenCalledWith({ id: HERO, updated_at: 't1' });
    m.del.mockResolvedValueOnce({ data: [], error: null });
    expect(await deleteHomeHero(HERO, 't1')).toMatchObject({
      error: { code: 'CONFLICT', message: expect.stringContaining('지웠습니다') },
    });
    m.del.mockClear();
    expect(await deleteHomeHero(HERO, '')).toMatchObject({ error: { code: 'CONFLICT' } });
    expect(m.del).not.toHaveBeenCalled();
  });
  it('복제 — 사진 묶음을 복사하고 «(복사)» 이름으로, 기간 없이 · «기본» 아니게', async () => {
    const res = await duplicateHomeHero(HERO);
    expect(m.copy).toHaveBeenCalledWith(expect.anything(), LIST);
    expect(m.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        name: '성탄 2026 (복사)',
        photo_list_id: 'L-copy',
        show_from: null,
        show_until: null,
      })
    );
    expect(res).toMatchObject({ ok: true });
  });
  it('id 모양이 틀리면 DB 를 부르지 않는다', async () => {
    expect(await deleteHomeHero('x', 't1')).toMatchObject({ ok: false });
    expect(m.del).not.toHaveBeenCalled();
  });
});
