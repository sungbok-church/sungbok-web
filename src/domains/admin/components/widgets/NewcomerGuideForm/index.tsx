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
import {
  SortableArea,
  SortableItem,
  SortHandle,
} from '@/domains/admin/components/features/SortableArea';
import { useContentFormLifecycle } from '@/domains/admin/hooks/useContentFormLifecycle';
import { tabForErrors, tabForServerError } from '@/domains/admin/lib/errorTab';
import type { FileItem } from '@/domains/admin/lib/input/fileInput';
import {
  MAX_GUIDE_ROWS,
  newcomerGuideSaveSchema,
} from '@/domains/admin/lib/input/newcomerGuideInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import type { PreviewPayload, PreviewTarget } from '@/domains/admin/lib/preview';
import { weekLabel } from '@/domains/home/api/newcomerGuide';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/components/ui/card';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/shared/components/ui/field';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { useForm, useStore } from '@tanstack/react-form';
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, XIcon } from 'lucide-react';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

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
const stepTitleId = (key: string) => `guide-step-${key}-title`;
const weekTitleId = (key: string) => `guide-week-${key}-title`;

/**
 * 줄 목록(등록 절차 · 새가족 과정) — 줄마다 번호 · 끌어 옮기기 · 위 · 아래 · 빼기, 아래에 [더하기]. 옮기거나 뺀 뒤에는 포커스를
 * 이웃 단추로 옮기고(누른 단추가 꺼지거나 사라져 화면 맨 위로 빠지지 않게) 결과를 낭독기에 알린다(다음세대 담당자와 같다).
 */
const RowList = <T extends GuideRow>({
  rows,
  noun,
  labelOf = i => String(i + 1),
  firstFieldId,
  idPrefix,
  addLabel,
  disabled,
  onMove,
  onRemove,
  onAdd,
  error,
  children,
}: {
  rows: T[];
  /** «단계» · «주» — 단추 이름(«2번째 단계 위로») */
  noun: string;
  /** 줄 머리의 번호(«1» · «1주») — 공개 화면과 같은 이름 */
  labelOf?: (index: number) => string;
  /** 줄의 첫 칸 id — 더한 뒤 그리로 포커스 */
  firstFieldId: (key: string) => string;
  idPrefix: string;
  addLabel: string;
  disabled: boolean;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
  onAdd: () => void;
  error: ReactNode;
  /** 한 줄의 칸 */
  children: (row: T, index: number) => ReactNode;
}) => {
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const focusNext = useRef<string | null>(null);
  const [note, setNote] = useState({ text: '', seq: 0 });
  const refOf = (key: string) => (el: HTMLButtonElement | null) => {
    if (el) buttons.current.set(key, el);
    else buttons.current.delete(key);
  };
  useLayoutEffect(() => {
    const key = focusNext.current;
    if (!key) return;
    focusNext.current = null;
    // 더한 뒤 — 새 줄의 첫 칸으로(12줄째면 [더하기] 가 사라져 포커스가 화면 맨 위로 빠지지 않게)
    const target =
      key === 'added'
        ? document.getElementById(firstFieldId(rows[rows.length - 1].key))
        : key === 'add'
          ? document.getElementById(`${idPrefix}-add`)
          : buttons.current.get(key);
    target?.focus();
  }, [rows, idPrefix, firstFieldId]);
  const say = (text: string) => setNote(n => ({ text, seq: n.seq + 1 }));
  const last = rows.length - 1;

  return (
    <FieldGroup>
      <SortableArea
        ids={rows.map(r => r.key)}
        nameOf={key => {
          const at = rows.findIndex(r => r.key === key);
          return rows[at]?.title || `${at + 1}번째 ${noun}`;
        }}
        onMove={(i, j) => {
          focusNext.current = `${rows[i].key}:grip`;
          onMove(i, j);
        }}
        disabled={disabled}
      >
        {rows.map((row, i) => (
          <SortableItem key={row.key} id={row.key} as="div">
            <FieldSet className="bg-card rounded-lg border p-4">
              {/* 칸 이름이 줄마다 같다 — 낭독기가 몇 번째 줄의 칸인지 알게 */}
              <FieldLegend variant="label" className="sr-only">
                {i + 1}번째 {noun}
              </FieldLegend>
              <div className="flex items-center justify-between gap-2">
                <span aria-hidden className="text-sm font-medium tabular-nums">
                  {labelOf(i)}
                </span>
                <div className="flex gap-1">
                  <SortHandle
                    label={`${i + 1}번째 ${noun} 순서 옮기기`}
                    buttonRef={refOf(`${row.key}:grip`)}
                  />
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`${i + 1}번째 ${noun} 위로`}
                    disabled={i === 0 || disabled}
                    ref={refOf(`${row.key}:up`)}
                    onClick={() => {
                      focusNext.current = `${row.key}:${i - 1 === 0 ? 'down' : 'up'}`;
                      say(`${i + 1}번째 ${noun}를 ${i}번째로`);
                      onMove(i, i - 1);
                    }}
                  >
                    <ArrowUpIcon />
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`${i + 1}번째 ${noun} 아래로`}
                    disabled={i === last || disabled}
                    ref={refOf(`${row.key}:down`)}
                    onClick={() => {
                      focusNext.current = `${row.key}:${i + 1 === last ? 'up' : 'down'}`;
                      say(`${i + 1}번째 ${noun}를 ${i + 2}번째로`);
                      onMove(i, i + 1);
                    }}
                  >
                    <ArrowDownIcon />
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="destructive"
                    aria-label={`${i + 1}번째 ${noun} 빼기`}
                    // 한 줄은 남긴다(공개 창이 비지 않게 — 저장도 한 줄 이상)
                    disabled={rows.length === 1 || disabled}
                    ref={refOf(`${row.key}:remove`)}
                    onClick={() => {
                      const rest = rows.filter((_, k) => k !== i);
                      const next = rest[Math.min(i, rest.length - 1)];
                      focusNext.current = next && rest.length > 1 ? `${next.key}:remove` : 'add';
                      say(`${i + 1}번째 ${noun}를 뺐습니다`);
                      onRemove(i);
                    }}
                  >
                    <XIcon />
                  </Button>
                </div>
              </div>
              {children(row, i)}
            </FieldSet>
          </SortableItem>
        ))}
      </SortableArea>
      {error}
      <p aria-live="polite" className="sr-only">
        <span key={note.seq}>{note.text}</span>
      </p>
      {rows.length < MAX_GUIDE_ROWS && (
        <Button
          id={`${idPrefix}-add`}
          type="button"
          variant="outline"
          className="self-start"
          disabled={disabled}
          onClick={() => {
            focusNext.current = 'added';
            onAdd();
          }}
        >
          <PlusIcon data-icon="inline-start" />
          {addLabel}
        </Button>
      )}
    </FieldGroup>
  );
};

/**
 * 새가족 안내 고치기(2026-12-07 — ADR 0034 · 설계 2026-12-07 3.4, C안). 왼쪽은 고치는 값 그대로의 홈 «처음 오신 분께» 와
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

      <EditWithPreview payload={payload} title="처음 오신 분께 미리보기" target={TAB_TARGET[tab]}>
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
