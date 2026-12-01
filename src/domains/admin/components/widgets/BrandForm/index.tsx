'use client';

import { saveBrand } from '@/domains/admin/api/actions/brandActions';
import type { AdminBrand } from '@/domains/admin/api/server/brand.server';
import { FormActions } from '@/domains/admin/components/features/AdminForm';
import { FileListField } from '@/domains/admin/components/features/FileListField';
import { BrandPreview } from '@/domains/admin/components/widgets/BrandPreview';
import { useAdminNavigate } from '@/domains/admin/hooks/useAdminNavigate';
import { useSaveShortcut, useUnsavedGuard } from '@/domains/admin/hooks/useFormGuards';
import { MEDIA_BUCKET } from '@/domains/admin/lib/fileUpload';
import { brandSaveSchema } from '@/domains/admin/lib/input/brandInput';
import type { FileItem } from '@/domains/admin/lib/input/fileInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import { toast } from '@/shared/components/ui/toast';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/shared/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/shared/components/ui/radio-group';
import { Separator } from '@/shared/components/ui/separator';
import { storagePublicUrl } from '@/shared/lib/storageUrl';
import { useState, useTransition } from 'react';

type Values = {
  logo: FileItem[];
  faviconFrom: 'LOGO' | 'OWN';
  favicon: FileItem[];
};

const same = (a: Values, b: Values) => JSON.stringify(a) === JSON.stringify(b);

/**
 * 로고 · 파비콘 고치기(2026-12-01 사용자 — 시안 A): 왼쪽은 쓰이는 곳 네 칸(고치는 값 그대로, 저장 전), 오른쪽 패널은 칸마다
 * 짧은 한 줄. 올려도 미리보기만 바뀌고 아래 [저장] 을 눌러야 사이트에 바뀐다. 저장하거나 [취소] 하면 보기 화면으로.
 */
export const BrandForm = ({ brand, cancelHref }: { brand: AdminBrand; cancelHref: string }) => {
  const navigate = useAdminNavigate();
  const initial: Values = {
    logo: brand.logo,
    faviconFrom: brand.faviconFrom,
    favicon: brand.favicon,
  };
  const [values, setValues] = useState(initial);
  // 두 칸을 따로 센다 — 한쪽이 끝났다고 다른 쪽이 올리는 중인데 [저장] 이 켜지지 않게(리뷰 2026-12-01)
  const [logoBusy, setLogoBusy] = useState(false);
  const [faviconBusy, setFaviconBusy] = useState(false);
  const [pending, startTransition] = useTransition();
  const dirty = !same(values, initial);
  // 파비콘 칸은 «따로 올리기» 일 때만 있다 — 사라진 칸이 남긴 «올리는 중» 은 세지 않는다
  const uploading = logoBusy || (values.faviconFrom === 'OWN' && faviconBusy);
  useUnsavedGuard(dirty || uploading);
  const set = (patch: Partial<Values>) => setValues(v => ({ ...v, ...patch }));

  const baseUrl = readSupabaseEnv()?.url ?? '';
  const urlOf = (items: FileItem[]) =>
    items[0] ? storagePublicUrl(baseUrl, MEDIA_BUCKET, items[0].path) : null;
  const logoUrl = urlOf(values.logo);
  const iconUrl = values.faviconFrom === 'LOGO' ? logoUrl : urlOf(values.favicon);

  const save = () => {
    if (!dirty || pending || uploading) return;
    const input = { ...values, updatedAt: brand.updatedAt };
    if (!brandSaveSchema.safeParse(input).success) {
      toast.add({ type: 'error', title: '로고 · 파비콘은 그림 한 장씩입니다.' });
      return;
    }
    startTransition(async () => {
      const result = await saveBrand(input);
      notifyResult(result);
      if (result.ok) navigate(cancelHref);
    });
  };
  useSaveShortcut(save);

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={e => {
        e.preventDefault();
        save();
      }}
    >
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <Card className="order-last lg:order-none">
          <CardHeader>
            <CardTitle>쓰이는 곳</CardTitle>
            <CardDescription>
              저장하기 전 모습입니다. 아래 [저장] 을 눌러야 사이트에 바뀝니다.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BrandPreview logo={logoUrl} icon={iconUrl} />
          </CardContent>
        </Card>

        <Card className="lg:sticky lg:top-20">
          <CardContent>
            <FieldGroup>
              <Field>
                <FieldLabel id="brand-logo-label" htmlFor="brand-logo">
                  로고
                </FieldLabel>
                <FieldDescription>홈페이지 · 관리자 화면 · 로그인 화면</FieldDescription>
                <FileListField
                  id="brand-logo"
                  labelId="brand-logo-label"
                  menuKey="brand"
                  kinds={['IMAGE']}
                  max={1}
                  itemLabel="번째 로고"
                  pickLabel="로고 올리기"
                  value={values.logo}
                  onChange={logo => set({ logo })}
                  onBusyChange={setLogoBusy}
                  disabled={pending}
                />
              </Field>
              <Separator />
              <FieldSet>
                <FieldLegend id="brand-favicon-label" variant="label">
                  파비콘
                </FieldLegend>
                <FieldDescription>브라우저 탭 · 휴대폰 아이콘</FieldDescription>
                <RadioGroup
                  value={values.faviconFrom}
                  onValueChange={v => set({ faviconFrom: v === 'LOGO' ? 'LOGO' : 'OWN' })}
                  // 올리는 중에 바꾸면 올리던 칸이 사라진다 — 끝날 때까지 막는다
                  disabled={pending || uploading}
                >
                  <Field orientation="horizontal">
                    <RadioGroupItem value="LOGO" id="brand-favicon-logo" />
                    <FieldLabel htmlFor="brand-favicon-logo" className="font-normal">
                      로고와 같게
                    </FieldLabel>
                  </Field>
                  <Field orientation="horizontal">
                    <RadioGroupItem value="OWN" id="brand-favicon-own" />
                    <FieldLabel htmlFor="brand-favicon-own" className="font-normal">
                      따로 올리기
                    </FieldLabel>
                  </Field>
                </RadioGroup>
                {values.faviconFrom === 'OWN' && (
                  <FileListField
                    id="brand-favicon"
                    labelId="brand-favicon-label"
                    menuKey="brand"
                    kinds={['IMAGE']}
                    max={1}
                    itemLabel="번째 파비콘"
                    pickLabel="파비콘 올리기"
                    value={values.favicon}
                    onChange={favicon => set({ favicon })}
                    onBusyChange={setFaviconBusy}
                    disabled={pending}
                  />
                )}
              </FieldSet>
            </FieldGroup>
          </CardContent>
        </Card>
      </div>
      <FormActions submitting={pending} canSubmit={dirty && !uploading} cancelHref={cancelHref} />
    </form>
  );
};
