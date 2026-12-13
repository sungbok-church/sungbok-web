'use client';

import { createAlbum, updateAlbum } from '@/domains/admin/api/actions/albumActions';
import {
  applyServerErrors,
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
import { useContentFormLifecycle } from '@/domains/admin/hooks/useContentFormLifecycle';
import type { ActionResult } from '@/domains/admin/lib/actionResult';
import { albumFormSchema, MAX_ALBUM_IMAGES } from '@/domains/admin/lib/input/albumInput';
import type { FileItem } from '@/domains/admin/lib/input/fileInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import { albumChecks } from '@/domains/admin/lib/uploadChecks';
import { spotTable } from '@/domains/admin/lib/previewSpot';
import { Card, CardContent } from '@/shared/components/ui/card';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/shared/components/ui/field';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';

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

/** 미리보기에 표시할 자리 — 칸마다 */
const spotOf = spotTable({
  'album-title': { name: 'album', label: '제목' },
  'album-category': { name: 'album', label: '분류' },
  'album-images': { name: 'images', label: '사진' },
});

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
  const [uploading, setUploading] = useState(false);
  const current: Status = editing?.status ?? 'DRAFT';

  const form = useForm({
    defaultValues: initial,
    onSubmitMeta: { status: current } as { status: Status },
    validators: { onSubmit: zodFormValidator(albumFormSchema) },
    onSubmit: async ({ value, meta }) => notifyResult(await save(value, meta.status)),
  });

  const save = async (value: Values, status: Status): Promise<ActionResult<unknown>> => {
    const result = editing
      ? await updateAlbum({ ...value, status, id: editing.id, updatedAt: editing.updatedAt })
      : await createAlbum({ ...value, status });
    if (!result.ok) {
      applyServerErrors(result, serverFieldError(form));
      return result;
    }
    const id = editing?.id ?? (result.data as { id: string } | undefined)?.id;
    life.finish(value, id ? `${LIST}/${id}` : LIST);
    return result;
  };

  // 저장 흐름(두 번 보내기 막기 · 오류 뒤 다시 내기 · 나가기 확인 · 임시 보관 · Ctrl/⌘+S) — useContentFormLifecycle.
  // 수정 화면은 «내가 바꾼 칸» 만 보관한다(그사이 다른 사람이 저장한 칸을 «불러오기» 가 덮지 않게).
  // 단추 밖의 저장(Enter · Ctrl/⌘+S)은 단추와 같은 조건 — 올리는 중이 아니고, 공개된 글은 바뀐 것이 있을 때만
  const life = useContentFormLifecycle<Values>({
    form,
    userId,
    formKey: `album:${editing?.id ?? 'new'}`,
    editing: !!editing,
    draftEnabled: !pending,
    busy: uploading,
    requireChange: current === 'PUBLISHED',
  });
  const { values, attempted, canSave, submitAs, saveAsIs, draft } = life;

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
        <DraftNotice onDiscard={draft.discard} onRestore={() => draft.restore()} />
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
        spotOf={spotOf}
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
                      // 확대해서 읽는 그림 — 긴 변 3000px · 화질 90%(2026-12-03 화질 계획)
                      zoomable
                      itemLabel="번째 사진"
                      pickLabel="사진 올리기"
                      max={MAX_ALBUM_IMAGES}
                      value={field.state.value}
                      onChange={next => field.handleChange(next)}
                      onBusyChange={setUploading}
                      disabled={life.submitting}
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

      <ContentFormActions
        current={current}
        submitting={life.submitting}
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
    </form>
  );
};
