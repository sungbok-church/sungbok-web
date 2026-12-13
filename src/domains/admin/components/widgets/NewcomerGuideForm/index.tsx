'use client';

import { saveNewcomerGuide } from '@/domains/admin/api/actions/newcomerGuideActions';
import {
  applyServerErrors,
  DraftNotice,
  FormActions,
  serverFieldError,
  TextField,
  zodFormValidator,
} from '@/domains/admin/components/features/AdminForm';
import { EditWithPreview } from '@/domains/admin/components/features/EditWithPreview';
import { FileListField } from '@/domains/admin/components/features/FileListField';
import { PreviewDialog } from '@/domains/admin/components/features/PreviewDialog';
import { RowList } from '@/domains/admin/components/features/RowList';
import { useContentFormLifecycle } from '@/domains/admin/hooks/useContentFormLifecycle';
import { tabForErrors, tabForServerError } from '@/domains/admin/lib/errorTab';
import type { FileItem } from '@/domains/admin/lib/input/fileInput';
import {
  MAX_GUIDE_ROWS,
  newcomerGuideSaveSchema,
} from '@/domains/admin/lib/input/newcomerGuideInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import type { PreviewPayload, PreviewSpot, PreviewTarget } from '@/domains/admin/lib/preview';
import { spotTable } from '@/domains/admin/lib/previewSpot';
import { weekLabel } from '@/domains/home/api/newcomerGuide';
import { Card, CardContent, CardHeader } from '@/shared/components/ui/card';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/shared/components/ui/field';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { useForm, useStore } from '@tanstack/react-form';
import { useState } from 'react';

type GuideRow = { key: string; title: string; desc: string };

type NewcomerGuideValues = {
  bg: FileItem[];
  eyebrow: string;
  heading: string;
  lead: string;
  steps: GuideRow[];
  weeks: GuideRow[];
};

type Tab = 'intro' | 'steps' | 'course';
const TABS: readonly Tab[] = ['intro', 'steps', 'course'];
const asTab = (t: unknown): Tab => (TABS.includes(t as Tab) ? (t as Tab) : 'intro');
/** 탭마다 미리보기가 갈 자리 — 소개는 홈 섹션(맨 위), 절차 · 과정은 창의 그 목록 */
const TAB_TARGET: Record<Tab, PreviewTarget> = { intro: 'top', steps: 'steps', course: 'course' };
/** 칸의 첫 마디 → 탭(저장을 눌렀는데 오류가 다른 탭에 있으면 그 탭을 연다) */
const tabOfField = (name: string): Tab =>
  name === 'steps' ? 'steps' : name === 'weeks' ? 'course' : 'intro';

const formSchema = newcomerGuideSaveSchema.omit({ updatedAt: true });
/** 화면에서 줄을 가르는 값(저장하지 않는다) */
const newRowKey = () => `new-${crypto.randomUUID()}`;
/** 미리보기에 표시할 자리 — 탭마다, 소개 칸마다, 등록 절차 · 과정은 줄마다(step-N · week-N) */
const TAB_SPOT: Record<Tab, PreviewSpot> = {
  intro: { name: 'intro', label: '소개' },
  steps: { name: 'steps', label: '등록 절차' },
  course: { name: 'course', label: '새가족 과정' },
};
const introSpot = spotTable({
  'guide-bg': { name: 'bg', label: '배경 사진' },
  'guide-eyebrow': { name: 'eyebrow', label: '윗줄' },
  'guide-heading': { name: 'heading', label: '제목' },
  'guide-lead': { name: 'lead', label: '소개 글' },
});
const ROW_FIELD = /^guide-(step|week)-(.+)-(title|desc)$/;

const stepTitleId = (key: string) => `guide-step-${key}-title`;
const weekTitleId = (key: string) => `guide-week-${key}-title`;

/**
 * 새가족 안내 고치기(2026-12-07 — ADR 0035 · 설계 2026-12-07 3.4, C안). 왼쪽은 고치는 값 그대로의 홈 «처음 오신 분께» 와
 * 등록·문의 창 «새가족 과정 안내», 오른쪽은 탭 셋(소개 · 등록 절차 · 새가족 과정) — 탭을 고르면 미리보기가 그 자리로 간다.
 * 설정이라 저장하면 바로 공개된다. 등록 · 문의 칸과 개인정보 동의 문구는 코드에 남는다.
 */
