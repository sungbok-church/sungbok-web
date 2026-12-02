import { serverFieldError } from '@/domains/admin/components/features/AdminForm';
import { FieldApi, useForm } from '@tanstack/react-form';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { draftKey, readDraftEntry, writeDraft } from '../lib/formDraft';
import { leaveHeld } from '../lib/leaveGuard';
import { useContentFormLifecycle } from './useContentFormLifecycle';

const navigate = vi.hoisted(() => vi.fn());
vi.mock('./useAdminNavigate', () => ({ useAdminNavigate: () => navigate }));

type Values = { title: string; pages: string[] };
const INITIAL: Values = { title: '처음 제목', pages: ['a'] };
const KEY = draftKey('u1', 'bulletin:b1');

type Options = Partial<Parameters<typeof useContentFormLifecycle<Values>>[0]>;

/** 실제 TanStack 폼 + 훅. onSubmit 은 부를 때마다 끝나지 않는 약속을 준다(저장 중을 오래 붙잡는다) */
const setup = (
  opts: Options = {},
  onSubmit: (props: unknown) => Promise<void> = vi.fn(() => new Promise<void>(() => {}))
) =>
  renderHook(() => {
    const form = useForm({ defaultValues: INITIAL, onSubmit });
    const life = useContentFormLifecycle<Values>({
      form,
      userId: 'u1',
      formKey: 'bulletin:b1',
      editing: true,
      draftEnabled: true,
      requireChange: false,
      ...opts,
    });
    return { form, life, onSubmit };
  });

beforeEach(() => navigate.mockReset());
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.useRealTimers();
});

