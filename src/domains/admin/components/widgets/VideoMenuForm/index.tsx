'use client';

import { deleteVideoMenu, saveVideoMenu } from '@/domains/admin/api/actions/videoMenuActions';
import { FormActions, RequiredMark } from '@/domains/admin/components/features/AdminForm';
import { ConfirmAction } from '@/domains/admin/components/features/ConfirmAction';
import { useResetAfterSave } from '@/domains/admin/components/features/ResetAfterSave';
import { useAdminNavigate } from '@/domains/admin/hooks/useAdminNavigate';
import { useSaveShortcut, useUnsavedGuard } from '@/domains/admin/hooks/useFormGuards';
import { videoMenuErrors, type VideoMenuSaveInput } from '@/domains/admin/lib/input/videoMenuInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from '@/shared/components/ui/field';
import { Input } from '@/shared/components/ui/input';
import { toast } from '@/shared/components/ui/toast';
import { Trash2Icon } from 'lucide-react';
import { useRef, useState, useTransition } from 'react';

export type VideoMenuValues = {
  /** 고칠 분류 — 새로 만들면 null */
  id: string | null;
  updatedAt: string | null;
  /** 상위 메뉴 key · 주소(예배 = worship · /worship) */
  parent: string;
  parentPath: string;
  slug: string;
  label: string;
  /** 잠긴 분류(홈 · 자료실이 가리킨다) — 지우지 못한다 */
  locked: boolean;
};

const toInput = (v: VideoMenuValues): VideoMenuSaveInput => ({
  id: v.id,
  seen: v.updatedAt,
  parent: v.parent,
  slug: v.slug,
  label: v.label,
});

/**
 * 영상 분류 등록 · 수정(메뉴 관리 › 분류, ADR 0034) — 이름 · 영문 주소(만들 때만). 저장하면 홈페이지 메뉴에 바로 보인다.
 * 카테고리 · 재생목록은 «예배 영상» 화면에서 고친다. 수정 화면에서는 지울 수 있다(잠긴 분류 제외 — 받아 둔 영상 줄 ·
 * 카테고리도 함께, 유튜브의 영상은 그대로).
 */
export const VideoMenuForm = ({
  initial,
  cancelHref,
  categoriesBase,
}: {
  initial: VideoMenuValues;
  /** 취소 · 고친 뒤 · 지운 뒤 돌아갈 곳(메뉴 관리, «예배 영상» 에서 왔으면 그 목록) */
  cancelHref: string;
  /** 새로 만들면 바로 갈 카테고리 수정 화면의 앞 주소(«예배 영상» — 뒤에 /<영문 주소>/edit). 없으면(수정 권한 없음) cancelHref 로 */
  categoriesBase?: string;
}) => {
  const navigate = useAdminNavigate();
  const editing = initial.id !== null;
  const [values, setValues] = useState(initial);
  const markSaved = useResetAfterSave();
  const [showErrors, setShowErrors] = useState(false);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  const input = toInput(values);
  const dirty = values.label !== initial.label || values.slug !== initial.slug;
  useUnsavedGuard(dirty && !pending);
  const errors = showErrors ? videoMenuErrors(input) : {};
  const set = <K extends keyof VideoMenuValues>(k: K, v: VideoMenuValues[K]) =>
    setValues(prev => ({ ...prev, [k]: v }));

  const save = () => {
    if (pending) return;
    if (Object.keys(videoMenuErrors(input)).length) {
      setShowErrors(true);
      requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
      );
      toast.add({ type: 'error', title: '고칠 칸이 있습니다. 표시된 칸을 확인해 주세요.' });
      return;
    }
    startTransition(async () => {
      const result = await saveVideoMenu(input);
      notifyResult(result);
      if (!result.ok) return;
      // 새로 만들기 화면은 Next 가 상태를 남겨 둔다 — 떠나면 다음에 올 때 빈 폼(ResetAfterSave — 오류 표시까지).
      // 값은 지금 비운다 — 바뀐 것이 없어야 옮길 때 나가기 경고가 뜨지 않는다
      if (!editing) {
        setValues(initial);
        markSaved();
      }
      // 새 분류는 다음 할 일(카테고리 · 재생목록)로 바로 — 재생목록을 넣어야 홈페이지 메뉴에 보인다
      const slug = result.data?.slug;
      navigate(!editing && slug && categoriesBase ? `${categoriesBase}/${slug}/edit` : cancelHref);
    });
  };
  useSaveShortcut(save);

  const path = `${values.parentPath}/${values.slug || '…'}`;

  return (
    <form
      ref={formRef}
      noValidate
      className="flex flex-col gap-6"
      onSubmit={e => {
        e.preventDefault();
        save();
      }}
    >
      <Card>
        <CardHeader>
          <CardTitle>분류</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field data-invalid={!!errors.label || undefined}>
              <FieldLabel htmlFor="video-menu-label">
                이름 <RequiredMark />
              </FieldLabel>
              <Input
                id="video-menu-label"
                value={values.label}
                maxLength={20}
                disabled={pending}
                aria-invalid={!!errors.label || undefined}
                onChange={e => set('label', e.target.value)}
              />
              {errors.label && <FieldError>{errors.label}</FieldError>}
            </Field>
            <Field data-invalid={!!errors.slug || undefined}>
              {editing ? (
                <FieldTitle>영문 주소</FieldTitle>
              ) : (
                <FieldLabel htmlFor="video-menu-slug">영문 주소</FieldLabel>
              )}
              {editing ? (
                <p className="text-sm">{path}</p>
              ) : (
                <Input
                  id="video-menu-slug"
                  value={values.slug}
                  maxLength={30}
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={pending}
                  aria-invalid={!!errors.slug || undefined}
                  onChange={e => set('slug', e.target.value.toLowerCase())}
                />
              )}
              <FieldDescription>
                {editing ? '바꿀 수 없음' : '비우면 자동 · 만든 뒤 바꿀 수 없음'}
              </FieldDescription>
              {errors.slug && <FieldError>{errors.slug}</FieldError>}
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <FormActions
        submitting={pending}
        canSubmit={dirty}
        cancelHref={cancelHref}
        extra={
          editing && !initial.locked ? (
            <ConfirmAction
              kind="deleteVideoMenu"
              trigger={
                <Button type="button" variant="destructive" disabled={pending}>
                  <Trash2Icon data-icon="inline-start" />
                  삭제
                </Button>
              }
              onConfirm={async () => {
                const result = await deleteVideoMenu({
                  id: initial.id,
                  updatedAt: initial.updatedAt,
                });
                if (result.ok) navigate(cancelHref);
                return result;
              }}
            />
          ) : undefined
        }
      />
    </form>
  );
};
