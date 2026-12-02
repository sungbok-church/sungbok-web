'use client';

import { changedFields } from '@/domains/admin/lib/draftChanges';
import { createAlbum, updateAlbum } from '@/domains/admin/api/actions/albumActions';
import {
  applyServerErrors,
  clearAllSubmitErrors,
  DraftNotice,
  RequiredMark,
  serverFieldError,
  TextField,
  zodFormValidator,
} from '@/domains/admin/components/features/AdminForm';
import { CategoryField } from '@/domains/admin/components/features/CategoryField';
import { ContentFormActions } from '@/domains/admin/components/features/ContentFormActions';
import { EditWithPreview } from '@/domains/admin/components/features/EditWithPreview';
import { FileListField } from '@/domains/admin/components/features/FileListField';
import { PreviewDialog } from '@/domains/admin/components/features/PreviewDialog';
import { UploadChecks } from '@/domains/admin/components/features/UploadChecks';
import { useAdminNavigate } from '@/domains/admin/hooks/useAdminNavigate';
import {
  useFormDraft,
  useSaveShortcut,
  useUnsavedGuard,
} from '@/domains/admin/hooks/useFormGuards';
import type { ActionResult } from '@/domains/admin/lib/actionResult';
import { albumFormSchema, MAX_ALBUM_IMAGES } from '@/domains/admin/lib/input/albumInput';
import type { FileItem } from '@/domains/admin/lib/input/fileInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import { albumChecks } from '@/domains/admin/lib/uploadChecks';
import { Card, CardContent } from '@/shared/components/ui/card';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/shared/components/ui/field';
import { useForm, useStore } from '@tanstack/react-form';
import { useRef, useState } from 'react';

type Status = 'DRAFT' | 'PUBLISHED';
type Values = { title: string; categoryId: string; images: FileItem[] };

interface Props {
  userId: string;
  initial: Values;
  categories: { value: string; label: string }[];
  /** 분류 관리의 등록 권한 — 있으면 분류 칸 옆에서 새 분류를 더한다 */
  canAddCategory: boolean;
  /** 사용자 · 분류 목록을 아직 받지 못했다 — 폼은 바로 쓰고 분류 칸만 비어 있다가 채워진다, 임시 저장은 받은 뒤부터(ADR 0027) */
  pending?: boolean;
  editing?: { id: string; updatedAt: string; status: Status };
  /** 다른 앨범(휴지통 제외 · 고치는 앨범 빼고)의 제목 — «올리기 전 확인»(같은 제목) */
  existingTitles?: readonly string[] | null;
}

const LIST = '/admin/album';

/**
 * 교회앨범 등록 · 수정(설계 6.10 — 한 장 폼). 제목 · 분류 · 그림(올리기 · 순서 · 빼기 — 주보와 같은 통로).
 * 저장 규칙은 주보와 같다 — 공개는 단추로만, Enter(제출 단추가 없고 한 줄 칸이 하나면 브라우저가 제출) · Ctrl/⌘+S 는 지금 상태 그대로,
 * 올리는 중 · 바뀐 것 없는 공개 글은 저장하지 않는다. 쓰던 내용은 임시 보관한다.
 */
