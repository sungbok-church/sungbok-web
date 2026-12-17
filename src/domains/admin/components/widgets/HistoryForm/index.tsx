'use client';

import { saveHistory } from '@/domains/admin/api/actions/aboutListsActions';
import type { HistoryPageRow } from '@/domains/admin/api/server/aboutLists.server';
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
import { historyTextPreview } from '@/domains/admin/lib/historyText';
import {
  historySaveSchema,
  MAX_HISTORY_PAGES,
  MAX_HISTORY_YEARS,
} from '@/domains/admin/lib/input/aboutListsInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import type { PreviewPayload, PreviewSpot, PreviewTarget } from '@/domains/admin/lib/preview';
import { historyColumns } from '@/domains/about/api/history';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/components/ui/card';
import { Checkbox } from '@/shared/components/ui/checkbox';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/shared/components/ui/field';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { useForm, useStore } from '@tanstack/react-form';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { useCallback, useState } from 'react';

type Values = { pages: HistoryPageRow[] };
type YearRow = HistoryPageRow['years'][number];

const formSchema = historySaveSchema.omit({ updatedAt: true });
const newKey = () => `new-${crypto.randomUUID()}`;
/** 칸 이름(«pages[1].years[0].content») → 쪽 탭 번호 */
const tabOfName = (name: string): number | null => {
  const m = /^pages\[(\d+)\]/.exec(name);
  return m ? Number(m[1]) : null;
};
/** 미리보기에 그려지는 해인가 — 네 자리 연도에 맞는 내용 줄이 하나 이상(공개 화면 · 미리보기 틀과 같은 규칙) */
const yearShown = (y: YearRow) =>
  /^\d{4}$/.test(y.year.trim()) && historyTextPreview(y.content).length > 0;
/** 탭 이름 — 쪽의 첫 해 — 끝 해(연도를 아직 안 넣었으면 «N번째 쪽») */
const pageLabel = (p: HistoryPageRow, i: number) => {
  const ys = p.years.map(y => y.year.trim()).filter(y => /^\d{4}$/.test(y));
  if (!ys.length) return `${i + 1}번째 쪽`;
  return ys.length > 1 ? `${ys[0]} — ${ys[ys.length - 1]}` : ys[0];
};

const YEAR_PART: Record<string, string> = {
  year: '연도',
  joined: '앞 해와 한 단',
  content: '내용',
};
/** 사진 · 사진 설명 · 시대 칸의 미리보기 자리 */
const PAGE_PART: Record<string, { spot: string; label: string }> = {
  photo: { spot: 'photo', label: '사진' },
  alt: { spot: 'photo', label: '사진 설명' },
  era: { spot: 'era', label: '시대' },
};

/**
 * 연혁 고치기(2026-12-17 — 설계 2026-12-07 3.5 · 7단계, C안). 왼쪽은 고치는 값 그대로의 공개 화면(벽 그대로 가로 연표), 오른쪽은 쪽
 * 탭 — 쪽마다 사진 한 장 · 사진 설명 · 연도 줄(연도 · 앞 해와 한 단 · 내용 — 한 줄에 «날짜 내용», 둘째 줄은 «-»). 쪽을 더하고 뺀다.
 * 탭을 고르면 미리보기가 그 쪽으로 넘어간다. 사진을 올리지 않은 쪽은 벽을 찍은 사진(있으면). 설정이라 저장하면 바로 공개된다.
 */
