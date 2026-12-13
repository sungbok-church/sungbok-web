'use client';

import { createResource, updateResource } from '@/domains/admin/api/actions/resourceActions';
import {
  applyServerErrors,
  DraftNotice,
  RequiredMark,
  serverFieldError,
  TextField,
  zodFormValidator,
} from '@/domains/admin/components/features/AdminForm';
import { DateField } from '@/domains/admin/components/features/DateField';
import { CategoryField } from '@/domains/admin/components/features/CategoryField';
import { ContentFormActions } from '@/domains/admin/components/features/ContentFormActions';
import {
  FileListField,
  type FileUploader,
} from '@/domains/admin/components/features/FileListField';
import { renderPdfPages } from '@/domains/admin/components/features/PdfPages/renderPdfPages';
import { EditWithPreview } from '@/domains/admin/components/features/EditWithPreview';
import { PreviewDialog } from '@/domains/admin/components/features/PreviewDialog';
import { useContentFormLifecycle } from '@/domains/admin/hooks/useContentFormLifecycle';
import type { ActionResult } from '@/domains/admin/lib/actionResult';
import type { FileItem } from '@/domains/admin/lib/input/fileInput';
import type { PreviewPayload, PreviewSpot } from '@/domains/admin/lib/preview';
import { spotTable } from '@/domains/admin/lib/previewSpot';
import { MAX_RESOURCE_PAGES, resourceFormSchema } from '@/domains/admin/lib/input/resourceInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import {
  RESOURCE_SECTION_KEYS,
  type ResourceSectionKey,
  SECTION_CONFIG,
} from '@/domains/admin/lib/resourceSection';
import { parseYoutubeVideoId } from '@/shared/lib/youtube';
import { Card, CardContent, CardHeader } from '@/shared/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/shared/components/ui/field';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { Spinner } from '@/shared/components/ui/spinner';
import { useForm } from '@tanstack/react-form';
import { useEffect, useRef, useState } from 'react';
import { tabForErrors, tabForServerError } from '@/domains/admin/lib/errorTab';

type Status = 'DRAFT' | 'PUBLISHED';
type Option = { value: string; label: string };
type Values = {
  section: ResourceSectionKey;
  seriesId: string;
  episode: string;
  title: string;
  date: string;
  year: string;
  passage: string;
  file: FileItem[];
  pages: FileItem[];
  /** 설교 영상 — 유튜브 주소나 id, 줄로 나눈다 */
  videos: string;
};

interface Props {
  userId: string;
  initial: Values;
  /** 분류마다 묶음 선택지 */
  seriesBySection: Record<ResourceSectionKey, Option[]>;
  canAddSeries: boolean;
  editing?: { id: string; updatedAt: string; status: Status };
  /**
   * 사용자 · 묶음 목록을 아직 받지 못했다 — 폼은 미리 만든 틀에 들어가 누르는 즉시 보이고 바로 쓸 수 있다(ADR 0027).
   * 묶음 칸만 비어 있다가 채워지고, 임시 저장은 받은 뒤부터(사용자마다 칸이 다르다)
   */
  pending?: boolean;
}

const LIST = '/admin/resources';
const SECTION_ITEMS = RESOURCE_SECTION_KEYS.map(k => ({
  value: k,
  label: SECTION_CONFIG[k].label,
}));

type Tab = 'basic' | 'file' | 'video';
/** 미리보기에 표시할 자리 — 탭마다(머리 · 본문 · 영상 단추), 칸마다 */
const TAB_SPOT: Record<Tab, PreviewSpot> = {
  basic: { name: 'head', label: '기본' },
  file: { name: 'body', label: '파일' },
  video: { name: 'links', label: '설교 영상' },
};
const spotOf = spotTable({
  'resource-section': { name: 'group', label: '분류' },
  'resource-series': { name: 'group', label: '묶음' },
  'resource-episode': { name: 'group', label: '회차' },
  'resource-title': { name: 'title', label: '제목' },
  'resource-date': { name: 'meta', label: '날짜' },
  'resource-year': { name: 'meta', label: '연도' },
  'resource-passage': { name: 'meta', label: '본문' },
  'resource-file': { name: 'body', label: '원본' },
  'resource-pages': { name: 'body', label: '쪽 그림' },
  'resource-videos': { name: 'links', label: '설교 영상' },
});
const asTab = (t: unknown): Tab => (t === 'file' || t === 'video' ? t : 'basic');
/** 칸의 첫 마디 → 탭(저장을 눌렀는데 오류가 다른 탭에 있으면 그 탭을 연다 — lib/errorTab) */
const tabOfField = (name: string): Tab => {
  return name === 'file' || name === 'pages' ? 'file' : name === 'videos' ? 'video' : 'basic';
};

