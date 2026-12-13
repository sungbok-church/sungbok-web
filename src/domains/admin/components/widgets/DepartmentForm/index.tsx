'use client';

import { saveDepartment } from '@/domains/admin/api/actions/departmentActions';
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
import {
  SortableArea,
  SortableItem,
  SortHandle,
} from '@/domains/admin/components/features/SortableArea';
import { PreviewDialog } from '@/domains/admin/components/features/PreviewDialog';
import {
  type WorshipEditorRow,
  WorshipRowsEditor,
} from '@/domains/admin/components/widgets/WorshipRowsEditor';
import { useContentFormLifecycle } from '@/domains/admin/hooks/useContentFormLifecycle';
import {
  departmentSaveSchema,
  MAX_DEPARTMENT_PHOTOS,
  MAX_DEPARTMENT_STAFF,
} from '@/domains/admin/lib/input/departmentInput';
import type { FileItem } from '@/domains/admin/lib/input/fileInput';
import { worshipRowsSchema } from '@/domains/admin/lib/input/worshipInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import type { PreviewPayload, PreviewSpot, PreviewTarget } from '@/domains/admin/lib/preview';
import { spotTable } from '@/domains/admin/lib/previewSpot';
import type { DepartmentSlug } from '@/domains/next-generation/config/departmentSlug';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/shared/components/ui/field';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { toast } from '@/shared/components/ui/toast';
import { useForm, useStore } from '@tanstack/react-form';
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, XIcon } from 'lucide-react';
import { type ReactNode, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { tabForErrors, tabForServerError } from '@/domains/admin/lib/errorTab';

export type DepartmentStaffValues = {
  /** 화면에서 줄을 가르는 값(저장하지 않는다) */
  key: string;
  id: string | null;
  name: string;
  roleId: string;
  greeting: string;
  photo: FileItem[];
};

export type DepartmentValues = {
  ages: string;
  tagline: string;
  intro: string;
  extra: string;
  photos: FileItem[];
  staff: DepartmentStaffValues[];
  /** 이 부서의 예배 줄(예배 시간표와 같은 값) */
  worship: WorshipEditorRow[];
};

interface Props {
  userId: string;
  slug: DepartmentSlug;
  updatedAt: string;
  initial: DepartmentValues;
  roles: { value: string; label: string }[];
  /** [취소] 로 갈 곳 — 그 부서 보기 화면(저장하면도 그리로 간다) */
  cancelHref: string;
  /** [직분 편집] — 직분 목록(공통코드 STAFF_ROLE)을 이 화면에서 고친다(서버가 그려 넘긴다, 권한이 없으면 없음) */
  roleEditor?: ReactNode;
  /** 화면을 연 때의 예배 줄(id · 수정 시각) — 그 사이 «예배 시간표» 화면에서 바뀌었으면 저장하지 않는다 */
  worshipSeen: { id: string; updatedAt: string }[];
  /** 부서 이름(새 예배 줄의 처음 이름) */
  name: string;
}

type Tab = 'top' | 'worship' | 'intro' | 'staff' | 'photos';
const TABS: readonly Tab[] = ['top', 'worship', 'intro', 'staff', 'photos'];
const asTab = (t: unknown): Tab => (TABS.includes(t as Tab) ? (t as Tab) : 'top');
/** 탭마다 미리보기가 갈 자리 — 첫 화면은 맨 위, 예배 · 소개 · 담당자는 정보가 다 보이는 자리, 사진은 쇼케이스 */
const TAB_TARGET: Record<Tab, PreviewTarget> = {
  top: 'top',
  worship: 'info',
  intro: 'info',
  staff: 'info',
  photos: 'photos',
};
/** 탭마다 미리보기에 표시할 자리 — 사진 위 한 줄 · 예배 줄 · 소개 글 · 담당자 · 사진 */
const TAB_SPOT: Record<Tab, PreviewSpot> = {
  top: { name: 'tagline', label: '첫 화면' },
  worship: { name: 'facts', label: '예배' },
  intro: { name: 'intro-text', label: '소개' },
  staff: { name: 'dept-staff', label: '담당자' },
  photos: { name: 'photos', label: '사진' },
};
const fieldSpot = spotTable({
  'dept-tagline': { name: 'tagline', label: '사진 위 한 줄' },
  'dept-ages': { name: 'facts', label: '대상 나이' },
  'dept-intro': { name: 'intro-text', label: '소개 글' },
  'dept-extra': { name: 'extra', label: '맨 아래 한 줄' },
  'dept-photos': { name: 'photos', label: '사진' },
});
const STAFF_PART: Record<string, string> = {
  name: '이름',
  role: '직분',
  greeting: '인사말',
  photo: '사진',
};

/** 칸의 첫 마디 → 탭(저장을 눌렀는데 오류가 다른 탭에 있으면 그 탭을 연다 — lib/errorTab) */
const tabOfField = (name: string): Tab => {
  return name === 'tagline'
    ? 'top'
    : name === 'ages' || name.startsWith('worship')
      ? 'worship'
      : name === 'intro' || name === 'extra'
        ? 'intro'
        : name.startsWith('staff')
          ? 'staff'
          : 'photos';
};

/**
 * 폼 값 — 화면의 칸 + 연 때의 예배 목록 · 예배 줄(보이지 않는다). 임시 보관을 불러올 때 비교한다 — 보관한 예배 줄이 연 때와
 * 같으면(예배를 고치지 않았으면) 지금 값을 그대로 두고, 고쳤는데 그사이 «예배 시간표» 화면에서 바뀌었으면 알린다.
 */
type FormValues = DepartmentValues & {
  worshipSeen: { id: string; updatedAt: string }[];
  worshipBase: DepartmentValues['worship'];
};

const formSchema = departmentSaveSchema
  .omit({ slug: true, updatedAt: true, worship: true })
  .extend({ worship: worshipRowsSchema });
const newKey = () => `new-${crypto.randomUUID()}`;

/**
 * 다음세대 부서 고치기(설계 6.13) — 소개 · 담당자 · 사진 세 구역을 한 화면에서. 글이 아니라 설정이라 저장하면 바로 공개된다.
 * 사진은 첫 장이 도입부, 나머지가 쇼케이스(순서 · 대체 텍스트 · 폭별 파일). 담당자는 0명도 된다(그 구역을 그리지 않는다).
 * 올리는 중 · 바뀐 것 없으면 저장하지 않는다. 쓰던 내용은 임시 보관한다.
 */
export const DepartmentForm = ({
  userId,
  slug,
  updatedAt,
  initial,
  roles,
  cancelHref,
  roleEditor,
  worshipSeen,
  name,
}: Props) => {
  // 올리기 칸이 여럿(사진 · 담당자마다) — 하나라도 올리는 중이면 저장을 막는다
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const onBusy = useCallback(
    (key: string) => (b: boolean) =>
      setBusy(prev => (prev[key] === b ? prev : { ...prev, [key]: b })),
    []
  );

  const [tab, setTab] = useState<Tab>('top');
  const form = useForm({
    // 연 때의 예배 목록도 임시 보관에 함께 남긴다 — 불러올 때 그사이 «예배 시간표» 화면에서 바뀌었는지 본다
    defaultValues: { ...initial, worshipSeen, worshipBase: initial.worship } as FormValues,
    validators: {
      onSubmit: ({ value }) => {
        const result = zodFormValidator(formSchema, { nested: ['staff'] })({ value });
        // 오류가 지금 탭에 없으면 첫 오류가 있는 탭을 연다(보이지 않는 칸의 오류로 저장이 막힌 채 남지 않게)
        const open = tabForErrors(Object.keys(result?.fields ?? {}), tab, tabOfField);
        if (open) setTab(open);
        return result;
      },
    },
    onSubmit: async ({ value }) => {
      const result = await saveDepartment({
        ...value,
        slug,
        updatedAt,
        // 예배 줄은 고쳤을 때만 보낸다 — 늘 보내면 소개 글만 고쳐도 그사이 «예배 시간표» 화면에서 바뀐 것 때문에 «충돌» 로
        // 막힌다(보내지 않으면 DB 가 예배를 그대로 둔다). 늘 덮어쓴다 — 위에서 펼친 화면 값의 worship 은 줄 배열이라 그대로 가면
        // 서버 검사(rows · seen 묶음)에 걸린다
        worship:
          JSON.stringify(value.worship) !== JSON.stringify(initial.worship)
            ? { rows: value.worship, seen: worshipSeen }
            : undefined,
      });
      if (!result.ok) {
        applyServerErrors(result, serverFieldError(form));
        // 서버가 돌려준 칸 오류가 숨은 탭에 있으면 그 탭을 연다
        const open = tabForServerError(result, tabOfField);
        if (open) setTab(open);
      } else {
        // 저장하면 보기 화면으로(2026-12-01 사용자 — 보기 → [수정] → 저장 → 보기)
        life.finish(value, `/admin/departments/${slug}`);
      }
      notifyResult(result);
    },
  });

  const values = useStore(form.store, s => s.values);
  // 지금 화면에 있는 칸만 센다 — 올리는 중에 담당자를 빼거나 임시 보관을 불러와 칸이 사라져도 저장이 막힌 채 남지 않게
  const uploading = Object.entries(busy).some(
    ([k, b]) => b && (k === 'photos' || values.staff.some(s => s.key === k))
  );

  // 담당자를 옮기거나 뺀 뒤 — 포커스를 이웃 단추로 옮기고(누른 단추가 꺼지거나 사라져 화면 맨 위로 빠지지 않게) 결과를 알린다
  const staffButtons = useRef(new Map<string, HTMLButtonElement>());
  const focusNext = useRef<string | null>(null);
  const [note, setNote] = useState({ text: '', seq: 0 });
  const staffRef = (key: string) => (el: HTMLButtonElement | null) => {
    if (el) staffButtons.current.set(key, el);
    else staffButtons.current.delete(key);
  };
  useLayoutEffect(() => {
    const key = focusNext.current;
    if (!key) return;
    focusNext.current = null;
    (key === 'add'
      ? document.getElementById('dept-staff-add')
      : staffButtons.current.get(key)
    )?.focus();
  }, [values.staff]);
  // 저장 흐름(두 번 보내기 막기 · 오류 뒤 다시 내기 · 나가기 확인 · 임시 보관 · Ctrl/⌘+S) — useContentFormLifecycle.
  // 부서는 늘 수정 화면 — «내가 바꾼 칸» 만 보관한다(그사이 다른 사람이 저장한 칸을 «불러오기» 가 덮지 않게).
  // 예배를 불러올지 정하는 연 때의 줄(worshipSeen · worshipBase)은 늘 함께 담는다. 바뀐 것이 있을 때만 저장
  const life = useContentFormLifecycle<FormValues>({
    form,
    userId,
    formKey: `departments:${slug}`,
    editing: true,
    draftEnabled: true,
    draftExtra: v => ({ worshipSeen: v.worshipSeen, worshipBase: v.worshipBase }),
    busy: uploading,
    requireChange: true,
  });
  const { attempted, canSave, saveAsIs, draft } = life;

  const roleLabel = (id: string) => roles.find(r => r.value === id)?.label ?? '';

  // 지금 값 그대로의 부서 페이지 — 왼쪽 미리보기와 [미리보기] 창이 같은 값을 쓴다(사진이 없으면 도입부를 그릴 수 없다)
  const payload: PreviewPayload | null =
    values.photos.length > 0
      ? {
          menu: 'departments',
          values: {
            slug,
            ages: values.ages,
            tagline: values.tagline,
            intro: values.intro,
            extra: values.extra,
            photos: values.photos,
            staff: values.staff.map(s => ({
              name: s.name,
              roleLabel: roleLabel(s.roleId),
              greeting: s.greeting,
              photo: s.photo[0] ?? null,
            })),
            worship: values.worship.map(w => ({
              day: w.day,
              startsAt: w.startsAt,
              place: w.place,
            })),
          },
        }
      : null;

  // 칸 → 미리보기의 자리. 예배 줄 칸(WorshipRowsEditor — dept-worship-…)은 예배 줄, 담당자는 줄마다(공개 화면도 줄 순서 그대로)
  const spotOf = (id: string): PreviewSpot | null => {
    if (id.startsWith('dept-worship')) return { name: 'facts', label: '예배' };
    const m = /^dept-staff-(.+)-(name|role|greeting|photo)$/.exec(id);
    if (!m) return fieldSpot(id);
    const i = values.staff.findIndex(s => s.key === m[1]);
    return i < 0 ? null : { name: `dept-staff-${i + 1}`, label: STAFF_PART[m[2]] };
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
              for (const k of ['ages', 'tagline', 'intro', 'extra'] as const)
                if (typeof saved[k] === 'string') form.setFieldValue(k, saved[k]);
              if (saved.photos) form.setFieldValue('photos', saved.photos);
              if (saved.staff) form.setFieldValue('staff', saved.staff);
              // 예배 줄은 보관한 뒤 «예배 시간표» 화면에서 바뀌지 않았을 때만 — 바뀌었으면 옛 줄로 덮어 그사이 더한 줄을
              // 지우지 않게 지금 값을 둔다
              // 연 때의 줄(worshipBase)이 없는 옛 보관은 예배를 고쳤는지 알 수 없다 — 지금 값을 그대로 둔다
              const touched =
                saved.worship !== undefined &&
                saved.worshipBase !== undefined &&
                JSON.stringify(saved.worship) !== JSON.stringify(saved.worshipBase);
              if (saved.worship && touched) {
                if (JSON.stringify(saved.worshipSeen ?? []) === JSON.stringify(worshipSeen))
                  form.setFieldValue('worship', saved.worship);
                else
                  toast.add({
                    type: 'warning',
                    title: '예배 시간표가 그사이 바뀌어 예배는 지금 값으로 두었습니다.',
                  });
              }
            })
          }
        />
      )}

      <EditWithPreview
        payload={payload}
        empty="사진을 한 장 이상 올리면 부서 페이지가 여기에 보입니다."
        title={`${name} 페이지 미리보기`}
        target={TAB_TARGET[tab]}
        spot={TAB_SPOT[tab]}
        tabKey={tab}
        spotOf={spotOf}
      >
        <Card>
          <Tabs value={tab} onValueChange={t => setTab(asTab(t))}>
            <CardHeader>
              <TabsList className="w-full">
                <TabsTrigger value="top">첫 화면</TabsTrigger>
                <TabsTrigger value="worship">예배</TabsTrigger>
                <TabsTrigger value="intro">소개</TabsTrigger>
                <TabsTrigger value="staff">담당자</TabsTrigger>
                <TabsTrigger value="photos">사진</TabsTrigger>
              </TabsList>
            </CardHeader>
            <CardContent>
              {/* 탭을 옮겨도 칸이 남아 있게(keepMounted) — 고치던 값 · 올리는 중인 사진이 사라지지 않게 */}
              <TabsContent value="top" keepMounted>
                <FieldGroup>
                  <form.Field name="tagline">
                    {field => (
                      <TextField
                        field={field}
                        id="dept-tagline"
                        label="사진 위 한 줄"
                        required
                        max={100}
                      />
                    )}
                  </form.Field>
                </FieldGroup>
              </TabsContent>
              <TabsContent value="worship" keepMounted>
                <FieldGroup>
                  {/* «예배 시간표» 화면과 같은 값 — 여기서 고치면 홈 · 찾아오시는 길의 시간표도 바뀐다 */}
                  <form.Field name="worship">
                    {field => (
                      <WorshipRowsEditor
                        idPrefix="dept-worship"
                        caption={`${name} 예배`}
                        layout="compact"
                        rows={field.state.value}
                        onChange={next => field.handleChange(next)}
                        showErrors={attempted}
                        disabled={life.submitting}
                        newName={name}
                      />
                    )}
                  </form.Field>

                  <form.Field name="ages">
                    {field => (
                      <TextField field={field} id="dept-ages" label="대상 나이" required max={50} />
                    )}
                  </form.Field>
                </FieldGroup>
              </TabsContent>
              <TabsContent value="intro" keepMounted>
                <FieldGroup>
                  <form.Field name="intro">
                    {field => (
                      <TextField
                        field={field}
                        id="dept-intro"
                        label="소개 글"
                        required
                        multiline
                        max={3000}
                      />
                    )}
                  </form.Field>
                  <form.Field name="extra">
                    {field => (
                      <TextField field={field} id="dept-extra" label="맨 아래 한 줄" max={300} />
                    )}
                  </form.Field>
                </FieldGroup>
              </TabsContent>
              <TabsContent value="staff" keepMounted>
                <form.Field name="staff" mode="array">
                  {list => (
                    <FieldGroup>
                      <SortableArea
                        ids={list.state.value.map(s => s.key)}
                        nameOf={key => {
                          const at = list.state.value.findIndex(s => s.key === key);
                          return list.state.value[at]?.name || `${at + 1}번째 담당자`;
                        }}
                        onMove={(i, j) => {
                          // 끌어서 옮기면 손잡이에 포커스를 둔다(알림은 dnd-kit 이 한다)
                          focusNext.current = `${list.state.value[i].key}:grip`;
                          list.moveValue(i, j);
                        }}
                        disabled={life.submitting}
                      >
                        {list.state.value.map((s, i) => (
                          <SortableItem key={s.key} id={s.key} as="div">
                            <FieldSet className="bg-card rounded-lg border p-4">
                              {/* 칸 이름(이름 · 직분 …)이 담당자마다 같다 — 낭독기가 몇 번째 담당자의 칸인지 알게 */}
                              <FieldLegend variant="label" className="sr-only">
                                {i + 1}번째 담당자
                              </FieldLegend>
                              <div className="flex items-center justify-between gap-2">
                                <span aria-hidden className="text-sm font-medium">
                                  {i + 1}
                                </span>
                                <div className="flex gap-1">
                                  <SortHandle
                                    label={`${i + 1}번째 담당자 순서 옮기기`}
                                    buttonRef={staffRef(`${s.key}:grip`)}
                                  />
                                  <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    aria-label={`${i + 1}번째 담당자 위로`}
                                    disabled={i === 0 || life.submitting}
                                    ref={staffRef(`${s.key}:up`)}
                                    onClick={() => {
                                      focusNext.current = `${s.key}:${i - 1 === 0 ? 'down' : 'up'}`;
                                      setNote(n => ({
                                        text: `${i + 1}번째 담당자를 ${i}번째로`,
                                        seq: n.seq + 1,
                                      }));
                                      list.moveValue(i, i - 1);
                                    }}
                                  >
                                    <ArrowUpIcon />
                                  </Button>
                                  <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    aria-label={`${i + 1}번째 담당자 아래로`}
                                    disabled={i === list.state.value.length - 1 || life.submitting}
                                    ref={staffRef(`${s.key}:down`)}
                                    onClick={() => {
                                      const last = list.state.value.length - 1;
                                      focusNext.current = `${s.key}:${i + 1 === last ? 'up' : 'down'}`;
                                      setNote(n => ({
                                        text: `${i + 1}번째 담당자를 ${i + 2}번째로`,
                                        seq: n.seq + 1,
                                      }));
                                      list.moveValue(i, i + 1);
                                    }}
                                  >
                                    <ArrowDownIcon />
                                  </Button>
                                  <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="destructive"
                                    aria-label={`${i + 1}번째 담당자 빼기`}
                                    disabled={life.submitting}
                                    ref={staffRef(`${s.key}:remove`)}
                                    onClick={() => {
                                      const rest = list.state.value.filter((_, k) => k !== i);
                                      const next = rest[Math.min(i, rest.length - 1)];
                                      focusNext.current = next ? `${next.key}:remove` : 'add';
                                      setNote(n => ({
                                        text: `${i + 1}번째 담당자를 뺐습니다`,
                                        seq: n.seq + 1,
                                      }));
                                      list.removeValue(i);
                                    }}
                                  >
                                    <XIcon />
                                  </Button>
                                </div>
                              </div>
                              <div className="grid gap-6 sm:grid-cols-2">
                                <form.Field name={`staff[${i}].name`}>
                                  {field => (
                                    <TextField
                                      field={field}
                                      id={`dept-staff-${s.key}-name`}
                                      label="이름"
                                      required
                                      max={50}
                                    />
                                  )}
                                </form.Field>
                                <form.Field name={`staff[${i}].roleId`}>
                                  {field => {
                                    const invalid = !field.state.meta.isValid || undefined;
                                    const id = `dept-staff-${s.key}-role`;
                                    return (
                                      <Field data-invalid={invalid}>
                                        <FieldLabel htmlFor={id}>
                                          직분 <RequiredMark />
                                        </FieldLabel>
                                        <Select
                                          items={roles}
                                          value={field.state.value || null}
                                          onValueChange={next =>
                                            field.handleChange(String(next ?? ''))
                                          }
                                        >
                                          <SelectTrigger
                                            id={id}
                                            aria-invalid={invalid}
                                            className="w-full"
                                          >
                                            <SelectValue placeholder="직분" />
                                          </SelectTrigger>
                                          <SelectContent alignItemWithTrigger={false} align="start">
                                            <SelectGroup>
                                              {roles.map(r => (
                                                <SelectItem key={r.value} value={r.value}>
                                                  {r.label}
                                                </SelectItem>
                                              ))}
                                            </SelectGroup>
                                          </SelectContent>
                                        </Select>
                                        <FieldError errors={field.state.meta.errors} />
                                      </Field>
                                    );
                                  }}
                                </form.Field>
                              </div>
                              <form.Field name={`staff[${i}].greeting`}>
                                {field => (
                                  <TextField
                                    field={field}
                                    id={`dept-staff-${s.key}-greeting`}
                                    label="인사말"
                                    multiline
                                    max={1000}
                                  />
                                )}
                              </form.Field>
                              <form.Field name={`staff[${i}].photo`}>
                                {field => (
                                  <Field data-invalid={!field.state.meta.isValid || undefined}>
                                    <FieldLabel
                                      id={`dept-staff-${s.key}-photo-label`}
                                      htmlFor={`dept-staff-${s.key}-photo`}
                                    >
                                      사진
                                    </FieldLabel>
                                    <FileListField
                                      id={`dept-staff-${s.key}-photo`}
                                      labelId={`dept-staff-${s.key}-photo-label`}
                                      menuKey="departments"
                                      kinds={['IMAGE']}
                                      max={1}
                                      itemLabel="번째 사진"
                                      variants
                                      value={field.state.value}
                                      onChange={next => field.handleChange(next)}
                                      onBusyChange={onBusy(s.key)}
                                      disabled={life.submitting}
                                      invalid={!field.state.meta.isValid}
                                    />
                                    <FieldError errors={field.state.meta.errors} />
                                  </Field>
                                )}
                              </form.Field>
                            </FieldSet>
                          </SortableItem>
                        ))}
                      </SortableArea>
                      <FieldError errors={list.state.meta.errors} />
                      <p aria-live="polite" className="sr-only">
                        <span key={note.seq}>{note.text}</span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {list.state.value.length < MAX_DEPARTMENT_STAFF && (
                          <Button
                            id="dept-staff-add"
                            type="button"
                            variant="outline"
                            className="self-start"
                            disabled={life.submitting}
                            onClick={() =>
                              list.pushValue({
                                key: newKey(),
                                id: null,
                                name: '',
                                roleId: '',
                                greeting: '',
                                photo: [],
                              })
                            }
                          >
                            <PlusIcon data-icon="inline-start" />
                            담당자 더하기
                          </Button>
                        )}
                        {roleEditor}
                      </div>
                    </FieldGroup>
                  )}
                </form.Field>
              </TabsContent>
              <TabsContent value="photos" keepMounted>
                <form.Field name="photos">
                  {field => (
                    <Field data-invalid={!field.state.meta.isValid || undefined}>
                      <FieldLabel id="dept-photos-label" htmlFor="dept-photos">
                        사진 <RequiredMark />
                      </FieldLabel>
                      <FileListField
                        id="dept-photos"
                        labelId="dept-photos-label"
                        menuKey="departments"
                        kinds={['IMAGE']}
                        max={MAX_DEPARTMENT_PHOTOS}
                        itemLabel="번째 사진"
                        variants
                        withAlt
                        value={field.state.value}
                        onChange={next => field.handleChange(next)}
                        onBusyChange={onBusy('photos')}
                        disabled={life.submitting}
                        invalid={!field.state.meta.isValid}
                      />
                      <FieldError errors={field.state.meta.errors} />
                    </Field>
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
        extra={payload && <PreviewDialog payload={payload} disabled={uploading} />}
      />
    </form>
  );
};
