'use client';

import { changedFields } from '@/domains/admin/lib/draftChanges';
import { createHomeHero, saveHomeHero } from '@/domains/admin/api/actions/homeHeroActions';
import { DatePicker } from '@/domains/admin/components/features/DateField';
import {
  applyServerErrors,
  clearAllSubmitErrors,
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
import {
  useFormDraft,
  useSaveShortcut,
  useUnsavedGuard,
} from '@/domains/admin/hooks/useFormGuards';
import type { FileItem } from '@/domains/admin/lib/input/fileInput';
import { homeHeroSaveSchema } from '@/domains/admin/lib/input/homeHeroInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import type { PreviewPayload } from '@/domains/admin/lib/preview';
import { youtubeImages } from '@/domains/admin/lib/newsFeed';
import { parseYoutubeVideoId } from '@/domains/resources/api/resourceInput';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { Alert, AlertDescription } from '@/shared/components/ui/alert';
import { Card, CardContent, CardHeader } from '@/shared/components/ui/card';
import { InfoIcon } from 'lucide-react';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { useAdminNavigate } from '@/domains/admin/hooks/useAdminNavigate';
import { useForm, useStore } from '@tanstack/react-form';
import { useRef, useState } from 'react';

type Kind = 'PHOTO' | 'YOUTUBE';
type Values = {
  name: string;
  periodOn: boolean;
  showFrom: string;
  showUntil: string;
  kind: Kind;
  photo: FileItem[];
  video: string;
  youthVideo: string;
  youthEyebrow: string;
  youthTitle: string;
  youthChannelOn: boolean;
  youthChannelLabel: string;
  youthChannelHref: string;
};

/** 고친 값이 들어 있는 칸이 어느 탭인지(저장을 눌렀는데 오류가 다른 탭에 있으면 그 탭을 연다) */
const TAB_OF: Record<string, 'hero' | 'lp'> = {
  kind: 'hero',
  photo: 'hero',
  video: 'hero',
  youthVideo: 'lp',
  youthEyebrow: 'lp',
  youthTitle: 'lp',
  youthChannelLabel: 'lp',
  youthChannelHref: 'lp',
};

const formSchema = homeHeroSaveSchema;

/**
 * 홈 히어로 설정(설계 6.12, C안 2026-12-01) — 왼쪽은 고치는 값 그대로의 공개 홈 — 고르는 탭의 것만(«첫 화면» 은 히어로, «LP 영상» 은 LP 턴테이블), 오른쪽 패널의
 * 두 탭: «첫 화면»(종류 · 대표 사진 — 대체 텍스트 · 폭별 파일 · 유튜브 주소)과 «LP 영상»(유튜브 주소 — 썸네일이 바로 보인다 ·
 * 위 글자 · 채널 칩). 설정이라 저장하면 바로 공개된다. [미리보기] 는 화면 전체 창(PC · 태블릿 · 휴대폰).
 */
export const HomeHeroForm = ({
  userId,
  heroId,
  isDefault,
  updatedAt,
  initial,
  cancelHref,
  baseEditHref,
}: {
  userId: string;
  /** 고치는 모습 — 새로 만들면 null */
  heroId: string | null;
  /** «기본» 모습 — 늘 보이므로 기간이 없다 */
  isDefault: boolean;
  updatedAt: string;
  initial: Values;
  cancelHref: string;
  /** «기본» 모습의 고치기 주소 — LP 는 거기서 고친다(«기본» 이 아닐 때 안내에 링크) */
  baseEditHref?: string;
}) => {
  const [uploading, setUploading] = useState(false);
  const done = useRef(false);
  const [saved, setSaved] = useState(false);
  const [tab, setTab] = useState<'hero' | 'lp'>('hero');
  const navigate = useAdminNavigate();
  const form = useForm({
    defaultValues: initial,
    validators: {
      onSubmit: ({ value }) => {
        const result = zodFormValidator(formSchema)({ value: { ...value, updatedAt } });
        // 오류가 지금 탭에 없으면 첫 오류가 있는 탭을 연다(보이지 않는 칸의 오류로 저장이 막힌 채 남지 않게)
        const names = Object.keys(result?.fields ?? {});
        // (이름 · 기간은 탭 밖 — 늘 보인다)
        if (names.length > 0 && !names.some(n => !TAB_OF[n] || TAB_OF[n] === tab))
          setTab(TAB_OF[names[0]] ?? 'hero');
        return result;
      },
    },
    onSubmit: async ({ value }) => {
      const result = heroId
        ? await saveHomeHero(heroId, { ...value, updatedAt })
        : await createHomeHero({ ...value, updatedAt: '' });
      if (!result.ok) {
        applyServerErrors(result, serverFieldError(form));
        // 서버가 돌려준 칸 오류가 숨은 탭에 있으면 그 탭을 연다
        const first = Object.keys(result.error.fields ?? {})[0];
        if (first) setTab(TAB_OF[first.split(/[.[]/)[0]] ?? 'hero');
      } else {
        draft.clear();
        form.reset(value);
        // 화면이 새 수정 시각으로 다시 그려질 때까지 다시 보내지 않는다
        done.current = true;
        setSaved(true);
        // 저장하면 그 모습의 보기 화면으로(2026-12-01 사용자 — 보기 → [수정] → 저장 → 보기)
        const id = heroId ?? (result.data && 'id' in result.data ? result.data.id : null);
        navigate(id ? `/admin/home-hero/${id}` : '/admin/home-hero');
      }
      notifyResult(result);
    },
  });
  const values = useStore(form.store, s => s.values);
  const dirty = useStore(form.store, s => s.isDirty);
  const submitting = useStore(form.store, s => s.isSubmitting);
  // 수정 화면은 «내가 바꾼 칸» 만 보관한다(draftChanges, 사용자 · 그룹 폼과 같다) — 화면 전체를 담으면 «불러오기» 가 그사이
  // 다른 사람이 저장한 칸까지 옛 값으로 되돌린다(저장 때 보내는 판은 지금 연 화면의 것이라 «충돌» 로도 걸러지지 않는다)
  const [seen] = useState(initial);
  const draft = useFormDraft<Partial<Values>>({
    userId,
    formKey: `home-hero:${heroId ?? 'new'}`,
    values: heroId ? changedFields(seen, values) : values,
    dirty,
    enabled: true,
  });
  useUnsavedGuard(dirty || uploading);
  const canSave = !uploading && dirty;
  const saveAsIs = () => {
    if (!canSave || form.state.isSubmitting || done.current) return;
    clearAllSubmitErrors(form);
    void form.handleSubmit();
  };
  useSaveShortcut(saveAsIs);

  // 지금 값 그대로의 홈 — 왼쪽 미리보기와 [미리보기] 창이 같은 값을 쓴다(대표 사진이 없으면 그릴 수 없다)
  const payload: PreviewPayload | null =
    values.photo.length > 0
      ? {
          menu: 'home-hero',
          values: {
            kind: values.kind,
            photo: values.photo[0],
            video: values.video,
            youthVideo: values.youthVideo,
            youthEyebrow: values.youthEyebrow,
            youthTitle: values.youthTitle,
            // 공개 화면처럼 글자 · 주소가 둘 다 있을 때만 칩을 그린다
            youthChannel:
              values.youthChannelOn &&
              values.youthChannelLabel.trim() &&
              values.youthChannelHref.trim()
                ? { label: values.youthChannelLabel.trim(), href: values.youthChannelHref.trim() }
                : null,
          },
        }
      : null;
  const youthId = parseYoutubeVideoId(values.youthVideo) ?? null;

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
              for (const k of [
                'youthVideo',
                'youthEyebrow',
                'youthTitle',
                'youthChannelLabel',
                'youthChannelHref',
              ] as const)
                if (typeof saved[k] === 'string') form.setFieldValue(k, saved[k]);
              if (typeof saved.youthChannelOn === 'boolean')
                form.setFieldValue('youthChannelOn', saved.youthChannelOn);
            })
          }
        />
      )}
      <EditWithPreview
        payload={payload}
        empty="대표 사진을 올리면 홈 화면이 여기에 보입니다."
        title="홈 미리보기"
        target={tab === 'lp' ? 'lp' : 'top'}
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
                        disabled={submitting}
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
          <Tabs value={tab} onValueChange={t => setTab(t === 'lp' ? 'lp' : 'hero')}>
            <CardHeader>
              <TabsList className="w-full">
                <TabsTrigger value="hero">첫 화면</TabsTrigger>
                <TabsTrigger value="lp">LP 영상</TabsTrigger>
              </TabsList>
            </CardHeader>
            <CardContent>
              {/* 탭을 옮겨도 칸이 남아 있게(keepMounted) — 고치던 값 · 올리는 중인 사진이 사라지지 않게 */}
              <TabsContent value="hero" keepMounted>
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
                          disabled={submitting}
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
              </TabsContent>
              <TabsContent value="lp" keepMounted>
                {/* LP 영상(홈 턴테이블)은 사이트에 하나 — «기본» 모습에서 고친다(2026-12-01 리뷰). 칸은 숨기고 값은 그대로 보낸다 */}
                {!isDefault && (
                  <Alert>
                    <InfoIcon aria-hidden />
                    <AlertDescription>
                      LP 영상은 모든 히어로가 함께 씁니다. «기본» 히어로에서 고쳐 주세요.
                      {baseEditHref && (
                        <>
                          {' '}
                          <Link href={baseEditHref} className="underline underline-offset-4">
                            기본 히어로 고치기
                          </Link>
                        </>
                      )}
                    </AlertDescription>
                  </Alert>
                )}
                <FieldGroup hidden={!isDefault}>
                  <form.Field name="youthVideo">
                    {field => (
                      <TextField
                        field={field}
                        id="hero-youth-video"
                        label="유튜브 주소"
                        required
                        max={200}
                      />
                    )}
                  </form.Field>
                  {youthId && (
                    // eslint-disable-next-line @next/next/no-img-element -- 유튜브가 주는 썸네일 그대로(ADR 0013)
                    <img
                      src={youtubeImages(youthId, false).thumbnail}
                      alt="고른 LP 영상 썸네일"
                      width={480}
                      height={360}
                      className="bg-muted aspect-video w-full rounded-md border object-cover"
                    />
                  )}
                  <form.Field name="youthEyebrow">
                    {field => (
                      <TextField field={field} id="hero-youth-eyebrow" label="윗줄" max={60} />
                    )}
                  </form.Field>
                  <form.Field name="youthTitle">
                    {field => (
                      <TextField
                        field={field}
                        id="hero-youth-title"
                        label="제목"
                        required
                        max={40}
                      />
                    )}
                  </form.Field>
                  <form.Field name="youthChannelOn">
                    {field => (
                      <Field orientation="horizontal">
                        <Switch
                          id="hero-youth-channel"
                          checked={field.state.value}
                          onCheckedChange={next => field.handleChange(next)}
                        />
                        <FieldLabel htmlFor="hero-youth-channel">채널 칩 보이기</FieldLabel>
                      </Field>
                    )}
                  </form.Field>
                  {values.youthChannelOn && (
                    <>
                      <form.Field name="youthChannelLabel">
                        {field => (
                          <TextField
                            field={field}
                            id="hero-youth-channel-label"
                            label="채널 칩 글자"
                            required
                            max={40}
                          />
                        )}
                      </form.Field>
                      <form.Field name="youthChannelHref">
                        {field => (
                          <TextField
                            field={field}
                            id="hero-youth-channel-href"
                            label="채널 주소"
                            required
                            max={300}
                            inputMode="url"
                            placeholder="https://www.youtube.com/@…"
                          />
                        )}
                      </form.Field>
                    </>
                  )}
                </FieldGroup>
              </TabsContent>
            </CardContent>
          </Tabs>
        </Card>
      </EditWithPreview>

      <FormActions
        submitting={submitting || saved}
        canSubmit={canSave}
        cancelHref={cancelHref}
        extra={payload && <PreviewDialog payload={payload} disabled={uploading} />}
      />
    </form>
  );
};
