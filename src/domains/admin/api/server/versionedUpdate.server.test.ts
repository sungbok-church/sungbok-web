import { describe, expect, it, vi } from 'vitest';

import { updateVersioned } from './versionedUpdate.server';

// 고치기 — .update().eq()….select() / 0줄일 때 다시 읽기 — .select().eq()….maybeSingle()
const fakeClient = (
  result: { data: unknown; error: unknown },
  reread: { data: unknown; error: unknown } = { data: null, error: null }
) => {
  const calls: unknown[][] = [];
  const rereads: unknown[][] = [];
  const updating = {
    eq: (...a: unknown[]) => (calls.push(['eq', ...a]), updating),
    select: async (...a: unknown[]) => (calls.push(['select', ...a]), result),
  };
  const reading = {
    eq: (...a: unknown[]) => (rereads.push(['eq', ...a]), reading),
    maybeSingle: async () => reread,
  };
  const from = vi.fn(() => ({
    update: (...a: unknown[]) => (calls.push(['update', ...a]), updating),
    select: (...a: unknown[]) => (rereads.push(['select', ...a]), reading),
  }));
  return { client: { from }, calls, rereads };
};

describe('updateVersioned', () => {
  it('열었던 updated_at 이 같을 때만 고친다', async () => {
    const { client, calls } = fakeClient({
      data: [{ updated_at: '2026-11-19T10:00:01Z' }],
      error: null,
    });
    const res = await updateVersioned(client as never, 'groups', 'g1', '2026-11-19T10:00:00Z', {
      name: '새 이름',
    });
    expect(res).toEqual({
      ok: true,
      data: { updatedAt: '2026-11-19T10:00:01Z' },
      message: '저장했습니다.',
    });
    expect(calls).toContainEqual(['eq', 'id', 'g1']);
    expect(calls).toContainEqual(['eq', 'updated_at', '2026-11-19T10:00:00Z']);
  });

  it('0줄 · 다시 읽어 수정 시각이 달라졌으면 다른 사람이 먼저 고친 것', async () => {
    const { client } = fakeClient(
      { data: [], error: null },
      { data: { updated_at: 't2' }, error: null }
    );
    expect(await updateVersioned(client as never, 'groups', 'g1', 't', {})).toEqual({
      ok: false,
      error: { code: 'CONFLICT', message: expect.stringContaining('다른 사람이 먼저 고쳤습니다') },
    });
  });

  it('0줄 · 다시 읽어도 안 보이면(지워졌거나 다른 메뉴의 글) «찾을 수 없음» — 같은 범위로 읽는다', async () => {
    const { client, rereads } = fakeClient({ data: [], error: null });
    expect(
      await updateVersioned(client as never, 'news_videos', 'p1', 't', {}, { feed: 'NOTICE' })
    ).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
    expect(rereads).toContainEqual(['eq', 'id', 'p1']);
    expect(rereads).toContainEqual(['eq', 'feed', 'NOTICE']);
  });

  it('0줄 · 수정 시각이 그대로면 고칠 권한이 없는 것(행 권한이 고치기만 막았다)', async () => {
    const { client } = fakeClient(
      { data: [], error: null },
      { data: { updated_at: 't' }, error: null }
    );
    expect(await updateVersioned(client as never, 'groups', 'g1', 't', {})).toMatchObject({
      ok: false,
      error: { code: 'NO_PERMISSION' },
    });
  });

  it('0줄 · 같은 시각을 다른 표기로 받았어도(소수 자릿수 · Z 와 +00:00) 같은 시각으로 본다', async () => {
    const { client } = fakeClient(
      { data: [], error: null },
      { data: { updated_at: '2026-12-08T01:02:03.456+00:00' }, error: null }
    );
    expect(
      await updateVersioned(client as never, 'groups', 'g1', '2026-12-08T01:02:03.456Z', {})
    ).toMatchObject({ ok: false, error: { code: 'NO_PERMISSION' } });
  });

  it('고쳤으면 다시 읽지 않는다', async () => {
    const { client, rereads } = fakeClient({ data: [{ updated_at: 't2' }], error: null });
    await updateVersioned(client as never, 'groups', 'g1', 't', {});
    expect(rereads).toEqual([]);
  });

  it('DB 오류는 쉬운 문구로', async () => {
    const { client } = fakeClient({
      data: null,
      error: { code: '42501', message: 'permission denied' },
    });
    expect(await updateVersioned(client as never, 'groups', 'g1', 't', {})).toEqual({
      ok: false,
      error: { code: 'NO_PERMISSION', message: '권한이 없습니다.' },
    });
  });
});
