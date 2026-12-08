import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createResource,
  duplicateResource,
  purgeResource,
  restoreResource,
  trashResource,
  updateResource,
} from './resourceActions';

const LIST = '0190a0b0-0000-7000-8000-00000000000a';
const ID = '0190a0b0-0000-7000-8000-0000000000b1';
const SERIES = '0190a0b0-0000-7000-8000-0000000000c1';

const m = vi.hoisted(() => ({
  allowed: new Set<string>(),
  write: vi.fn(),
  versioned: vi.fn(),
  insert: vi.fn(),
  keep: vi.fn(),
  rpc: vi.fn(),
  setTrashed: vi.fn(),
  purgeRow: vi.fn(),
  source: null as null | Record<string, unknown>,
  // 원본을 읽을 때 건 is 조건(휴지통 빼기)
  sourceIs: [] as unknown[][],
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
  lists: 0,
}));

vi.mock('next/cache', () => ({ updateTag: m.updateTag, revalidatePath: m.revalidatePath }));
vi.mock('../server/adminContext.server', () => ({
  actionPermission: vi.fn(async (menu: string, action: string) =>
    m.allowed.has(`${menu}:${action}`) ? { user: { id: 'u' } } : null
  ),
  NO_PERMISSION: { ok: false, error: { code: 'NO_PERMISSION', message: '권한이 없습니다.' } },
}));
vi.mock('../server/fileList.server', () => ({ writeFileList: m.write, keepFileList: m.keep }));
vi.mock('../server/versionedUpdate.server', () => ({ updateVersioned: m.versioned }));
vi.mock('../server/contentState.server', () => ({
  setTrashed: m.setTrashed,
  purgeRow: m.purgeRow,
}));
vi.mock('@/shared/api/supabase/serverClient.server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    // 설교 영상 연결은 DB 함수 한 번(save_resource_videos — 빼기 · 넣기가 한 트랜잭션)
    rpc: async (name: string, args: unknown) => m.rpc(name, args),
    from: () => {
      return {
        insert: async (row: unknown) => m.insert(row),
        select: () => {
          const c = {
            eq: () => c,
            is: (...a: unknown[]) => (m.sourceIs.push(a), c),
            maybeSingle: async () => ({ data: m.source, error: null }),
          };
          return c;
        },
      };
    },
  })),
}));

const file = (n: number, kind: 'PDF' | 'IMAGE', ext: string) => ({
  path: `resources/${LIST}/0190a0b0-0000-7000-8000-00000000000${n}.${ext}`,
  kind,
  width: kind === 'IMAGE' ? 1200 : null,
  height: kind === 'IMAGE' ? 1698 : null,
  bytes: 1,
  originalName: `${n}.${ext}`,
});
const input = {
  section: 'SUNDAY',
  seriesId: SERIES,
  episode: '66',
  title: '도장 깨기',
  date: '2026-10-25',
  year: '',
  passage: '',
  file: [file(2, 'PDF', 'pdf')],
  pages: [file(3, 'IMAGE', 'webp')],
  videos: 'YYW0D6JNrGQ',
  status: 'PUBLISHED',
};

beforeEach(() => {
  m.allowed = new Set(['CREATE', 'UPDATE', 'DELETE', 'PURGE'].map(a => `resources:${a}`));
  m.lists = 0;
  m.write.mockImplementation(async () => ({
    ok: true,
    data: { listId: `0190a0b0-0000-7000-8000-0000000000e${++m.lists}` },
  }));
  m.versioned.mockResolvedValue({ ok: true, data: { updatedAt: 't2' }, message: '저장했습니다.' });
  m.insert.mockResolvedValue({ error: null });
  m.keep.mockImplementation(async () => ({
    ok: true,
    data: { listId: `0190a0b0-0000-7000-8000-0000000000f${++m.lists}` },
  }));
  m.rpc.mockResolvedValue({ data: null, error: null });
  m.setTrashed.mockResolvedValue({ ok: true, message: '휴지통으로 보냈습니다.' });
  m.purgeRow.mockResolvedValue({ ok: true, message: '완전히 지웠습니다.' });
  m.source = {
    section: 'SERIES',
    series_id: SERIES,
    episode: 3,
    title: '성령의 열매',
    passage: '갈 5:22',
    file_list_id: '0190a0b0-0000-7000-8000-0000000000a1',
    pages_list_id: '0190a0b0-0000-7000-8000-0000000000a2',
  };
});
afterEach(() => vi.clearAllMocks());

