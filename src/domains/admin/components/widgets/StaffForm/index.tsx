'use client';

import { saveStaff } from '@/domains/admin/api/actions/aboutListsActions';
import type { StaffMemberRow, StaffRoleTab } from '@/domains/admin/api/server/aboutLists.server';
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
import { tabForErrors } from '@/domains/admin/lib/errorTab';
import { MAX_STAFF, memberSchema } from '@/domains/admin/lib/input/aboutListsInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import type { PreviewPayload, PreviewSpot, PreviewTarget } from '@/domains/admin/lib/preview';
import { staffMemberShown } from '@/domains/admin/lib/previewSpot';
import { Card, CardContent, CardHeader } from '@/shared/components/ui/card';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/components/ui/field';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { useForm, useStore } from '@tanstack/react-form';
import { useCallback, useMemo, useState } from 'react';
import { z } from 'zod';

/** 폼 값 — 직분(공통코드 id)마다 한 칸(탭). 저장할 때 탭 순서(코드 순서)로 이어 붙인다 */
type Values = Record<string, StaffMemberRow[]>;

const newKey = () => `new-${crypto.randomUUID()}`;
/** 한 직함의 줄 수 한도 — 모두 합쳐 MAX_STAFF 를 넘지 않게 화면은 직함마다 30 */
const MAX_PER_ROLE = 30;

/**
 * 섬기는 이들 고치기(2026-12-07 — ADR 0035 · 설계 2026-12-07 3.5, C안). 왼쪽은 고치는 값 그대로의 명단, 오른쪽은 직분 탭(공통코드
 * STAFF_ROLE — 켜진 직분과, 꺼졌어도 명단이 가리키는 직분. 2026-12-08) — 사람마다 이름 · 담당(줄마다) · 사진 · 순서 · 더하기 · 빼기.
 * 사진을 올리지 않은 사람은 처음 홈페이지 사진(있으면). 맨 위 담임목사 칸은 «원로 · 담임목사» 에서 고친다. 설정이라 저장하면 바로
 * 공개된다. 직분이 하나 이상일 때만 그린다(없으면 화면이 안내).
 */