/**
 * 설교 시트지 등록 · 수정(설계 6.10 — 한 장 폼). 분류 · 묶음(그 자리에서 새 묶음) · 회차 · 제목 · 날짜(모르면 연도) · 본문 ·
 * 원본(PDF · 한글 파일 하나) · 쪽 그림 · 설교 영상. 원본에 PDF 를 고르면 브라우저가 쪽마다 그림을 만들어 쪽 그림 칸에 올린다
 * (있던 쪽 그림은 바꾼다 — 원본이 바뀌었으니). 저장 규칙은 주보와 같다(공개는 단추로만, 올리는 · 만드는 중에는 저장을 막는다).
 */
export const ResourceForm = ({
  userId,
  initial,
  seriesBySection,
  canAddSeries,
  editing,
  pending = false,
}: Props) => {
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadingPages, setUploadingPages] = useState(false);
  // PDF 쪽 그림 만들기 — 만든 쪽 수 / 전체
  const [rendering, setRendering] = useState<{ done: number; total: number } | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('basic');
  const pagesUploader = useRef<FileUploader>(null);
  // 쪽 그림 만들기의 차례 — 다른 PDF 를 고르면 늘린다. 늦게 끝난 옛 작업의 결과 · 진행 표시는 버린다
  const renderGen = useRef(0);
  // 만든 쪽 그림 — 쪽 그림 칸에 넘기기 전. 칸의 손잡이(pagesUploader)는 화면이 숨겨진 동안(다른 화면 — Next 의 Activity) 비어
  // 있어, 그사이 다 만든 쪽 그림을 바로 넘기면 말없이 사라졌다(2026-12-12). 칸이 있을 때 넘긴다(아래 effect — 다시 보이면 돈다)
  const [madePages, setMadePages] = useState<File[] | null>(null);
  const busy = uploadingFile || uploadingPages || rendering !== null || madePages !== null;
  const current: Status = editing?.status ?? 'DRAFT';

  const form = useForm({
    defaultValues: initial,
    onSubmitMeta: { status: current } as { status: Status },
    validators: {
      onSubmit: ({ value }) => {
        const result = zodFormValidator(resourceFormSchema)({ value });
        // 오류가 지금 탭에 없으면 첫 오류가 있는 탭을 연다(보이지 않는 칸의 오류로 저장이 막힌 채 남지 않게)
        const open = tabForErrors(Object.keys(result?.fields ?? {}), tab, tabOfField);
        if (open) setTab(open);
        return result;
      },
    },
    onSubmit: async ({ value, meta }) => notifyResult(await save(value, meta.status)),
  });

  const save = async (value: Values, status: Status): Promise<ActionResult<unknown>> => {
    const result = editing
      ? await updateResource({ ...value, status, id: editing.id, updatedAt: editing.updatedAt })
      : await createResource({ ...value, status });
    if (!result.ok) {
      applyServerErrors(result, serverFieldError(form));
      // 서버가 돌려준 칸 오류가 숨은 탭에 있으면 그 탭을 연다
      const open = tabForServerError(result, tabOfField);
      if (open) setTab(open);
      return result;
    }
    const id = editing?.id ?? (result.data as { id: string } | undefined)?.id;
    life.finish(value, id ? `${LIST}/${id}` : LIST);
    return result;
  };

  /** 만들던 쪽 그림을 버린다 — 원본을 빼거나 다른 파일로 바꾸면 옛 PDF 의 쪽 그림이 나중에 끼어들지 않게 */
  const stopPages = () => {
    ++renderGen.current;
    setRendering(null);
    setRenderError(null);
    setMadePages(null);
  };

  useEffect(() => {
    if (!madePages || !pagesUploader.current) return;
    pagesUploader.current.replace(madePages);
    setMadePages(null);
  }, [madePages]);

  /** 원본에 PDF 를 고르면 쪽 그림을 만들어 쪽 그림 칸에 바꿔 올린다(원본이 바뀌었으니 있던 쪽 그림은 비운다) */
  const makePages = async (picked: File[]) => {
    stopPages();
    const pdf = picked.find(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
    if (!pdf) return;
    const g = renderGen.current;
    setRenderError(null);
    setRendering({ done: 0, total: 0 });
    try {
      const pages = await renderPdfPages(pdf, {
        maxPages: MAX_RESOURCE_PAGES,
        onProgress: (done, total) => {
          if (g === renderGen.current) setRendering({ done, total });
        },
      });
      if (g === renderGen.current) setMadePages(pages);
    } catch {
      if (g === renderGen.current)
        setRenderError('PDF 의 쪽 그림을 만들지 못했습니다. 쪽 그림을 따로 올려 주세요.');
    } finally {
      if (g === renderGen.current) setRendering(null);
    }
  };

  const onlySeries =
    !editing && seriesBySection.SUNDAY.length === 1 ? seriesBySection.SUNDAY[0].value : '';
  // 저장 흐름(두 번 보내기 막기 · 오류 뒤 다시 내기 · 나가기 확인 · 임시 보관 · Ctrl/⌘+S) — useContentFormLifecycle.
  // 수정 화면은 «내가 바꾼 칸» 만 보관한다(그사이 다른 사람이 저장한 칸을 «불러오기» 가 덮지 않게).
  // 단추 밖의 저장(Enter · Ctrl/⌘+S)은 단추와 같은 조건 — 올리는 · 만드는 중이 아니고, 공개된 글은 바뀐 것이 있을 때만
  const now = form.state.values;
  const life = useContentFormLifecycle<Values>({
    form,
    userId,
    formKey: `resources:${editing?.id ?? 'new'}`,
    editing: !!editing,
    // 하나뿐인 묶음을 채운 뒤에 켠다 — 그 전에 켜면 채우는 값이 «고친 것» 이 되어 옛 보관을 덮어쓴다(useFormDraft 의 보류)
    draftEnabled: !pending && (!onlySeries || now.section !== 'SUNDAY' || now.seriesId !== ''),
    busy,
    requireChange: current === 'PUBLISHED',
  });
  const { values, canSave, submitAs, saveAsIs, draft } = life;

  // 새 글: 묶음 목록이 도착했을 때 묶음이 하나뿐이면 골라 둔다 — 사람이 고친 것으로 치지 않는다(나갈 때 경고가 뜨지 않게)
  useEffect(() => {
    if (onlySeries && form.state.values.section === 'SUNDAY' && !form.state.values.seriesId)
      form.setFieldValue('seriesId', onlySeries, { dontUpdateMeta: true });
  }, [onlySeries, form]);

  const seriesOptions = seriesBySection[values.section] ?? [];
  const seriesLabel = seriesOptions.find(o => o.value === values.seriesId)?.label ?? '';
  const videoIds = [
    ...new Set(
      values.videos
        .split(/\s+/)
        .map(v => parseYoutubeVideoId(v))
        .filter((v): v is string => Boolean(v))
    ),
  ];

  // 지금 값 그대로의 공개 시트지 화면 — 왼쪽 미리보기와 [미리보기] 창이 같은 값을 쓴다
  const payload: PreviewPayload = {
    menu: 'resources',
    values: {
      section: values.section,
      seriesLabel,
      episode: values.episode,
      title: values.title,
      date: values.date,
      year: values.year,
      passage: values.passage,
      file: values.file,
      pages: values.pages,
      videoIds,
    },
  };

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
        payload={payload}
        title="시트지 미리보기"
        spot={TAB_SPOT[tab]}
        tabKey={tab}
        spotOf={spotOf}
      >
        <Card>
          <Tabs value={tab} onValueChange={t => setTab(asTab(t))}>
            <CardHeader>
              <TabsList className="w-full">
                <TabsTrigger value="basic">기본</TabsTrigger>
                <TabsTrigger value="file">파일</TabsTrigger>
                <TabsTrigger value="video">설교 영상</TabsTrigger>
              </TabsList>
            </CardHeader>
            <CardContent>
              {/* 탭을 옮겨도 칸이 남아 있게(keepMounted) — 고치던 값 · 올리는 중인 파일 · 쪽 그림 만들기가 끊기지 않게 */}
              <TabsContent value="basic" keepMounted>
                <FieldGroup>
                  <div className="flex flex-col gap-6">
                    <form.Field name="section">
                      {field => (
                        <Field>
                          <FieldLabel htmlFor="resource-section">
                            분류 <RequiredMark />
                          </FieldLabel>
                          <Select
                            items={SECTION_ITEMS}
                            value={field.state.value}
                            onValueChange={next => {
                              field.handleChange(String(next) as ResourceSectionKey);
                              // 분류가 바뀌면 묶음 목록이 다르다
                              form.setFieldValue('seriesId', '');
                            }}
                          >
                            <SelectTrigger id="resource-section" className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false} align="start">
                              <SelectGroup>
                                {SECTION_ITEMS.map(s => (
                                  <SelectItem key={s.value} value={s.value}>
                                    {s.label}
                                  </SelectItem>
                                ))}
                              </SelectGroup>
                            </SelectContent>
                          </Select>
                        </Field>
                      )}
                    </form.Field>
                    <form.Field name="seriesId">
                      {field => (
                        <CategoryField
                          id="resource-series"
                          fieldLabel="묶음"
                          groupKey={SECTION_CONFIG[values.section].group}
                          options={seriesOptions}
                          value={field.state.value}
                          onChange={next => field.handleChange(next)}
                          canAdd={canAddSeries}
                          errors={field.state.meta.errors}
                        />
                      )}
                    </form.Field>
                  </div>
                  <div className="grid gap-6 sm:grid-cols-[8rem_1fr]">
                    <form.Field name="episode">
                      {field => (
                        <TextField
                          field={field}
                          id="resource-episode"
                          label="회차"
                          inputMode="numeric"
                          maxLength={4}
                        />
                      )}
                    </form.Field>
                    <form.Field name="title">
                      {field => (
                        <TextField
                          field={field}
                          id="resource-title"
                          label="제목"
                          required
                          max={200}
                        />
                      )}
                    </form.Field>
                  </div>
                  {/* 날짜 단추(«2026년 12월 6일 (일)»)가 좁은 패널에서 넘치지 않게 연도 칸은 네 자리 폭만 */}
                  <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-6">
                    <form.Field name="date">
                      {field => <DateField field={field} id="resource-date" label="날짜" />}
                    </form.Field>
                    <form.Field name="year">
                      {field => (
                        <TextField
                          field={field}
                          id="resource-year"
                          label="연도"
                          inputMode="numeric"
                          maxLength={4}
                          disabled={Boolean(values.date)}
                        />
                      )}
                    </form.Field>
                  </div>
                  <form.Field name="passage">
                    {field => (
                      <TextField field={field} id="resource-passage" label="본문" max={100} />
                    )}
                  </form.Field>
                </FieldGroup>
              </TabsContent>
              <TabsContent value="file" keepMounted>
                <FieldGroup>
                  <form.Field name="file">
                    {field => (
                      <Field data-invalid={!field.state.meta.isValid || undefined}>
                        <FieldLabel id="resource-file-label" htmlFor="resource-file">
                          원본
                        </FieldLabel>
                        <FileListField
                          id="resource-file"
                          labelId="resource-file-label"
                          menuKey="resources"
                          kinds={['PDF', 'HWP']}
                          max={1}
                          unit="개"
                          itemLabel="번째 원본"
                          value={field.state.value}
                          onChange={next => {
                            if (next.length === 0) stopPages();
                            field.handleChange(next);
                          }}
                          onBusyChange={setUploadingFile}
                          disabled={life.submitting}
                          onPicked={files => void makePages(files)}
                          invalid={!field.state.meta.isValid}
                        />
                        <FieldError errors={field.state.meta.errors} />
                      </Field>
                    )}
                  </form.Field>
                  <form.Field name="pages">
                    {field => (
                      <Field data-invalid={!field.state.meta.isValid || undefined}>
                        <FieldLabel id="resource-pages-label" htmlFor="resource-pages">
                          쪽 그림
                        </FieldLabel>
                        {/* 낭독기 알림 자리는 늘 그려 두고(숨김 · 빈 채로라도) 시작만 알린다 — 쪽마다 바뀌는 수는 읽지 않는다 */}
                        <p aria-live="polite" className="sr-only">
                          {rendering ? '쪽 그림 만드는 중' : ''}
                        </p>
                        {rendering && (
                          <p
                            aria-hidden
                            className="text-muted-foreground m-0 flex items-center gap-2 text-sm"
                          >
                            <Spinner />쪽 그림 만드는 중
                            {rendering.total > 0 && ` ${rendering.done} / ${rendering.total}`}
                          </p>
                        )}
                        {renderError && <FieldError>{renderError}</FieldError>}
                        <FileListField
                          id="resource-pages"
                          labelId="resource-pages-label"
                          menuKey="resources"
                          kinds={['IMAGE']}
                          max={MAX_RESOURCE_PAGES}
                          value={field.state.value}
                          onChange={next => field.handleChange(next)}
                          onBusyChange={setUploadingPages}
                          disabled={life.submitting}
                          uploaderRef={pagesUploader}
                          invalid={!field.state.meta.isValid}
                          // 확대해서 읽는 쪽 그림 — 큰 원본(«크게 보기») + 폭별 파일(페이지의 문서 칸)
                          variants
                          zoomable
                        />
                        <FieldError errors={field.state.meta.errors} />
                      </Field>
                    )}
                  </form.Field>
                </FieldGroup>
              </TabsContent>
              <TabsContent value="video" keepMounted>
                <FieldGroup>
                  <form.Field name="videos">
                    {field => (
                      <TextField
                        field={field}
                        id="resource-videos"
                        label="설교 영상"
                        multiline
                        placeholder="유튜브 주소(한 줄에 하나)"
                      />
                    )}
                  </form.Field>
                </FieldGroup>
              </TabsContent>
            </CardContent>
          </Tabs>
        </Card>
      </EditWithPreview>

      <ContentFormActions
        current={current}
        submitting={life.submitting}
        canSave={canSave}
        busy={busy}
        cancelHref={editing ? `${LIST}/${editing.id}` : LIST}
        preview={<PreviewDialog payload={payload} disabled={busy} />}
        onSubmitAs={submitAs}
        onUnpublish={() => save(form.state.values, 'DRAFT')}
      />
    </form>
  );
};
