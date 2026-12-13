'use client';

import { saveTraining } from '@/domains/admin/api/actions/aboutListsActions';
import type { StageRow } from '@/domains/admin/api/server/aboutLists.server';
import {
  applyServerErrors,
  DraftNotice,
  FormActions,
  serverFieldError,
  TextField,
  zodFormValidator,
} from '@/domains/admin/components/features/AdminForm';
import { EditWithPreview } from '@/domains/admin/components/features/EditWithPreview';
import { PreviewDialog } from '@/domains/admin/components/features/PreviewDialog';
import { RowList } from '@/domains/admin/components/features/RowList';
import { useContentFormLifecycle } from '@/domains/admin/hooks/useContentFormLifecycle';
import { MAX_COURSES, trainingSaveSchema } from '@/domains/admin/lib/input/aboutListsInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import type { PreviewPayload, PreviewSpot, PreviewTarget } from '@/domains/admin/lib/preview';
import { trainingCourseShown } from '@/domains/admin/lib/previewSpot';
import { Card, CardContent, CardHeader } from '@/shared/components/ui/card';
import { FieldError, FieldGroup } from '@/shared/components/ui/field';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { useForm, useStore } from '@tanstack/react-form';
import { useState } from 'react';

type Values = { stages: StageRow[] };

const formSchema = trainingSaveSchema.omit({ updatedAt: true });
const newKey = () => `new-${crypto.randomUUID()}`;
/** 칸 이름(«stages[1].courses[0].name») → 코스 탭 번호 */
const tabOfName = (name: string): number | null => {
  const m = /^stages\[(\d+)\]/.exec(name);
  return m ? Number(m[1]) : null;
};

const COURSE_PART: Record<string, string> = { name: '과정 이름', weeks: '주', desc: '설명' };

/**
 * 양육·훈련 고치기(2026-12-07 — ADR 0035 · 설계 2026-12-07 3.5, C안). 왼쪽은 고치는 값 그대로의 코스 › 과정, 오른쪽은 코스 탭
 * (기초 · 성장 · 섬김 — 코스 수는 그대로) — 코스 이름, 과정마다 이름 · 주 · 설명 · 순서 · 더하기 · 빼기. 설정이라 저장하면 바로 공개된다.
 */