export const StaffForm = ({
  userId,
  updatedAt,
  initial,
  roles,
}: {
  userId: string;
  updatedAt: string;
  initial: StaffMemberRow[];
  roles: StaffRoleTab[];
}) => {
  const ids = useMemo(() => roles.map(r => r.id), [roles]);
  const formSchema = useMemo(
    () => z.object(Object.fromEntries(ids.map(id => [id, z.array(memberSchema)]))),
    [ids]
  );
  const asRole = (t: unknown): string => (ids.includes(t as string) ? (t as string) : ids[0]);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const onBusy = useCallback(
    (key: string) => (b: boolean) =>
      setBusy(prev => (prev[key] === b ? prev : { ...prev, [key]: b })),
    []
  );
  const [tab, setTab] = useState<string>(ids[0]);
  const form = useForm({
    defaultValues: Object.fromEntries(
      ids.map(id => [id, initial.filter(m => m.roleId === id)])
    ) as Values,
    validators: {
      onSubmit: ({ value }) => {
        const result = zodFormValidator(formSchema, { nested: ids })({ value });
        // 칸 이름의 첫 마디가 곧 직분(탭)
        const open = tabForErrors(Object.keys(result?.fields ?? {}), tab, asRole);
        if (open) setTab(open);
        return result;
      },
    },
    onSubmit: async ({ value }) => {
      const result = await saveStaff({ members: ids.flatMap(id => value[id] ?? []), updatedAt });
      if (!result.ok) applyServerErrors(result, serverFieldError(form));
      else life.finish(value, '/admin/staff');
      notifyResult(result);
    },
  });
  const values = useStore(form.store, s => s.values);
  const all = ids.flatMap(id => values[id] ?? []);
  // 지금 화면에 있는 줄만 센다 — 올리는 중에 그 사람을 빼도 저장이 막힌 채 남지 않게
  const uploading = all.some(m => busy[m.key]);
  const life = useContentFormLifecycle<Values>({
    form,
    userId,
    formKey: 'staff',
    editing: true,
    draftEnabled: true,
    busy: uploading,
    requireChange: true,
  });
  const { canSave, saveAsIs, draft } = life;
  const payload: PreviewPayload = {
    menu: 'staff',
    values: {
      roles: roles.map(r => ({ id: r.id, label: r.label })),
      members: all.map(m => ({
        roleId: m.roleId,
        name: m.name,
        duties: m.duties,
        photo: m.photo[0] ?? null,
        legacy: m.legacy,
      })),
    },
  };

  // 미리보기에 표시할 자리 — 탭은 그 직분의 첫 사람, 칸은 그 사람(직분 안에서 이름이 있는 줄의 순서 — 이름이 빈 줄은 그려지지 않는다)
  const roleLabel = roles.find(r => r.id === tab)?.label ?? '';
  const tabSpot: PreviewSpot | null = roleLabel ? { name: `staff-${tab}`, label: roleLabel } : null;
  const spotOf = (id: string): PreviewSpot | null => {
    const m = /^staff-(.+)-(name|duties|photo)$/.exec(id);
    if (!m) return null;
    const [, key, part] = m;
    for (const role of ids) {
      const n = (values[role] ?? []).filter(staffMemberShown).findIndex(r => r.key === key);
      if (n >= 0)
        return {
          name: `staff-${role}-${n + 1}`,
          label: part === 'name' ? '이름' : part === 'duties' ? '담당' : '사진',
        };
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
              for (const id of ids) if (saved[id]) form.setFieldValue(id, saved[id]);
            })
          }
        />
      )}
      <EditWithPreview
        payload={payload}
        title="섬기는 이들 미리보기"
        target={`staff-${tab}` satisfies PreviewTarget}
        spot={tabSpot}
        tabKey={tab}
        spotOf={spotOf}
        stickyPreview
      >
        <Card>
          <Tabs value={tab} onValueChange={t => setTab(asRole(t))}>
            <CardHeader>
              <TabsList className="w-full flex-wrap group-data-horizontal/tabs:h-auto">
                {roles.map(r => (
                  <TabsTrigger key={r.id} value={r.id}>
                    {r.label} {values[r.id]?.length ?? 0}
                  </TabsTrigger>
                ))}
              </TabsList>
            </CardHeader>
            <CardContent>
              {roles.map(({ id: role, label, active }) => (
                // 탭을 옮겨도 칸이 남아 있게(keepMounted) — 올리는 중인 사진 · 고치던 글이 사라지지 않게
                <TabsContent key={role} value={role} keepMounted>
                  <form.Field name={role} mode="array">
                    {list => (
                      <>
                        {!active && (
                          <p className="text-muted-foreground m-0 mb-4 text-sm">
                            «코드 관리» 에서 끈 직분입니다. 홈페이지에는 이 명단이 있는 동안
                            보입니다.
                          </p>
                        )}
                        {list.state.value.length === 0 && (
                          <p className="text-muted-foreground m-0 mb-4 text-sm">
                            사람이 없으면 홈페이지에 이 직분이 보이지 않습니다.
                          </p>
                        )}
                        <RowList
                          rows={list.state.value}
                          nameOf={r => r.name}
                          noun={label}
                          idPrefix={`staff-${role}`}
                          addLabel={`${label} 더하기`}
                          max={Math.min(
                            MAX_PER_ROLE,
                            MAX_STAFF - all.length + list.state.value.length
                          )}
                          allowEmpty
                          firstFieldId={key => `staff-${key}-name`}
                          disabled={life.submitting}
                          onMove={(i, j) => list.moveValue(i, j)}
                          onRemove={i => list.removeValue(i)}
                          onAdd={() =>
                            list.pushValue({
                              key: newKey(),
                              roleId: role,
                              name: '',
                              duties: '',
                              photo: [],
                              legacy: null,
                            })
                          }
                          error={<FieldError errors={list.state.meta.errors} />}
                        >
                          {(row, i) => (
                            <>
                              <form.Field name={`${role}[${i}].name`}>
                                {field => (
                                  <TextField
                                    field={field}
                                    id={`staff-${row.key}-name`}
                                    label="이름"
                                    required
                                    max={20}
                                  />
                                )}
                              </form.Field>
                              <form.Field name={`${role}[${i}].duties`}>
                                {field => (
                                  <TextField
                                    field={field}
                                    id={`staff-${row.key}-duties`}
                                    label="담당"
                                    multiline
                                    description="한 줄에 하나씩 적습니다(여섯 줄까지)."
                                  />
                                )}
                              </form.Field>
                              <form.Field name={`${role}[${i}].photo`}>
                                {field => (
                                  <Field data-invalid={!field.state.meta.isValid || undefined}>
                                    <FieldLabel
                                      id={`staff-${row.key}-photo-label`}
                                      htmlFor={`staff-${row.key}-photo`}
                                    >
                                      사진
                                    </FieldLabel>
                                    <FileListField
                                      id={`staff-${row.key}-photo`}
                                      labelId={`staff-${row.key}-photo-label`}
                                      menuKey="staff"
                                      kinds={['IMAGE']}
                                      max={1}
                                      itemLabel="번째 사진"
                                      variants
                                      value={field.state.value}
                                      onChange={next => field.handleChange(next)}
                                      onBusyChange={onBusy(row.key)}
                                      disabled={life.submitting}
                                      invalid={!field.state.meta.isValid}
                                    />
                                    <FieldDescription>
                                      {row.legacy
                                        ? '비우면 기본 사진이 보입니다.'
                                        : '비우면 사진 자리가 비어 보입니다.'}
                                    </FieldDescription>
                                    <FieldError errors={field.state.meta.errors} />
                                  </Field>
                                )}
                              </form.Field>
                            </>
                          )}
                        </RowList>
                      </>
                    )}
                  </form.Field>
                </TabsContent>
              ))}
            </CardContent>
          </Tabs>
        </Card>
      </EditWithPreview>

      <FormActions
        submitting={life.submitting}
        canSubmit={canSave}
        cancelHref="/admin/staff"
        extra={<PreviewDialog payload={payload} disabled={uploading} />}
      />
    </form>
  );
};