export const HistoryForm = ({
  userId,
  updatedAt,
  initial,
}: {
  userId: string;
  updatedAt: string;
  initial: HistoryPageRow[];
}) => {
  const [tab, setTab] = useState(0);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const onBusy = useCallback(
    (key: string) => (b: boolean) =>
      setBusy(prev => (prev[key] === b ? prev : { ...prev, [key]: b })),
    []
  );
  // 오류가 있는 칸의 쪽 탭(errorTab 은 칸의 첫 마디로 고르므로 여기서는 전체 이름으로)
  const tabOf = (names: readonly string[]) => {
    const hit = names.map(tabOfName).filter((t): t is number => t !== null);
    return hit.length > 0 && !hit.includes(tab) ? hit[0] : null;
  };
  const form = useForm({
    defaultValues: { pages: initial } as Values,
    validators: {
      onSubmit: ({ value }) => {
        const result = zodFormValidator(formSchema, { nested: ['pages', 'pages.years'] })({
          value,
        });
        const open = tabOf(Object.keys(result?.fields ?? {}));
        if (open !== null) setTab(open);
        return result;
      },
    },
    onSubmit: async ({ value }) => {
      const result = await saveHistory({ ...value, updatedAt });
      if (!result.ok) {
        // 서버의 칸 이름(«pages.1.years.0.content»)을 폼의 칸 이름(«pages[1].years[0].content»)으로 바꿔 그 칸에 붙인다
        const setError = serverFieldError(form);
        applyServerErrors(result, (name, messages) =>
          setError(name.replace(/\.(\d+)/g, '[$1]'), messages)
        );
        // 서버의 칸 이름(«pages.1.years.0.content»)도 화면 이름 꼴로 바꿔 그 쪽 탭을 연다
        const open = tabOf(
          Object.keys(result.error.fields ?? {}).map(n => n.replace(/\.(\d+)/g, '[$1]'))
        );
        if (open !== null) setTab(open);
      } else life.finish(value, '/admin/history');
      notifyResult(result);
    },
  });
  const values = useStore(form.store, s => s.values);
  // 지금 화면에 있는 쪽만 센다 — 올리는 중에 그 쪽을 빼도 저장이 막힌 채 남지 않게
  const uploading = values.pages.some(p => busy[p.key]);
  const life = useContentFormLifecycle<Values>({
    form,
    userId,
    formKey: 'history',
    editing: true,
    draftEnabled: true,
    busy: uploading,
    requireChange: true,
  });
  const { canSave, saveAsIs, draft } = life;
  const payload: PreviewPayload = {
    menu: 'history',
    values: {
      pages: values.pages.map(p => ({
        photo: p.photo[0] ?? null,
        legacy: p.legacy,
        era: p.era,
        alt: p.alt,
        years: p.years.map(({ year, joined, content }) => ({ year, joined, content })),
      })),
    },
  };

  // 미리보기의 쪽 번호 — 그려지는 해가 없는 쪽은 미리보기에서 빠지므로 건너 센다
  const shownPages = values.pages.filter(p => p.years.some(yearShown));
  const pageNo = (pi: number) => shownPages.indexOf(values.pages[pi]) + 1;
  const page = values.pages[Math.min(tab, values.pages.length - 1)];
  const tabNo = pageNo(Math.min(tab, values.pages.length - 1));
  const tabSpot: PreviewSpot | null =
    tabNo > 0 ? { name: `history-${tabNo}-photo`, label: pageLabel(page, tab) } : null;
  // 지금 탭의 쪽이 잠깐 빠지면(연도를 지웠다 다시 칠 때) 앞의 자리를 그대로 — 바꾸면 미리보기가 치는 동안 첫 쪽으로 튄다
  const shownTarget: PreviewTarget | null = tabNo > 0 ? `history-${tabNo}` : null;
  const [lastTarget, setLastTarget] = useState<PreviewTarget>(shownTarget ?? 'top');
  if (shownTarget && shownTarget !== lastTarget) setLastTarget(shownTarget);
  const target = shownTarget ?? lastTarget;
  const spotOf = (id: string): PreviewSpot | null => {
    const m = /^history-(.+)-(photo|alt|era|year|joined|content)$/.exec(id);
    if (!m) return null;
    const [, key, part] = m;
    for (const [pi, p] of values.pages.entries()) {
      const n = pageNo(pi);
      if (n === 0) continue;
      // 시대는 머리의 한 줄(«history-era») — 그 쪽을 보고 있을 때 보인다
      if (PAGE_PART[part] && p.key === key)
        return PAGE_PART[part].spot === 'era'
          ? { name: 'history-era', label: PAGE_PART[part].label }
          : { name: `history-${n}-photo`, label: PAGE_PART[part].label };
      // 그 해가 든 단 — 미리보기와 같은 단 나눔(그려지는 해만)
      const shown = p.years.filter(yearShown);
      const ci = historyColumns(
        shown.map(y => ({ year: 0, joined: y.joined, entries: [] }))
      ).findIndex((col, c, cols) => {
        const start = cols.slice(0, c).reduce((s, x) => s + x.length, 0);
        return shown.slice(start, start + col.length).some(y => y.key === key);
      });
      if (ci >= 0) return { name: `history-${n}-col-${ci + 1}`, label: YEAR_PART[part] };
    }
    return null;
  };

  const addPage = () => {
    form.pushFieldValue('pages', {
      key: newKey(),
      photo: [],
      legacy: null,
      // 새 쪽은 마지막 쪽과 같은 시대로 시작(새 시대면 고친다)
      era: values.pages.at(-1)?.era ?? '',
      alt: '',
      years: [{ key: newKey(), year: '', joined: false, content: '' }],
    });
    setTab(values.pages.length);
  };
  const removePage = (pi: number) => {
    form.removeFieldValue('pages', pi);
    setTab(t => Math.max(0, Math.min(t, values.pages.length - 2)));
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
              if (saved.pages) form.setFieldValue('pages', saved.pages);
            })
          }
        />
      )}
      <EditWithPreview
        payload={payload}
        title="연혁 미리보기"
        target={target}
        tabKey={tab}
        spot={tabSpot}
        spotOf={spotOf}
        stickyPreview
      >
        <Card>
          <Tabs value={String(tab)} onValueChange={t => setTab(Number(t))}>
            <CardHeader className="flex flex-col gap-3">
              <TabsList className="w-full flex-wrap group-data-horizontal/tabs:h-auto">
                {values.pages.map((p, i) => (
                  <TabsTrigger key={p.key} value={String(i)}>
                    {pageLabel(p, i)}
                  </TabsTrigger>
                ))}
              </TabsList>
              {values.pages.length < MAX_HISTORY_PAGES && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={addPage}
                  disabled={life.submitting}
                >
                  <PlusIcon data-icon="inline-start" />쪽 더하기
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {values.pages.map((p, pi) => (
                // 탭을 옮겨도 칸이 남아 있게(keepMounted) — 올리는 중인 사진 · 고치던 글이 사라지지 않게
                <TabsContent key={p.key} value={String(pi)} keepMounted>
                  <FieldGroup>
                    <form.Field name={`pages[${pi}].photo`}>
                      {field => (
                        <Field data-invalid={!field.state.meta.isValid || undefined}>
                          <FieldLabel
                            id={`history-${p.key}-photo-label`}
                            htmlFor={`history-${p.key}-photo`}
                          >
                            사진
                          </FieldLabel>
                          <FileListField
                            id={`history-${p.key}-photo`}
                            labelId={`history-${p.key}-photo-label`}
                            menuKey="history"
                            kinds={['IMAGE']}
                            max={1}
                            itemLabel="번째 사진"
                            variants
                            value={field.state.value}
                            onChange={next => field.handleChange(next)}
                            onBusyChange={onBusy(p.key)}
                            disabled={life.submitting}
                            invalid={!field.state.meta.isValid}
                          />
                          <FieldDescription>
                            {p.legacy
                              ? '가로로 긴 사진이 어울립니다. 비우면 교회 벽을 찍은 사진이 보입니다.'
                              : '가로로 긴 사진이 어울립니다. 비우면 사진 없이 보입니다.'}
                          </FieldDescription>
                          <FieldError errors={field.state.meta.errors} />
                        </Field>
                      )}
                    </form.Field>
                    <form.Field name={`pages[${pi}].era`}>
                      {field => (
                        <TextField
                          field={field}
                          id={`history-${p.key}-era`}
                          label="시대"
                          description="연도 위에 작게 보입니다(예: 1979 — 2000). 비우면 보이지 않습니다."
                          max={30}
                        />
                      )}
                    </form.Field>
                    <form.Field name={`pages[${pi}].alt`}>
                      {field => (
                        <TextField
                          field={field}
                          id={`history-${p.key}-alt`}
                          label="사진 설명"
                          description="화면을 읽어 주는 프로그램이 읽습니다(예: 성전 기공예배 · 찬양대)."
                          max={100}
                        />
                      )}
                    </form.Field>
                    <form.Field name={`pages[${pi}].years`} mode="array">
                      {list => (
                        <RowList
                          rows={list.state.value}
                          nameOf={r => r.year}
                          noun="연도"
                          idPrefix={`history-${p.key}`}
                          addLabel="연도 더하기"
                          max={MAX_HISTORY_YEARS}
                          firstFieldId={key => `history-${key}-year`}
                          disabled={life.submitting}
                          onMove={(i, j) => {
                            list.moveValue(i, j);
                            // 맨 위로 온 해는 «앞 해와 한 단» 을 끈다(첫 해는 켤 수 없다)
                            form.setFieldValue(`pages[${pi}].years[0].joined`, false);
                          }}
                          onRemove={i => {
                            list.removeValue(i);
                            if (i === 0 && list.state.value.length > 0)
                              form.setFieldValue(`pages[${pi}].years[0].joined`, false);
                          }}
                          onAdd={() =>
                            list.pushValue({ key: newKey(), year: '', joined: false, content: '' })
                          }
                          error={<FieldError errors={list.state.meta.errors} />}
                        >
                          {(row, yi) => (
                            <>
                              <div className="grid grid-cols-[7rem_minmax(0,1fr)] items-end gap-4">
                                <form.Field name={`pages[${pi}].years[${yi}].year`}>
                                  {field => (
                                    <TextField
                                      field={field}
                                      id={`history-${row.key}-year`}
                                      label="연도"
                                      required
                                      inputMode="numeric"
                                      maxLength={4}
                                    />
                                  )}
                                </form.Field>
                                <form.Field name={`pages[${pi}].years[${yi}].joined`}>
                                  {field => (
                                    <Field orientation="horizontal" className="pb-2">
                                      <Checkbox
                                        id={`history-${row.key}-joined`}
                                        checked={field.state.value}
                                        disabled={life.submitting || yi === 0}
                                        onCheckedChange={next => field.handleChange(next === true)}
                                      />
                                      <FieldLabel htmlFor={`history-${row.key}-joined`}>
                                        앞 해와 한 단
                                      </FieldLabel>
                                    </Field>
                                  )}
                                </form.Field>
                              </div>
                              <form.Field name={`pages[${pi}].years[${yi}].content`}>
                                {field => (
                                  <TextField
                                    field={field}
                                    id={`history-${row.key}-content`}
                                    label="내용"
                                    required
                                    multiline
                                    max={2000}
                                    description="한 줄에 «날짜 내용» 하나씩 적습니다(예: 4.8 창립 감사예배). 명단 같은 둘째 줄은 «-» 로 시작합니다."
                                  />
                                )}
                              </form.Field>
                            </>
                          )}
                        </RowList>
                      )}
                    </form.Field>
                    {values.pages.length > 1 && (
                      <div>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => removePage(pi)}
                          disabled={life.submitting}
                        >
                          <Trash2Icon data-icon="inline-start" />이 쪽 빼기
                        </Button>
                      </div>
                    )}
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
        cancelHref="/admin/history"
        extra={<PreviewDialog payload={payload} disabled={uploading} />}
      />
    </form>
  );
};