export const TrainingForm = ({
  userId,
  updatedAt,
  initial,
}: {
  userId: string;
  updatedAt: string;
  initial: StageRow[];
}) => {
  const [tab, setTab] = useState(0);
  // 오류가 있는 칸의 코스 탭(errorTab 은 칸의 첫 마디로 고르므로 여기서는 전체 이름으로)
  const tabOf = (names: readonly string[]) => {
    const hit = names.map(tabOfName).filter((t): t is number => t !== null);
    return hit.length > 0 && !hit.includes(tab) ? hit[0] : null;
  };
  const form = useForm({
    defaultValues: { stages: initial } as Values,
    validators: {
      onSubmit: ({ value }) => {
        const result = zodFormValidator(formSchema, { nested: ['stages', 'stages.courses'] })({
          value,
        });
        const open = tabOf(Object.keys(result?.fields ?? {}));
        if (open !== null) setTab(open);
        return result;
      },
    },
    onSubmit: async ({ value }) => {
      const result = await saveTraining({ ...value, updatedAt });
      if (!result.ok) {
        applyServerErrors(result, serverFieldError(form));
        // 서버의 칸 이름(«stages.1.courses.0.name»)도 화면 이름 꼴로 바꿔 그 코스 탭을 연다
        const open = tabOf(
          Object.keys(result.error.fields ?? {}).map(n => n.replace(/\.(\d+)/g, '[$1]'))
        );
        if (open !== null) setTab(open);
      } else life.finish(value, '/admin/training');
      notifyResult(result);
    },
  });
  const life = useContentFormLifecycle<Values>({
    form,
    userId,
    formKey: 'training',
    editing: true,
    draftEnabled: true,
    requireChange: true,
  });
  const { canSave, saveAsIs, draft } = life;
  const values = useStore(form.store, s => s.values);
  const payload: PreviewPayload = {
    menu: 'training',
    values: {
      stages: values.stages.map(s => ({
        title: s.title,
        courses: s.courses.map(({ name, weeks, description }) => ({ name, weeks, description })),
      })),
    },
  };

  // 미리보기에 표시할 자리 — 공개 화면의 번호(빠지는 코스 · 과정을 건너 센다). 탭은 그 코스 전체
  const shownStages = values.stages.filter(s => !!s.title && s.courses.some(trainingCourseShown));
  const stageNo = (si: number) => shownStages.indexOf(values.stages[si]) + 1;
  const tabSpot: PreviewSpot | null =
    stageNo(tab) > 0 ? { name: `stage-${stageNo(tab)}`, label: values.stages[tab].title } : null;
  // 미리보기가 옮길 자리 — 공개 화면의 번호로(빠진 코스를 건너 센다 — 표시와 같은 자리). 정해 둔 자리는 셋까지. 지금 탭의 코스가
  // 잠깐 숨으면(이름 · 주를 지웠다 다시 칠 때) 앞의 자리를 그대로 — 바꾸면 미리보기가 치는 동안 맨 위로 튄다
  const shownTarget: PreviewTarget | null =
    stageNo(tab) === 0
      ? null
      : stageNo(tab) <= 3
        ? (`stage-${stageNo(tab)}` as PreviewTarget)
        : 'top';
  const [lastTarget, setLastTarget] = useState<PreviewTarget>(shownTarget ?? 'top');
  if (shownTarget && shownTarget !== lastTarget) setLastTarget(shownTarget);
  const target = shownTarget ?? lastTarget;
  const spotOf = (id: string): PreviewSpot | null => {
    const m = /^training-(.+)-(title|name|weeks|desc)$/.exec(id);
    if (!m) return null;
    const [, key, part] = m;
    for (const [si, s] of values.stages.entries()) {
      const n = stageNo(si);
      if (n === 0) continue;
      if (part === 'title' && s.key === key)
        return { name: `stage-${n}-title`, label: '코스 이름' };
      const ci = s.courses.filter(trainingCourseShown).findIndex(c => c.key === key);
      if (ci >= 0) return { name: `stage-${n}-course-${ci + 1}`, label: COURSE_PART[part] };
    }
    return null;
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
              if (saved.stages) form.setFieldValue('stages', saved.stages);
            })
          }
        />
      )}
      <EditWithPreview
        payload={payload}
        title="양육·훈련 미리보기"
        target={target}
        tabKey={tab}
        spot={tabSpot}
        spotOf={spotOf}
        stickyPreview
      >
        <Card>
          <Tabs value={String(tab)} onValueChange={t => setTab(Number(t))}>
            <CardHeader>
              <TabsList className="w-full">
                {values.stages.map((s, i) => (
                  <TabsTrigger key={s.key} value={String(i)}>
                    {s.title || `${i + 1}번째 코스`}
                  </TabsTrigger>
                ))}
              </TabsList>
            </CardHeader>
            <CardContent>
              {values.stages.map((s, si) => (
                <TabsContent key={s.key} value={String(si)} keepMounted>
                  <FieldGroup>
                    <form.Field name={`stages[${si}].title`}>
                      {field => (
                        <TextField
                          field={field}
                          id={`training-${s.key}-title`}
                          label="코스 이름"
                          required
                          max={20}
                        />
                      )}
                    </form.Field>
                    <form.Field name={`stages[${si}].courses`} mode="array">
                      {list => (
                        <RowList
                          rows={list.state.value}
                          nameOf={r => r.name}
                          noun="과정"
                          idPrefix={`training-${s.key}`}
                          addLabel="과정 더하기"
                          max={MAX_COURSES}
                          firstFieldId={key => `training-${key}-name`}
                          disabled={life.submitting}
                          onMove={(i, j) => list.moveValue(i, j)}
                          onRemove={i => list.removeValue(i)}
                          onAdd={() =>
                            list.pushValue({ key: newKey(), name: '', weeks: '', description: '' })
                          }
                          error={<FieldError errors={list.state.meta.errors} />}
                        >
                          {(row, ci) => (
                            <>
                              <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-4">
                                <form.Field name={`stages[${si}].courses[${ci}].name`}>
                                  {field => (
                                    <TextField
                                      field={field}
                                      id={`training-${row.key}-name`}
                                      label="과정 이름"
                                      required
                                      max={30}
                                    />
                                  )}
                                </form.Field>
                                <form.Field name={`stages[${si}].courses[${ci}].weeks`}>
                                  {field => (
                                    <TextField
                                      field={field}
                                      id={`training-${row.key}-weeks`}
                                      label="주"
                                      required
                                      inputMode="numeric"
                                      maxLength={2}
                                    />
                                  )}
                                </form.Field>
                              </div>
                              <form.Field name={`stages[${si}].courses[${ci}].description`}>
                                {field => (
                                  <TextField
                                    field={field}
                                    id={`training-${row.key}-desc`}
                                    label="설명"
                                    description="줄을 바꾸면 홈페이지에서도 줄이 바뀝니다."
                                    multiline
                                    max={500}
                                  />
                                )}
                              </form.Field>
                            </>
                          )}
                        </RowList>
                      )}
                    </form.Field>
                  </FieldGroup>
                </TabsContent>
              ))}
            </CardContent>
          </Tabs>
        </Card>
      </EditWithPreview>

      <FormActions
        submitting={life.submitting}
        canSubmit={canSave}
        cancelHref="/admin/training"
        extra={<PreviewDialog payload={payload} />}
      />
    </form>
  );
};