export const AlbumForm = ({
  userId,
  initial,
  categories,
  canAddCategory,
  editing,
  pending = false,
  existingTitles = [],
}: Props) => {
  const navigate = useAdminNavigate();
  const [uploading, setUploading] = useState(false);
  const current: Status = editing?.status ?? 'DRAFT';

  const form = useForm({
    defaultValues: initial,
    onSubmitMeta: { status: current } as { status: Status },
    validators: { onSubmit: zodFormValidator(albumFormSchema) },
    onSubmit: async ({ value, meta }) => notifyResult(await save(value, meta.status)),
  });

  // 저장해 다른 화면으로 가는 중 — 화면이 바뀌기 전에 다시 눌러 같은 글이 또 생기지 않게(isSubmitting 은 그 전에 풀린다)
  const done = useRef(false);
  const save = async (value: Values, status: Status): Promise<ActionResult<unknown>> => {
    const result = editing
      ? await updateAlbum({ ...value, status, id: editing.id, updatedAt: editing.updatedAt })
      : await createAlbum({ ...value, status });
    if (!result.ok) {
      applyServerErrors(result, serverFieldError(form));
      return result;
    }
    draft.clear();
    form.reset(value);
    done.current = true;
    const id = editing?.id ?? (result.data as { id: string } | undefined)?.id;
    navigate(id ? `${LIST}/${id}` : LIST);
    return result;
  };

  // 저장 중이면 다시 보내지 않는다(⌘S · Enter 를 빠르게 두 번 — 같은 글이 두 건 생기거나 충돌이 난다). 상태는 즉시 읽는다
  const submitAs = (status: Status) => {
    if (form.state.isSubmitting || done.current) return;
    clearAllSubmitErrors(form);
    void form.handleSubmit({ status });
  };

  const values = useStore(form.store, s => s.values);
  const attempted = useStore(form.store, s => s.submissionAttempts > 0);
  const dirty = useStore(form.store, s => s.isDirty);
  const submitting = useStore(form.store, s => s.isSubmitting);
  // 수정 화면은 «내가 바꾼 칸» 만 보관한다(draftChanges, 사용자 · 그룹 폼과 같다) — 화면 전체를 담으면 «불러오기» 가 그사이
  // 다른 사람이 저장한 칸까지 옛 값으로 되돌린다(저장 때 보내는 판은 지금 연 화면의 것이라 «충돌» 로도 걸러지지 않는다)
  const [seen] = useState(initial);
  const draft = useFormDraft<Partial<Values>>({
    userId,
    formKey: `album:${editing?.id ?? 'new'}`,
    values: editing ? changedFields(seen, values) : values,
    dirty,
    enabled: !pending,
  });
  useUnsavedGuard(dirty || uploading);
  const canSave = !uploading && (current !== 'PUBLISHED' || dirty);
  const saveAsIs = () => {
    if (!canSave || form.state.isSubmitting || done.current) return;
    clearAllSubmitErrors(form);
    void form.handleSubmit();
  };
  useSaveShortcut(saveAsIs);

  const categoryLabel = categories.find(c => c.value === values.categoryId)?.label ?? '';

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={e => {
        e.preventDefault();
        saveAsIs();
      }}
    >
      {draft.available && (
        <DraftNotice
          onDiscard={draft.discard}
          onRestore={() =>
            draft.restore(saved => {
              if (typeof saved.title === 'string') form.setFieldValue('title', saved.title);
              if (typeof saved.categoryId === 'string')
                form.setFieldValue('categoryId', saved.categoryId);
              if (saved.images) form.setFieldValue('images', saved.images);
            })
          }
        />
      )}
      <EditWithPreview
        payload={
          values.images.length > 0
            ? {
                menu: 'album',
                values: { title: values.title, categoryLabel, images: values.images },
              }
            : null
        }
        empty="사진을 올리면 공개 앨범 화면이 여기에 보입니다."
        title="앨범 미리보기"
      >
        <Card>
          <CardContent>
            <FieldGroup>
              <form.Field name="title">
                {field => (
                  <TextField field={field} id="album-title" label="제목" required max={200} />
                )}
              </form.Field>
              <form.Field name="categoryId">
                {field => (
                  <CategoryField
                    id="album-category"
                    groupKey="ALBUM_CATEGORY"
                    options={categories}
                    value={field.state.value}
                    onChange={next => field.handleChange(next)}
                    canAdd={canAddCategory}
                    errors={field.state.meta.errors}
                  />
                )}
              </form.Field>
              <form.Field name="images">
                {field => (
                  <Field data-invalid={!field.state.meta.isValid || undefined}>
                    <FieldLabel id="album-images-label" htmlFor="album-images">
                      사진 <RequiredMark />
                    </FieldLabel>
                    <FileListField
                      id="album-images"
                      labelId="album-images-label"
                      menuKey="album"
                      kinds={['IMAGE']}
                      // 폭별 파일(640 · 960 · 1280 · 1920)도 만든다 — 공개 목록 · 썸네일이 작은 파일을 받게(2026-12-01 사용자)
                      variants
                      itemLabel="번째 사진"
                      pickLabel="사진 올리기"
                      max={MAX_ALBUM_IMAGES}
                      value={field.state.value}
                      onChange={next => field.handleChange(next)}
                      onBusyChange={setUploading}
                      disabled={submitting}
                      invalid={!field.state.meta.isValid}
                    />
                    <FieldError errors={field.state.meta.errors} />
                  </Field>
                )}
              </form.Field>
              {/* 다른 앨범 제목을 받기 전(새 앨범 화면이 막 열린 때)에는 «같은 제목» 을 판단할 수 없어 그리지 않는다 */}
              {/* 놓치기 쉬운 것 — 제목 · 같은 제목 · 장수 · 목록 썸네일이 될 첫 장(2026-11-30 사용자) */}
              {!pending && (
                <UploadChecks
                  attempted={attempted}
                  checks={albumChecks({
                    title: values.title,
                    images: values.images,
                    // 읽지 못했으면(null) «같은 제목» 을 판단하지 않는다
                    existingTitles: existingTitles ?? [],
                    max: MAX_ALBUM_IMAGES,
                  })}
                />
              )}
            </FieldGroup>
          </CardContent>
        </Card>
      </EditWithPreview>

      <form.Subscribe selector={s => s.isSubmitting}>
        {submitting => (
          <ContentFormActions
            current={current}
            submitting={submitting || done.current}
            canSave={canSave}
            busy={uploading}
            cancelHref={editing ? `${LIST}/${editing.id}` : LIST}
            preview={
              <PreviewDialog
                payload={{
                  menu: 'album',
                  values: { title: values.title, categoryLabel, images: values.images },
                }}
                disabled={uploading || values.images.length === 0}
              />
            }
            onSubmitAs={submitAs}
            onUnpublish={() => save(form.state.values, 'DRAFT')}
          />
        )}
      </form.Subscribe>
    </form>
  );
};
