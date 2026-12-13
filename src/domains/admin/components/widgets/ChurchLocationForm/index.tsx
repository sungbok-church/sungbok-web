'use client';

import { saveChurchLocation } from '@/domains/admin/api/actions/churchLocationActions';
import type { ChurchLocationValues } from '@/domains/admin/api/server/churchLocation.server';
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
import { useContentFormLifecycle } from '@/domains/admin/hooks/useContentFormLifecycle';
import { churchLocationSaveSchema } from '@/domains/admin/lib/input/churchLocationInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import type { PreviewPayload } from '@/domains/admin/lib/preview';
import { spotTable } from '@/domains/admin/lib/previewSpot';
import { Card, CardContent } from '@/shared/components/ui/card';
import { FieldGroup, FieldSeparator } from '@/shared/components/ui/field';
import { useForm, useStore } from '@tanstack/react-form';
import { useEffect, useState } from 'react';

const formSchema = churchLocationSaveSchema.omit({ updatedAt: true });
/** 미리보기에 표시할 자리 — 칸마다(주소 줄 · 주차 · 대중교통 · 전화 카드). 이메일은 이 화면에 보이지 않는다(꼬리말) */
const spotOf = spotTable({
  'loc-address': { name: 'address', label: '주소' },
  'loc-detail': { name: 'address', label: '건물' },
  'loc-parking': { name: 'parking', label: '주차' },
  'loc-transit': { name: 'transit', label: '대중교통' },
  'loc-phone': { name: 'phone', label: '전화' },
  'loc-hours': { name: 'phone', label: '응대 시간' },
  'loc-fax': { name: 'phone', label: '팩스' },
});

/** 여러 줄 칸(주차 · 대중교통 · 응대 시간)의 도움말 */
const LINES_HINT = '줄을 바꾸면 홈페이지에서도 줄이 바뀝니다.';

/**
 * 찾아오시는 길 고치기(2026-12-07 — ADR 0035 · 설계 2026-12-07 3.5, C안). 왼쪽은 고치는 값 그대로의 «오시는 길»(지도 · 주소 ·
 * 주차 · 대중교통 · 전화), 오른쪽은 칸. 같은 값을 꼬리말 · 홈 «처음 오신 분께» · 새가족 등록 창도 쓴다. 설정이라 저장하면 바로
 * 공개된다. 칸이 적어 탭 없이 한 패널(주소 / 주차 · 대중교통 / 전화).
 */
export const ChurchLocationForm = ({
  userId,
  updatedAt,
  initial,
  cancelHref,
}: {
  userId: string;
  updatedAt: string;
  initial: ChurchLocationValues;
  cancelHref: string;
}) => {
  const form = useForm({
    defaultValues: initial,
    validators: { onSubmit: zodFormValidator(formSchema) },
    onSubmit: async ({ value }) => {
      const result = await saveChurchLocation({ ...value, updatedAt });
      if (!result.ok) applyServerErrors(result, serverFieldError(form));
      // 저장하면 보기 화면으로(보기 → [수정] → 저장 → 보기)
      else life.finish(value, '/admin/location');
      notifyResult(result);
    },
  });
  // 저장 흐름(두 번 보내기 막기 · 나가기 확인 · 임시 보관 · Ctrl/⌘+S) — useContentFormLifecycle. 바뀐 것이 있을 때만 저장
  const life = useContentFormLifecycle<ChurchLocationValues>({
    form,
    userId,
    formKey: 'location',
    editing: true,
    draftEnabled: true,
    requireChange: true,
  });
  const { canSave, saveAsIs, draft } = life;
  const values = useStore(form.store, s => s.values);
  // 미리보기의 지도는 주소로 다시 받는다(약 1.8MB) — 주소는 치기를 멈춘 뒤에만 넘긴다(다른 칸은 바로)
  const [mapAddress, setMapAddress] = useState(values.address);
  useEffect(() => {
    const t = setTimeout(() => setMapAddress(values.address), 800);
    return () => clearTimeout(t);
  }, [values.address]);
  const payload: PreviewPayload = { menu: 'location', values: { ...values, address: mapAddress } };
  const KEYS = Object.keys(initial) as (keyof ChurchLocationValues)[];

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
              for (const k of KEYS)
                if (typeof saved[k] === 'string') form.setFieldValue(k, saved[k]);
            })
          }
        />
      )}
      <EditWithPreview payload={payload} title="찾아오시는 길 미리보기" spotOf={spotOf}>
        <Card>
          <CardContent>
            <FieldGroup>
              <form.Field name="address">
                {field => (
                  <TextField field={field} id="loc-address" label="주소" required max={100} />
                )}
              </form.Field>
              <form.Field name="addressDetail">
                {field => <TextField field={field} id="loc-detail" label="건물" max={60} />}
              </form.Field>
              <FieldSeparator />
              <form.Field name="parking">
                {field => (
                  <TextField
                    field={field}
                    id="loc-parking"
                    label="주차"
                    multiline
                    max={200}
                    description={LINES_HINT}
                  />
                )}
              </form.Field>
              <form.Field name="transit">
                {field => (
                  <TextField
                    field={field}
                    id="loc-transit"
                    label="대중교통"
                    multiline
                    max={200}
                    description={LINES_HINT}
                  />
                )}
              </form.Field>
              <FieldSeparator />
              <form.Field name="phone">
                {field => (
                  <TextField
                    field={field}
                    id="loc-phone"
                    label="전화"
                    required
                    max={20}
                    type="tel"
                    inputMode="tel"
                  />
                )}
              </form.Field>
              <form.Field name="phoneHours">
                {field => (
                  <TextField
                    field={field}
                    id="loc-hours"
                    label="응대 시간"
                    multiline
                    max={100}
                    description={LINES_HINT}
                  />
                )}
              </form.Field>
              <form.Field name="fax">
                {field => (
                  <TextField
                    field={field}
                    id="loc-fax"
                    label="팩스"
                    max={20}
                    type="tel"
                    inputMode="tel"
                    description="찾아오시는 길의 전화 아래에만 보입니다."
                  />
                )}
              </form.Field>
              <form.Field name="email">
                {field => (
                  <TextField
                    field={field}
                    id="loc-email"
                    label="이메일"
                    max={100}
                    type="email"
                    inputMode="email"
                    description="꼬리말 · 새가족 등록·문의 창에만 보입니다."
                  />
                )}
              </form.Field>
            </FieldGroup>
          </CardContent>
        </Card>
      </EditWithPreview>

      <FormActions
        submitting={life.submitting}
        canSubmit={canSave}
        cancelHref={cancelHref}
        extra={<PreviewDialog payload={payload} />}
      />
    </form>
  );
};