describe('createResource', () => {
  it('원본 · 쪽을 각각 새 묶음에 적고, 시트지를 넣은 뒤 영상을 잇는다 — 공개 태그 갱신', async () => {
    const res = await createResource(input);
    expect(m.write).toHaveBeenNthCalledWith(1, expect.anything(), 'resources', [
      { ...input.file[0], alt: null, variants: null },
    ]);
    expect(m.write).toHaveBeenNthCalledWith(2, expect.anything(), 'resources', [
      { ...input.pages[0], alt: null, variants: null },
    ]);
    const row = m.insert.mock.calls[0][0];
    expect(row).toEqual({
      id: expect.any(String),
      section: 'SUNDAY',
      series_id: SERIES,
      episode: 66,
      title: '도장 깨기',
      date: '2026-10-25',
      year: null,
      passage: null,
      file_list_id: '0190a0b0-0000-7000-8000-0000000000e1',
      pages_list_id: '0190a0b0-0000-7000-8000-0000000000e2',
      status: 'PUBLISHED',
    });
    expect(m.rpc).toHaveBeenCalledWith('save_resource_videos', {
      p_resource: row.id,
      p_video_ids: ['YYW0D6JNrGQ'],
    });
    expect(res).toEqual({ ok: true, data: { id: row.id }, message: '공개했습니다.' });
    expect(m.updateTag).toHaveBeenCalledWith('resources');
  });

  it('원본이 없으면 원본 묶음은 만들지 않는다(쪽 묶음은 늘 — 비어도)', async () => {
    await createResource({ ...input, file: [], videos: '' });
    expect(m.write).toHaveBeenCalledTimes(1);
    expect(m.insert.mock.calls[0][0]).toMatchObject({ file_list_id: null });
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it('영상 잇기가 권한에 막혀도 시트지는 저장된 것으로 알린다(다시 누르면 같은 시트지가 또 생기지 않게)', async () => {
    m.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'rls' } });
    const res = await createResource(input);
    expect(res).toMatchObject({
      ok: true,
      message: '저장했습니다. 설교 영상 연결은 수정 권한이 있어야 합니다.',
    });
  });

  it('영상 잇기가 권한이 아닌 까닭으로 실패하면 권한 탓으로 알리지 않는다', async () => {
    m.rpc.mockResolvedValue({ data: null, error: { code: '23503', message: 'fk' } });
    const res = await createResource(input);
    expect(res).toMatchObject({
      ok: true,
      message: expect.stringContaining('저장하지 못했습니다'),
    });
  });
});

describe('등록 권한만 있을 때', () => {
  it('영상을 넣고 공개하려 하면 쓰기 전에 그 칸의 오류로 막는다(영상 연결은 수정 권한 · 자기 임시저장만)', async () => {
    m.allowed = new Set(['resources:CREATE']);
    expect(await createResource(input)).toMatchObject({
      ok: false,
      error: { code: 'INVALID_INPUT', fields: { videos: [expect.stringContaining('임시저장')] } },
    });
    expect(m.write).not.toHaveBeenCalled();
    // 임시저장이면 된다
    expect(await createResource({ ...input, status: 'DRAFT' })).toMatchObject({ ok: true });
  });
});

