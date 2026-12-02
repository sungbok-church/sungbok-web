'use client';

import { createNewsVideo, updateNewsVideo } from '@/domains/admin/api/actions/newsVideoActions';
import {
  applyServerErrors,
  DraftNotice,
  serverFieldError,
  TextField,
  zodFormValidator,
} from '@/domains/admin/components/features/AdminForm';
import { DateField } from '@/domains/admin/components/features/DateField';
import { CategoryField } from '@/domains/admin/components/features/CategoryField';
import { ContentFormActions } from '@/domains/admin/components/features/ContentFormActions';
import { PreviewDialog } from '@/domains/admin/components/features/PreviewDialog';
import { useContentFormLifecycle } from '@/domains/admin/hooks/useContentFormLifecycle';
import type { ActionResult } from '@/domains/admin/lib/actionResult';
import { newsVideoFormSchema } from '@/domains/admin/lib/input/newsVideoInput';
import { NEWS_FEEDS, type NewsFeedKey, youtubeImages } from '@/domains/admin/lib/newsFeed';
import { notifyResult } from '@/domains/admin/lib/notify';
import { parseYoutubeVideoId } from '@/shared/lib/youtube';
import { Card, CardContent } from '@/shared/components/ui/card';
import { FieldGroup } from '@/shared/components/ui/field';
import { useForm } from '@tanstack/react-form';
import { useEffect } from 'react';

type Status = 'DRAFT' | 'PUBLISHED';
type Values = {
  title: string;
  categoryId: string;
  date: string;
  /** 유튜브 주소 또는 영상 id */
  video: string;
  description: string;
};

interface Props {
  feed: NewsFeedKey;
  userId: string;
  initial: Values;
  /** 그 메뉴의 분류 선택지 */
  categories: { value: string; label: string }[];
  /** 분류 관리의 등록 권한 — 있으면 분류 칸 옆에서 새 분류를 더한다 */
  canAddCategory: boolean;
  /** dateFrom: 저장된 날짜의 출처 — 'UPLOAD' 면 유튜브에서 옮겨 온 글(미리보기의 «업로드» 표시) */
  editing?: { id: string; updatedAt: string; status: Status; dateFrom?: 'EVENT' | 'UPLOAD' };
  /** 사용자 · 분류 목록을 아직 받지 못했다 — 폼은 바로 쓰고 분류 칸만 비어 있다가 채워진다, 임시 저장은 받은 뒤부터(ADR 0027) */
  pending?: boolean;
  /** 새 글: 서버가 정한 날짜(?date= · 없으면 주일광고 이번 주일 · 성복의 뜰 오늘) — 오면 아직 손대지 않은 날짜 칸에 넣는다 */
  arrivedDate?: string;
}

/**
 * 주일광고 · 성복의 뜰 등록 · 수정(설계 6.10 — 한 장 폼). 제목 · 분류 · 날짜 · 유튜브 영상(주소를 붙여 넣으면 id 로) · 설명.
 * 영상을 넣으면 썸네일이 바로 보인다(맞는 영상인지 확인). 공개하려면 영상이 있어야 한다(서버가 그 칸의 오류로 알린다).
 * 공개는 단추로만(ContentFormActions), Ctrl/⌘+S 는 지금 상태 그대로 저장한다. 한 줄 칸이 여럿이라 칸에서 Enter 로는 제출되지 않는다
 * (HTML — 제출 단추가 없고 한 줄 칸이 둘 이상이면 브라우저가 제출하지 않는다). 쓰던 내용은 임시 보관한다.
 */
