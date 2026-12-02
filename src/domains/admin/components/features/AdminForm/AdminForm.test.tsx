import { useForm } from '@tanstack/react-form';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { clearAllSubmitErrors, serverFieldError } from '.';

// 서버가 칸 오류를 돌려준 뒤 다른 단추([임시저장] 등)로 다시 낼 때 — 그 칸을 고치지 않아도 제출이 서버까지 가야 한다
describe('clearAllSubmitErrors', () => {
  const setup = () => {
    const onSubmit = vi.fn();
    const { result } = renderHook(() => {
      const form = useForm({ defaultValues: { title: '', video: '' }, onSubmit });
      // 칸을 그린 것처럼 — 그린 칸에만 서버 오류가 붙는다
      form.getFieldInfo('title');
      return form;
    });
    act(() => {
      result.current.setFieldMeta('title', prev => ({ ...prev, isTouched: true }));
      result.current.setFieldMeta('video', prev => ({ ...prev, isTouched: true }));
    });
    return { form: result.current, onSubmit };
  };

  it('서버 칸 오류가 남아 있으면 TanStack Form 이 다음 제출을 조용히 막는다(지우지 않을 때)', async () => {
    const { form, onSubmit } = setup();
    await act(() => form.handleSubmit());
    act(() => serverFieldError(form)('video', ['공개하려면 영상을 넣어 주세요.']));
    await act(() => form.handleSubmit());
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('지우고 내면 고치지 않은 칸이 있어도 다시 서버로 간다', async () => {
    const { form, onSubmit } = setup();
    await act(() => form.handleSubmit());
    act(() => serverFieldError(form)('video', ['공개하려면 영상을 넣어 주세요.']));
    act(() => clearAllSubmitErrors(form));
    expect(form.getFieldMeta('video')?.errorMap.onSubmit).toBeUndefined();
    await act(() => form.handleSubmit());
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });
});
