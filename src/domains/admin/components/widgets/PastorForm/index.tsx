'use client';

import { savePastor } from '@/domains/admin/api/actions/pastorActions';
import type { PastorValues } from '@/domains/admin/api/server/pastor.server';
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
import { useContentFormLifecycle } from '@/domains/admin/hooks/useContentFormLifecycle';
import { tabForErrors, tabForServerError } from '@/domains/admin/lib/errorTab';
import { pastorSaveSchema } from '@/domains/admin/lib/input/pastorInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import type { PreviewPayload, PreviewSpot } from '@/domains/admin/lib/preview';
import { spotTable } from '@/domains/admin/lib/previewSpot';
import { PASTOR_ROLE_LABEL, type PastorRole } from '@/domains/about/api/pastors';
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
import { useCallback, useState } from 'react';

type Tab = 'photo' | 'letter' | 'sign';
const TABS: readonly Tab[] = ['letter', 'photo', 'sign'];
const asTab = (t: unknown): Tab => (TABS.includes(t as Tab) ? (t as Tab) : 'letter');
const tabOfField = (name: string): Tab =>
  name === 'photo' ? 'photo' : name === 'name' || name === 'sign' ? 'sign' : 'letter';

/** 미리보기에 표시할 자리 — 탭마다, 칸마다(편지지의 그 자리에 테두리 + 칸 이름) */
const TAB_SPOT: Record<Tab, PreviewSpot> = {
  letter: { name: 'letter', label: '인사말' },
  photo: { name: 'photo', label: '사진' },
  sign: { name: 'signoff', label: '이름 · 서명' },
};
const spotOf = spotTable({
  'pastor-salutation': { name: 'salutation', label: '첫 줄' },
  'pastor-headline': { name: 'headline', label: '큰 글' },
  'pastor-greeting': { name: 'greeting', label: '인사말' },
  'pastor-photo': { name: 'photo', label: '사진' },
  'pastor-name': { name: 'signoff', label: '이름' },
  'pastor-sign': { name: 'signoff', label: '서명' },
});

const formSchema = pastorSaveSchema.omit({ updatedAt: true });

/** 그림 한 장 칸(사진 · 서명) — 비우면 기본 그림(지금 홈페이지의 그림) */
const ImageField = ({
  id,
  label,
  field,
  disabled,
  onBusyChange,
  hint,
}: {
  id: string;
  label: string;
  /** 덧붙일 한마디(서명 — 바탕이 투명한 그림) */
  hint?: string;
  field: {
    state: { value: PastorValues['photo']; meta: { isValid: boolean; errors: unknown[] } };
    handleChange: (v: PastorValues['photo']) => void;
  };
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
}) => (
  <Field data-invalid={!field.state.meta.isValid || undefined}>
    <FieldLabel id={`${id}-label`} htmlFor={id}>
      {label}
    </FieldLabel>
    <FileListField
      id={id}
      labelId={`${id}-label`}
      menuKey="pastors"
      kinds={['IMAGE']}
      max={1}
      itemLabel={`번째 ${label}`}
      variants
      value={field.state.value}
      onChange={next => field.handleChange(next)}
      onBusyChange={onBusyChange}
      disabled={disabled}
      invalid={!field.state.meta.isValid}
    />
    <FieldDescription>
      비우면 기본 {label}이 보입니다.{hint && ` ${hint}`}
    </FieldDescription>
    <FieldError errors={field.state.meta.errors as never} />
  </Field>
);

/**
 * 원로목사 · 담임목사 고치기(2026-12-07 — ADR 0035 · 설계 2026-12-07 3.5, C안). 왼쪽은 고치는 값 그대로의 편지지, 오른쪽은 탭
 * 셋(사진 · 인사말 · 이름 · 서명). 설정이라 저장하면 바로 공개된다. 담임목사 값은 홈 «담임목사 인사» · 섬기는 이들 · 꼬리말도 쓴다.
 */