export const NewsVideoForm = ({
  feed,
  userId,
  initial,
  categories,
  canAddCategory,
  editing,
  pending = false,
  arrivedDate,
}: Props) => {
  const list = NEWS_FEEDS[feed].adminPath;
  const current: Status = editing?.status ?? 'DRAFT';

  const form = useForm({
    defaultValues: initial,
    onSubmitMeta: { status: current } as { status: Status },
    validators: { onSubmit: zodFormValidator(newsVideoFormSchema) },
    onSubmit: async ({ value, meta }) => notifyResult(await save(value, meta.status)),
  });

  const save = async (value: Values, status: Status): Promise<ActionResult<unknown>> => {
    const result = editing
      ? await updateNewsVideo({
          ...value,
          feed,
          status,
          id: editing.id,
          updatedAt: editing.updatedAt,
        })
      : await createNewsVideo({ ...value, feed, status });
    if (!result.ok) {
      applyServerErrors(result, serverFieldError(form));
      return result;
    }
    const id = editing?.id ?? (result.data as { id: string } | undefined)?.id;
    life.finish(value, id ? `${list}/${id}` : list);
    return result;
  };

  // 분류가 하나뿐이면(주일광고) 골라 둔다(아래 효과)
  const onlyCategory = !editing && categories.length === 1 ? categories[0].value : '';
  // 저장 흐름(두 번 보내기 막기 · 오류 뒤 다시 내기 · 나가기 확인 · 임시 보관 · Ctrl/⌘+S) — useContentFormLifecycle.
  // 수정 화면은 «내가 바꾼 칸» 만 보관한다(그사이 다른 사람이 저장한 칸을 «불러오기» 가 덮지 않게).
  // 단추 밖의 저장(Enter · Ctrl/⌘+S)도 단추와 같은 조건 — 공개된 글은 바뀐 것이 있을 때만
  const now = form.state.values;
  const life = useContentFormLifecycle<Values>({
    form,
    userId,
    formKey: `${feed}:${editing?.id ?? 'new'}`,
    editing: !!editing,
    // 서버 값(날짜 · 하나뿐인 분류)을 채운 뒤에 켠다 — 그 전에 켜면 채우는 값이 «고친 것» 이 되어 옛 보관을 덮어쓴다
    draftEnabled: !pending && now.date !== '' && (!onlyCategory || now.categoryId !== ''),
    requireChange: current === 'PUBLISHED',
  });
  const { values, canSave, submitAs, saveAsIs, draft } = life;

  // 새 글: 서버에서 온 값을 아직 손대지 않은 칸에 넣는다 — 사람이 고친 것으로 치지 않는다(나갈 때 경고가 뜨지 않게).
  useEffect(() => {
    if (onlyCategory && !form.state.values.categoryId)
      form.setFieldValue('categoryId', onlyCategory, { dontUpdateMeta: true });
  }, [onlyCategory, form]);
  useEffect(() => {
    if (arrivedDate && !form.getFieldMeta('date')?.isDirty)
      form.setFieldValue('date', arrivedDate, { dontUpdateMeta: true });
  }, [arrivedDate, form]);

  const videoId = parseYoutubeVideoId(values.video) ?? null;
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
      <Card>
        <CardContent>
          <FieldGroup>
            {draft.available && (
              <DraftNotice onDiscard={draft.discard} onRestore={() => draft.restore()} />
            )}
            <form.Field name="title">
              {field => <TextField field={field} id="news-title" label="제목" required max={200} />}
            </form.Field>
            <div className="grid gap-6 sm:grid-cols-2">
              <form.Field name="categoryId">
                {field => (
                  <CategoryField
                    id="news-category"
                    groupKey={NEWS_FEEDS[feed].categoryGroup}
                    options={categories}
                    value={field.state.value}
                    onChange={next => field.handleChange(next)}
                    canAdd={canAddCategory}
                    errors={field.state.meta.errors}
                  />
                )}
              </form.Field>
              <form.Field name="date">
                {field => (
                  <DateField
                    field={field}
                    id="news-date"
                    label="날짜"
                    required
                    className="max-w-64"
                  />
                )}
              </form.Field>
            </div>
            <form.Field name="video">
              {field => (
                <TextField
                  field={field}
                  id="news-video"
                  label="유튜브 영상"
                  inputMode="url"
                  placeholder="https://youtu.be/…"
                  maxLength={500}
                />
              )}
            </form.Field>
            {videoId && (
              // eslint-disable-next-line @next/next/no-img-element -- 유튜브가 주는 썸네일 그대로(next/image 변환기를 쓰지 않는다, ADR 0013)
              <img
                src={youtubeImages(videoId, false).thumbnail}
                alt=""
                width={480}
                height={360}
                className="bg-muted aspect-video w-full max-w-xs rounded-md border object-cover"
              />
            )}
            <form.Field name="description">
              {field => (
                <TextField field={field} id="news-description" label="설명" max={5000} multiline />
              )}
            </form.Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <ContentFormActions
        current={current}
        submitting={life.submitting}
        canSave={canSave}
        busy={false}
        cancelHref={editing ? `${list}/${editing.id}` : list}
        preview={
          <PreviewDialog
            payload={{
              menu: feed,
              values: {
                title: values.title,
                categoryLabel,
                date: values.date,
                videoId,
                description: values.description,
                // 서버와 같은 규칙 — 날짜를 고치면 행사 날짜가 된다(newsVideoActions)
                dateFromUpload: editing?.dateFrom === 'UPLOAD' && values.date === initial.date,
              },
            }}
            disabled={!videoId}
          />
        }
        onSubmitAs={submitAs}
        onUnpublish={() => save(form.state.values, 'DRAFT')}
      />
    </form>
  );
};
