'use client';

import { createHomeHero, saveHomeHero } from '@/domains/admin/api/actions/homeHeroActions';
import { DatePicker } from '@/domains/admin/components/features/DateField';
import {
  applyServerErrors,
  DraftNotice,
  FormActions,
  RequiredMark,
  serverFieldError,
  TextField,
  zodFormValidator,
} from '@/domains/admin/components/features/AdminForm';
import { EditWithPreview } from '@/domains/admin/components/features/EditWithPreview';
import { FileListField } from '@/domains/admin/components/features/FileListField';
import { PreviewDialog } from '@/domains/admin/components/features/PreviewDialog';
import { useContentFormLifecycle } from '@/domains/admin/hooks/useContentFormLifecycle';
import type { FileItem } from '@/domains/admin/lib/input/fileInput';
import { homeHeroSaveSchema } from '@/domains/admin/lib/input/homeHeroInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import type { PreviewPayload } from '@/domains/admin/lib/preview';
import { Card, CardContent } from '@/shared/components/ui/card';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/shared/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/shared/components/ui/radio-group';
import { Switch } from '@/shared/components/ui/switch';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';

type Kind = 'PHOTO' | 'YOUTUBE';
type Values = {
  name: string;
  periodOn: boolean;
  showFrom: string;
  showUntil: string;
  kind: Kind;
  photo: FileItem[];
  video: string;
};

const formSchema = homeHeroSaveSchema;

/**
 * 홈 첫 화면(홈 히어로의 한 모습, 설계 6.12, C안 2026-12-01) — 왼쪽은 고치는 값 그대로의 첫 화면, 오른쪽은 이름 · 기간과
 * 종류 · 대표 사진(대체 텍스트 · 폭별 파일) · 유튜브 주소. LP 영상은 홈 화면(관리자 «홈»)으로 옮겼다(2026-12-07).
 * 설정이라 저장하면 바로 공개된다. [미리보기] 는 화면 전체 창(PC · 태블릿 · 휴대폰).
 */