export const PastorForm = ({
  userId,
  role,
  rolePath,
  updatedAt,
  initial,
}: {
  userId: string;
  role: PastorRole;
  /** 주소의 직분(lead · emeritus) */
  rolePath: string;
  updatedAt: string;
  initial: PastorValues;
}) => {
  const [busy, setBusy] = useState({ photo: false, sign: false });
  const onBusy = useCallback(
    (key: 'photo' | 'sign') => (b: boolean) =>
      setBusy(prev => (prev[key] === b ? prev : { ...prev, [key]: b })),
    []
  );
  const uploading = busy.photo || busy.sign;
  const [tab, setTab] = useState<Tab>('letter');
  const viewHref = `/admin/pastors/${rolePath}`;
  const form = useForm({
    defaultValues: initial,
    validators: {
      onSubmit: ({ value }) => {
        const result = zodFormValidator(formSchema)({ value });
        const open = tabForErrors(Object.keys(result?.fields ?? {}), tab, tabOfField);
        if (open) setTab(open);
        return result;
      },
    },
    onSubmit: async ({ value }) => {
      const result = await savePastor(rolePath, { ...value, updatedAt });
      if (!result.ok) {
        applyServerErrors(result, serverFieldError(form));
        const open = tabForServerError(result, tabOfField);
        if (open) setTab(open);
      } else life.finish(value, viewHref);
      notifyResult(result);
    },
  });
  const life = useContentFormLifecycle<PastorValues>({
    form,
    userId,
    formKey: `pastors:${rolePath}`,
    editing: true,
    draftEnabled: true,
    busy: uploading,
    requireChange: true,
  });
  const { canSave, saveAsIs, draft } = life;
  const values = useStore(form.store, s => s.values);
  const payload: PreviewPayload = {
    menu: 'pastors',
    values: {
      role,
      name: values.name,
      salutation: values.salutation,
      headline: values.headline,
      greeting: values.greeting,
      photo: values.photo[0] ?? null,
      sign: values.sign[0] ?? null,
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
              for (const k of ['name', 'salutation', 'headline', 'greeting'] as const)
                if (typeof saved[k] === 'string') form.setFieldValue(k, saved[k]);
              if (saved.photo) form.setFieldValue('photo', saved.photo);
              if (saved.sign) form.setFieldValue('sign', saved.sign);
            })
          }
        />
      )}
      <EditWithPreview
        payload={payload}
        title={`${PASTOR_ROLE_LABEL[role]} 소개 미리보기`}
        spot={TAB_SPOT[tab]}
        tabKey={tab}
        spotOf={spotOf}
      >
        <Card>
          <Tabs value={tab} onValueChange={t => setTab(asTab(t))}>
            <CardHeader>
              <TabsList className="w-full">
                <TabsTrigger value="letter">인사말</TabsTrigger>
                <TabsTrigger value="photo">사진</TabsTrigger>
                <TabsTrigger value="sign">이름 · 서명</TabsTrigger>
              </TabsList>
            </CardHeader>
            <CardContent>
              {/* 탭을 옮겨도 칸이 남아 있게(keepMounted) — 올리는 중인 그림 · 고치던 글이 사라지지 않게 */}
              <TabsContent value="photo" keepMounted>
                <form.Field name="photo">
                  {field => (
                    <ImageField
                      id="pastor-photo"
                      label="사진"
                      field={field}
                      disabled={life.submitting}
                      onBusyChange={onBusy('photo')}
                    />
                  )}
                </form.Field>
              </TabsContent>
              <TabsContent value="letter" keepMounted>
                <FieldGroup>
                  <form.Field name="salutation">
                    {field => (
                      <TextField
                        field={field}
                        id="pastor-salutation"
                        label="첫 줄"
                        required
                        max={20}
                      />
                    )}
                  </form.Field>
                  <form.Field name="headline">
                    {field => (
                      <TextField
                        field={field}
                        id="pastor-headline"
                        label="큰 글"
                        required
                        max={120}
                        description={
                          role === 'LEAD'
                            ? '홈 «담임목사 인사» 에는 세 줄까지 보입니다.'
                            : undefined
                        }
                      />
                    )}
                  </form.Field>
                  <form.Field name="greeting">
                    {field => (
                      <TextField
                        field={field}
                        id="pastor-greeting"
                        label="인사말"
                        required
                        multiline
                        max={3000}
                        description={
                          role === 'LEAD'
                            ? '빈 줄을 넣으면 문단이 나뉩니다. 마지막 문단은 홈 «담임목사 인사» 에 세 줄까지 나옵니다.'
                            : '빈 줄을 넣으면 문단이 나뉩니다.'
                        }
                      />
                    )}
                  </form.Field>
                </FieldGroup>
              </TabsContent>
              <TabsContent value="sign" keepMounted>
                <FieldGroup>
                  <form.Field name="name">
                    {field => (
                      <TextField field={field} id="pastor-name" label="이름" required max={20} />
                    )}
                  </form.Field>
                  <form.Field name="sign">
                    {field => (
                      <ImageField
                        id="pastor-sign"
                        label="서명"
                        hint="바탕이 투명한 그림(PNG)이 좋습니다."
                        field={field}
                        disabled={life.submitting}
                        onBusyChange={onBusy('sign')}
                      />
                    )}
                  </form.Field>
                </FieldGroup>
              </TabsContent>
            </CardContent>
          </Tabs>
        </Card>
      </EditWithPreview>

      <FormActions
        submitting={life.submitting}
        canSubmit={canSave}
        cancelHref={viewHref}
        extra={<PreviewDialog payload={payload} disabled={uploading} />}
      />
    </form>
  );
};
