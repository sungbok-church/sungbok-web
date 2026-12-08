'use client';

// 미리보기 틀의 한 메뉴 화면 — 메뉴마다 파일을 나눠 그 메뉴의 공개 부품만 받는다(PreviewFrame 의 useView, 2026-12-08 점검 — 전에는
// 틀 하나가 13종을 모두 받았다). 저장 전 값을 공개 화면과 같은 변환으로 그린다.
import type { PreviewPayload } from '@/domains/admin/lib/preview';
import { formatKoTime, WORSHIP_DAY_LABEL } from '@/domains/home/api/worshipSchedule';
import { toDepartmentPage } from '@/domains/next-generation/api/departmentPage';
import { DepartmentPage } from '@/domains/next-generation/components/widgets/DepartmentPage';
import { readSupabaseEnv } from '@/shared/api/supabase/env';

export default function DepartmentsPreview({
  payload,
}: {
  payload: Extract<PreviewPayload, { menu: 'departments' }>;
}) {
  const v = payload.values;
  // 예배 안내는 고치는 중인 줄(시각이 빈 줄은 뺀다)
  const deptWorship = v.worship.flatMap(w =>
    /^\d{2}:\d{2}$/.test(w.startsAt)
      ? [{ day: WORSHIP_DAY_LABEL[w.day], time: formatKoTime(w.startsAt), place: w.place }]
      : []
  );
  const page = toDepartmentPage(v.slug, readSupabaseEnv()?.url ?? '', deptWorship, {
    ...v,
    extra: v.extra.trim() || null,
    staff: v.staff.map(s => ({ ...s, greeting: s.greeting.trim() || null })),
  });
  return page.photos.length > 0 ? <DepartmentPage {...page} /> : null;
}