export const NewcomerGuideForm = ({
  userId,
  updatedAt,
  initial,
  cancelHref,
  address,
}: {
  /** 미리보기 카드 아래 주소(«찾아오시는 길» 의 값) */
  address: string;
  userId: string;
  updatedAt: string;
  initial: NewcomerGuideValues;
  cancelHref: string;
}) => {
  const [uploading, setUploading] = useState(false);
  const [tab, setTab] = useState<Tab>('intro');
  const form = useForm({
    defaultValues: initial,
    validators: {
      onSubmit: ({ value }) => {
        const result = zodFormValidator(formSchema, { nested: ['steps', 'weeks'] })({ value });
        // 오류가 지금 탭에 없으면 첫 오류가 있는 탭을 연다(보이지 않는 칸의 오류로 저장이 막힌 채 남지 않게)
        const open = tabForErrors(Object.keys(result?.fields ?? {}), tab, tabOfField);
        if (open) setTab(open);
        return result;
      },
    },
    onSubmit: async ({ value }) => {
      const result = await saveNewcomerGuide({ ...value, updatedAt });
      if (!result.ok) {
        applyServerErrors(result, serverFieldError(form));
        const open = tabForServerError(result, tabOfField);
        if (open) setTab(open);
      } else {
        // 저장하면 보기 화면으로(보기 → [수정] → 저장 → 보기)
        life.finish(value, '/admin/newcomer-guide');
      }
      notifyResult(result);
    },
  });
  // 저장 흐름(두 번 보내기 막기 · 오류 뒤 다시 내기 · 나가기 확인 · 임시 보관 · Ctrl/⌘+S) — useContentFormLifecycle.
  // 늘 수정 화면 — «내가 바꾼 칸» 만 보관한다. 바뀐 것이 있을 때만 저장
  const life = useContentFormLifecycle<NewcomerGuideValues>({
    form,
    userId,
    formKey: 'newcomer-guide',
    editing: true,
    draftEnabled: true,
    busy: uploading,
    requireChange: true,
  });
  const { canSave, saveAsIs, draft } = life;
  const values = useStore(form.store, s => s.values);

  // 칸 → 미리보기의 자리. 줄은 지금 순서로(공개 화면이 순서로 번호를 붙인다)
  const spotOf = (id: string): PreviewSpot | null => {
    const row = ROW_FIELD.exec(id);
    if (!row) return introSpot(id);
    const [, kind, key, part] = row;
    const i = (kind === 'step' ? values.steps : values.weeks).findIndex(r => r.key === key);
    if (i < 0) return null;
    const label = part === 'desc' ? '설명' : kind === 'step' ? '단계 이름' : '제목';
    return { name: `${kind}-${i + 1}`, label };
  };

  // 지금 값 그대로의 홈 섹션 · 창 — 왼쪽 미리보기와 [미리보기] 창이 같은 값을 쓴다(배경 사진이 비면 레포의 사진)
  const payload: PreviewPayload = {
    menu: 'newcomer-guide',
    values: {
      bg: values.bg[0] ?? null,
      address,
      eyebrow: values.eyebrow,
      heading: values.heading,
      lead: values.lead,
      steps: values.steps.map(({ title, desc }) => ({ title, desc })),
      weeks: values.weeks.map(({ title, desc }) => ({ title, desc })),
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
        <DraftNotice
          onDiscard={draft.discard}
          onRestore={() =>
            draft.restore(saved => {
              for (const k of ['eyebrow', 'heading', 'lead'] as const)
                if (typeof saved[k] === 'string') form.setFieldValue(k, saved[k]);
              if (saved.bg) form.setFieldValue('bg', saved.bg);
              if (saved.steps) form.setFieldValue('steps', saved.steps);
              if (saved.weeks) form.setFieldValue('weeks', saved.weeks);
            })
          }
        />
      )}

      <EditWithPreview
        payload={payload}
        title="처음 오신 분께 미리보기"
        target={TAB_TARGET[tab]}
        spot={TAB_SPOT[tab]}
        tabKey={tab}
        spotOf={spotOf}
      >
        <Card>
          <Tabs value={tab} onValueChange={t => setTab(asTab(t))}>
            <CardHeader>
              <TabsList className="w-full">
                <TabsTrigger value="intro">소개</TabsTrigger>
                <TabsTrigger value="steps">등록 절차</TabsTrigger>
                <TabsTrigger value="course">새가족 과정</TabsTrigger>
              </TabsList>
            </CardHeader>
            <CardContent>
              {/* 탭을 옮겨도 칸이 남아 있게(keepMounted) — 고치던 값 · 올리는 중인 사진이 사라지지 않게 */}
              <TabsContent value="intro" keepMounted>
                <FieldGroup>
                  <form.Field name="bg">
                    {field => (
                      <Field data-invalid={!field.state.meta.isValid || undefined}>
                        <FieldLabel id="guide-bg-label" htmlFor="guide-bg">
                          배경 사진
                        </FieldLabel>
                        <FileListField
                          id="guide-bg"
                          labelId="guide-bg-label"
                          menuKey="newcomer-guide"
                          kinds={['IMAGE']}
                          max={1}
                          itemLabel="번째 사진"
                          variants
                          value={field.state.value}
                          onChange={next => field.handleChange(next)}
                          onBusyChange={setUploading}
                          disabled={life.submitting}
                          invalid={!field.state.meta.isValid}
                        />
                        <FieldDescription>
                          비우면 기본 사진이 보입니다. 카드 아래 주소와 창의 전화 · 메일은
                          «찾아오시는 길» 에서 고칩니다.
                        </FieldDescription>
                        <FieldError errors={field.state.meta.errors} />
                      </Field>
                    )}
                  </form.Field>
                  <form.Field name="eyebrow">
                    {field => <TextField field={field} id="guide-eyebrow" label="윗줄" max={40} />}
                  </form.Field>
                  <form.Field name="heading">
                    {field => (
                      <TextField field={field} id="guide-heading" label="제목" required max={30} />
                    )}
                  </form.Field>
                  <form.Field name="lead">
                    {field => (
                      <TextField
                        field={field}
                        id="guide-lead"
                        label="소개 글"
                        description="줄을 바꾸면 홈페이지에서도 줄이 바뀝니다."
                        required
                        multiline
                        max={200}
                      />
                    )}
                  </form.Field>
                </FieldGroup>
              </TabsContent>
              <TabsContent value="steps" keepMounted>
                <form.Field name="steps" mode="array">
                  {list => (
                    <RowList
                      rows={list.state.value}
                      nameOf={r => r.title}
                      max={MAX_GUIDE_ROWS}
                      noun="단계"
                      idPrefix="guide-steps"
                      firstFieldId={stepTitleId}
                      addLabel="단계 더하기"
                      disabled={life.submitting}
                      onMove={(i, j) => list.moveValue(i, j)}
                      onRemove={i => list.removeValue(i)}
                      onAdd={() => list.pushValue({ key: newRowKey(), title: '', desc: '' })}
                      error={<FieldError errors={list.state.meta.errors} />}
                    >
                      {(row, i) => (
                        <>
                          <form.Field name={`steps[${i}].title`}>
                            {field => (
                              <TextField
                                field={field}
                                id={stepTitleId(row.key)}
                                label="단계 이름"
                                required
                                max={30}
                              />
                            )}
                          </form.Field>
                          <form.Field name={`steps[${i}].desc`}>
                            {field => (
                              <TextField
                                field={field}
                                id={`guide-step-${row.key}-desc`}
                                label="설명"
                                description="줄을 바꾸면 홈페이지에서도 줄이 바뀝니다."
                                multiline
                                max={200}
                              />
                            )}
                          </form.Field>
                        </>
                      )}
                    </RowList>
                  )}
                </form.Field>
              </TabsContent>
              <TabsContent value="course" keepMounted>
                <form.Field name="weeks" mode="array">
                  {list => (
                    <RowList
                      rows={list.state.value}
                      nameOf={r => r.title}
                      max={MAX_GUIDE_ROWS}
                      noun="주"
                      labelOf={weekLabel}
                      idPrefix="guide-weeks"
                      firstFieldId={weekTitleId}
                      addLabel="주 더하기"
                      disabled={life.submitting}
                      onMove={(i, j) => list.moveValue(i, j)}
                      onRemove={i => list.removeValue(i)}
                      onAdd={() => list.pushValue({ key: newRowKey(), title: '', desc: '' })}
                      error={<FieldError errors={list.state.meta.errors} />}
                    >
                      {(row, i) => (
                        <>
                          <form.Field name={`weeks[${i}].title`}>
                            {field => (
                              <TextField
                                field={field}
                                id={weekTitleId(row.key)}
                                label="제목"
                                required
                                max={30}
                              />
                            )}
                          </form.Field>
                          <form.Field name={`weeks[${i}].desc`}>
                            {field => (
                              <TextField
                                field={field}
                                id={`guide-week-${row.key}-desc`}
                                label="설명"
                                description="줄을 바꾸면 홈페이지에서도 줄이 바뀝니다."
                                multiline
                                max={200}
                              />
                            )}
                          </form.Field>
                        </>
                      )}
                    </RowList>
                  )}
                </form.Field>
              </TabsContent>
            </CardContent>
          </Tabs>
        </Card>
      </EditWithPreview>

      <FormActions
        submitting={life.submitting}
        canSubmit={canSave}
        cancelHref={cancelHref}
        extra={<PreviewDialog payload={payload} disabled={uploading} />}
      />
    </form>
  );
};