describe('updateResource', () => {
  it('수정은 저장됐는데 영상 연결이 막히면 저장된 것으로 알리고 새 수정 시각을 준다(다시 누르면 충돌이 나지 않게)', async () => {
    m.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'rls' } });
    expect(
      await updateResource({ ...input, id: ID, updatedAt: 't1', videos: 'Cm0wL9_z9uM' })
    ).toMatchObject({
      ok: true,
      data: { updatedAt: 't2' },
      message: expect.stringContaining('영상'),
    });
  });

  it('원본 · 쪽은 바뀌었을 때만 새 묶음에(지금 묶음과 비교), 영상은 목록 그대로 DB 함수 한 번에', async () => {
    const res = await updateResource({
      ...input,
      id: ID,
      updatedAt: 't1',
      videos: 'YYW0D6JNrGQ Cm0wL9_z9uM',
    });
    expect(m.versioned).toHaveBeenCalledWith(
      expect.anything(),
      'resources',
      ID,
      't1',
      expect.objectContaining({
        file_list_id: expect.any(String),
        pages_list_id: expect.any(String),
      })
    );
    expect(m.keep).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      'resources',
      [expect.objectContaining({ path: input.file[0].path })],
      '0190a0b0-0000-7000-8000-0000000000a1'
    );
    expect(m.keep).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      'resources',
      [expect.objectContaining({ path: input.pages[0].path })],
      '0190a0b0-0000-7000-8000-0000000000a2'
    );
    expect(m.write).not.toHaveBeenCalled();
    expect(m.rpc).toHaveBeenCalledWith('save_resource_videos', {
      p_resource: ID,
      p_video_ids: ['YYW0D6JNrGQ', 'Cm0wL9_z9uM'],
    });
    expect(res).toMatchObject({ ok: true });
  });
});

describe('updateResource — 원본', () => {
  it('원본을 비우면 원본 묶음 없이(null), 영상을 모두 빼도 DB 함수로 비운다', async () => {
    await updateResource({ ...input, id: ID, updatedAt: 't1', file: [], videos: '' });
    expect(m.keep).toHaveBeenCalledTimes(1);
    expect(m.versioned.mock.calls[0][4]).toMatchObject({ file_list_id: null });
    expect(m.rpc).toHaveBeenCalledWith('save_resource_videos', { p_resource: ID, p_video_ids: [] });
  });
});

describe('휴지통 · 복구 · 완전 삭제', () => {
  it('«설교 시트지» 의 삭제 · 완전 삭제 권한으로', async () => {
    await trashResource({ id: ID });
    expect(m.setTrashed).toHaveBeenCalledWith(
      expect.anything(),
      'resources',
      ID,
      true,
      {},
      expect.any(String)
    );
    await restoreResource({ id: ID });
    await purgeResource({ id: ID });
    expect(m.purgeRow).toHaveBeenCalledWith(expect.anything(), 'resources', ID, {});
    m.allowed = new Set();
    expect(await trashResource({ id: ID })).toMatchObject({ error: { code: 'NO_PERMISSION' } });
  });
});

describe('duplicateResource', () => {
  it('휴지통에 든 글은 복제하지 않는다(원본을 휴지통 밖에서만 찾는다)', async () => {
    m.sourceIs = [];
    await duplicateResource({ id: ID });
    expect(m.sourceIs).toContainEqual(['deleted_at', null]);
  });
  it('분류 · 묶음 · 제목 · 본문을 복사하고 회차는 다음 회 — 날짜 · 파일 · 영상은 비운 임시저장', async () => {
    const res = await duplicateResource({ id: ID });
    expect(m.write).toHaveBeenCalledWith(expect.anything(), 'resources', []);
    const row = m.insert.mock.calls[0][0];
    expect(row).toMatchObject({
      section: 'SERIES',
      series_id: SERIES,
      episode: 4,
      title: '성령의 열매',
      passage: '갈 5:22',
      date: null,
      file_list_id: null,
      status: 'DRAFT',
    });
    expect(res).toMatchObject({ ok: true, data: { id: row.id } });
  });
});