describe('useContentFormLifecycle — 콘텐츠 폼의 저장 흐름', () => {
  it('저장 중에는 다시 보내지 않는다 — 단추 · Ctrl/⌘+S 를 빠르게 두 번 눌러도 한 번(같은 글 두 건 · 충돌 막기)', async () => {
    const { result } = setup();
    await act(async () => {
      result.current.life.submitAs('DRAFT');
      result.current.life.saveAsIs();
      result.current.life.submitAs('PUBLISHED');
    });
    expect(result.current.life.submitting).toBe(true);
    expect(result.current.onSubmit).toHaveBeenCalledTimes(1);
  });

  it('단추가 정한 상태(공개 · 임시저장)는 그 제출에만 { status } 로 넘긴다 — 단추 밖의 저장은 폼의 기본(지금 상태)', async () => {
    const onSubmit = vi.fn<(props: unknown) => Promise<void>>(async () => {});
    const { result } = setup({}, onSubmit);
    await act(async () => result.current.life.submitAs('PUBLISHED'));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ meta: { status: 'PUBLISHED' } });
    await act(async () => result.current.life.saveAsIs());
    expect((onSubmit.mock.calls[1][0] as { meta: unknown }).meta).not.toEqual({
      status: 'PUBLISHED',
    });
  });

  it('서버가 칸 오류를 돌려준 뒤 그 칸을 고치지 않고 다시 내도 저장된다 — 남은 제출 오류를 먼저 지운다(아무 반응 없던 것)', async () => {
    // 서버가 «이미 있는 제목» 을 돌려준 저장(폼의 onSubmit 이 applyServerErrors 로 칸에 붙인다)
    const holder: { form?: Parameters<typeof serverFieldError>[0] } = {};
    const onSubmit = vi.fn(async () => {
      serverFieldError(holder.form!)('title', ['이미 있는 제목입니다.']);
    });
    const { result } = setup({}, onSubmit);
    holder.form = result.current.form;
    // 화면에 그려진 칸에만 서버 오류가 붙는다(AdminForm) — 칸 하나를 붙여 둔다
    act(() => {
      new FieldApi({ form: result.current.form, name: 'title' }).mount();
    });
    await act(async () => result.current.life.saveAsIs());
    expect(onSubmit).toHaveBeenCalledTimes(1);
    // 지우지 않고 그냥 내면 TanStack Form 이 조용히 막는다 — 이것이 고친 문제
    await act(async () => result.current.form.handleSubmit());
    expect(onSubmit).toHaveBeenCalledTimes(1);
    await act(async () => result.current.life.saveAsIs());
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it('저장하고 다른 화면으로 가는 동안에는 다시 보내지 않는다 — 보관을 지우고 폼을 저장한 값으로 맞춘다', async () => {
    const onSubmit = vi.fn(async () => {});
    const { result } = setup({}, onSubmit);
    act(() => result.current.form.setFieldValue('title', '고친 제목'));
    expect(result.current.life.dirty).toBe(true);
    act(() => result.current.life.finish(result.current.form.state.values, '/admin/bulletin/b1'));
    expect(navigate).toHaveBeenCalledWith('/admin/bulletin/b1');
    expect(result.current.life.dirty).toBe(false);
    expect(result.current.life.submitting).toBe(true);
    await act(async () => result.current.life.saveAsIs());
    expect(onSubmit).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it('공개된 글처럼 바뀐 것이 있어야 저장하는 폼은 그대로면 저장하지 않는다', async () => {
    const onSubmit = vi.fn(async () => {});
    const { result } = setup({ requireChange: true }, onSubmit);
    expect(result.current.life.canSave).toBe(false);
    await act(async () => result.current.life.saveAsIs());
    expect(onSubmit).not.toHaveBeenCalled();
    act(() => result.current.form.setFieldValue('title', '고친 제목'));
    await act(async () => result.current.life.saveAsIs());
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('파일을 올리는 중에는 저장하지 않고, 화면을 떠나면 묻는다', async () => {
    const onSubmit = vi.fn(async () => {});
    const { result } = setup({ busy: true }, onSubmit);
    await act(async () => result.current.life.saveAsIs());
    expect(onSubmit).not.toHaveBeenCalled();
    expect(leaveHeld()).toBe(true);
  });

  it('수정 화면은 내가 바꾼 칸만 보관한다 — 불러와도 그사이 다른 사람이 저장한 칸을 덮지 않게', () => {
    vi.useFakeTimers();
    const { result } = setup({ editing: true });
    act(() => result.current.form.setFieldValue('title', '고친 제목'));
    act(() => vi.advanceTimersByTime(600));
    expect(readDraftEntry(window.localStorage, KEY, Date.now())?.values).toEqual({
      title: '고친 제목',
    });
  });

  it('새 글은 화면 전체를 보관하고, 늘 함께 담을 값(draftExtra)도 넣는다', () => {
    vi.useFakeTimers();
    const { result } = setup({ editing: false, draftExtra: () => ({ pages: ['a'] }) });
    act(() => result.current.form.setFieldValue('title', '새 제목'));
    act(() => vi.advanceTimersByTime(600));
    expect(readDraftEntry(window.localStorage, KEY, Date.now())?.values).toEqual({
      title: '새 제목',
      pages: ['a'],
    });
  });

  it('보관된 글을 불러오면 폼에 있는 칸 가운데 보관된 칸만 되살리고 알림을 내린다', () => {
    writeDraft(window.localStorage, KEY, { title: '보관한 제목', unknown: 1 }, Date.now());
    const { result } = setup();
    expect(result.current.life.draft.available).toBe(true);
    act(() => result.current.life.draft.restore());
    expect(result.current.form.state.values).toEqual({ title: '보관한 제목', pages: ['a'] });
    expect(result.current.life.draft.available).toBe(false);
  });

  it('불러오기를 폼이 직접 할 수도 있다(예배 시간표가 그사이 바뀌었는지 보는 부서 폼 등)', () => {
    writeDraft(window.localStorage, KEY, { title: '보관한 제목' }, Date.now());
    const apply = vi.fn();
    const { result } = setup();
    act(() => result.current.life.draft.restore(apply));
    expect(apply).toHaveBeenCalledWith({ title: '보관한 제목' });
    expect(result.current.form.state.values.title).toBe('처음 제목');
  });
});
