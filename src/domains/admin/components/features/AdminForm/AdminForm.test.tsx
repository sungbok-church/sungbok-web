import { useForm } from '@tanstack/react-form';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { z } from 'zod';

import { clearAllSubmitErrors, serverFieldError, zodFormValidator } from '.';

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

describe('zodFormValidator', () => {
  const schema = z.object({
    name: z.string().min(1, '이름'),
    stages: z.array(
      z.object({
        title: z.string().min(1, '코스'),
        courses: z.array(z.object({ name: z.string().min(1, '과정') })),
      })
    ),
  });

  it('배열 칸(nested)은 항목의 칸 — 한 겹(«stages[0].title»)이든 두 겹(«stages[0].courses[1].name»)이든 그 칸에', () => {
    expect(
      zodFormValidator(schema, { nested: ['stages', 'stages.courses'] })({
        value: {
          name: '',
          stages: [{ title: '', courses: [{ name: 'a' }, { name: '' }] }],
        },
      })
    ).toEqual({
      fields: {
        name: { message: '이름' },
        'stages[0].title': { message: '코스' },
        'stages[0].courses[1].name': { message: '과정' },
      },
    });
  });

  it('안쪽 배열을 적지 않았으면 바깥 항목의 칸에(파일 칸 «staff[0].photo[0]» → «staff[0].photo» 와 같은 규칙)', () => {
    expect(
      zodFormValidator(schema, { nested: ['stages'] })({
        value: { name: 'x', stages: [{ title: 'a', courses: [{ name: '' }] }] },
      })
    ).toEqual({ fields: { 'stages[0].courses': { message: '과정' } } });
  });

  it('nested 가 아닌 배열은 첫 칸 이름에', () => {
    expect(
      zodFormValidator(schema)({ value: { name: 'x', stages: [{ title: '', courses: [] }] } })
    ).toEqual({ fields: { stages: { message: '코스' } } });
  });
});