export const HomeHeroForm = ({
  userId,
  heroId,
  isDefault,
  updatedAt,
  initial,
  cancelHref,
}: {
  userId: string;
  /** 고치는 모습 — 새로 만들면 null */
  heroId: string | null;
  /** «기본» 모습 — 늘 보이므로 기간이 없다 */
  isDefault: boolean;
  updatedAt: string;
  initial: Values;
  cancelHref: string;
}) => {
  const [uploading, setUploading] = useState(false);
  const form = useForm({
    defaultValues: initial,
    validators: {
      onSubmit: ({ value }) => zodFormValidator(formSchema)({ value: { ...value, updatedAt } }),
    },
    onSubmit: async ({ value }) => {
      const result = heroId
        ? await saveHomeHero(heroId, { ...value, updatedAt })
        : await createHomeHero({ ...value, updatedAt: '' });
      if (!result.ok) {
        applyServerErrors(result, serverFieldError(form));
      } else {
        // 저장하면 그 모습의 보기 화면으로(2026-12-01 사용자 — 보기 → [수정] → 저장 → 보기)
        const id = heroId ?? (result.data && 'id' in result.data ? result.data.id : null);
        life.finish(value, id ? `/admin/home-hero/${id}` : '/admin/home-hero');
      }
      notifyResult(result);
    },
  });
  // 저장 흐름(두 번 보내기 막기 · 오류 뒤 다시 내기 · 나가기 확인 · 임시 보관 · Ctrl/⌘+S) — useContentFormLifecycle.
  // 수정 화면은 «내가 바꾼 칸» 만 보관한다(그사이 다른 사람이 저장한 칸을 «불러오기» 가 덮지 않게). 바뀐 것이 있을 때만 저장
  const life = useContentFormLifecycle<Values>({
    form,
    userId,
    formKey: `home-hero:${heroId ?? 'new'}`,
    editing: !!heroId,
    draftEnabled: true,
    busy: uploading,
    requireChange: true,
  });
  const { values, canSave, saveAsIs, draft } = life;

  // 지금 값 그대로의 홈 — 왼쪽 미리보기와 [미리보기] 창이 같은 값을 쓴다(대표 사진이 없으면 그릴 수 없다)
  const payload: PreviewPayload | null =
    values.photo.length > 0
      ? {
          menu: 'home-hero',
          values: {
            kind: values.kind,
            photo: values.photo[0],
            video: values.video,
          },
        }
      : null;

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
              for (const k of ['name', 'showFrom', 'showUntil'] as const)
                if (typeof saved[k] === 'string') form.setFieldValue(k, saved[k]);
              if (typeof saved.periodOn === 'boolean' && !isDefault)
                form.setFieldValue('periodOn', saved.periodOn);
              if (saved.kind === 'PHOTO' || saved.kind === 'YOUTUBE')
                form.setFieldValue('kind', saved.kind);
              if (saved.photo) form.setFieldValue('photo', saved.photo);
              if (typeof saved.video === 'string') form.setFieldValue('video', saved.video);
            })
          }
        />
      )}
      <EditWithPreview
        payload={payload}
        empty="대표 사진을 올리면 홈 화면이 여기에 보입니다."
        title="홈 미리보기"
        target="top"
      >
        <Card>
          <CardContent>
            <FieldGroup>
              <form.Field name="name">
                {field => <TextField field={field} id="hero-name" label="이름" required max={40} />}
              </form.Field>
              {/* «기본» 은 늘 보이는 모습이라 기간이 없다 — 스위치 대신 한 줄 */}
              {isDefault ? (
                <FieldDescription>
                  기본 히어로는 기간을 정한 히어로가 없을 때 늘 보입니다.
                </FieldDescription>
              ) : (
                <form.Field name="periodOn">
                  {field => (
                    <Field orientation="horizontal">
                      <Switch
                        id="hero-period"
                        checked={field.state.value}
                        onCheckedChange={field.handleChange}
                        disabled={life.submitting}
                      />
                      <FieldLabel htmlFor="hero-period">기간을 정해 그때만 보이기</FieldLabel>
                    </Field>
                  )}
                </form.Field>
              )}
              {values.periodOn && !isDefault && (
                <div className="flex flex-wrap items-start gap-2">
                  <form.Field name="showFrom">
                    {field => (
                      <Field
                        data-invalid={!field.state.meta.isValid || undefined}
                        className="w-auto"
                      >
                        <FieldLabel htmlFor="hero-from">시작일</FieldLabel>
                        <DatePicker
                          id="hero-from"
                          value={field.state.value}
                          max={values.showUntil || undefined}
                          onChange={field.handleChange}
                          invalid={!field.state.meta.isValid}
                          className="w-40"
                        />
                        <FieldError errors={field.state.meta.errors} />
                      </Field>
                    )}
                  </form.Field>
                  <form.Field name="showUntil">
                    {field => (
                      <Field
                        data-invalid={!field.state.meta.isValid || undefined}
                        className="w-auto"
                      >
                        <FieldLabel htmlFor="hero-until">끝일</FieldLabel>
                        <DatePicker
                          id="hero-until"
                          value={field.state.value}
                          min={values.showFrom || undefined}
                          onChange={field.handleChange}
                          invalid={!field.state.meta.isValid}
                          className="w-40"
                        />
                        <FieldError errors={field.state.meta.errors} />
                      </Field>
                    )}
                  </form.Field>
                </div>
              )}
            </FieldGroup>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <FieldGroup>
              <form.Field name="kind">
                {field => (
                  <FieldSet>
                    <FieldLegend variant="label">종류</FieldLegend>
                    <RadioGroup
                      value={field.state.value}
                      onValueChange={next => field.handleChange(next as Kind)}
                      className="flex flex-wrap gap-6"
                    >
                      <Field orientation="horizontal">
                        <RadioGroupItem value="PHOTO" id="hero-kind-photo" />
                        <FieldLabel htmlFor="hero-kind-photo" className="font-normal">
                          사진
                        </FieldLabel>
                      </Field>
                      <Field orientation="horizontal">
                        <RadioGroupItem value="YOUTUBE" id="hero-kind-youtube" />
                        <FieldLabel htmlFor="hero-kind-youtube" className="font-normal">
                          유튜브 영상
                        </FieldLabel>
                      </Field>
                    </RadioGroup>
                  </FieldSet>
                )}
              </form.Field>
              <form.Field name="photo">
                {field => (
                  <Field data-invalid={!field.state.meta.isValid || undefined}>
                    <FieldLabel id="hero-photo-label" htmlFor="hero-photo">
                      대표 사진 <RequiredMark />
                    </FieldLabel>
                    <FileListField
                      id="hero-photo"
                      labelId="hero-photo-label"
                      menuKey="home-hero"
                      kinds={['IMAGE']}
                      max={1}
                      itemLabel="번째 사진"
                      variants
                      withAlt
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
              {values.kind === 'YOUTUBE' && (
                <form.Field name="video">
                  {field => (
                    <TextField
                      field={field}
                      id="hero-video"
                      label="유튜브 주소"
                      required
                      max={200}
                    />
                  )}
                </form.Field>
              )}
            </FieldGroup>
          </CardContent>
        </Card>
      </EditWithPreview>

      <FormActions
        submitting={life.submitting}
        canSubmit={canSave}
        cancelHref={cancelHref}
        extra={payload && <PreviewDialog payload={payload} disabled={uploading} />}
      />
    </form>
  );
};
