'use client';

// 미리보기 틀의 한 메뉴 화면 — 메뉴마다 파일을 나눠 그 메뉴의 공개 부품만 받는다(PreviewFrame 의 useView, 2026-12-08 점검 — 전에는
// 틀 하나가 13종을 모두 받았다). 저장 전 값을 공개 화면과 같은 변환으로 그린다.
import type { PreviewPayload } from '@/domains/admin/lib/preview';
import { FirstVisitSection } from '@/domains/home/components/widgets/FirstVisit';
import { GUIDE_TITLE, GuideLists } from '@/domains/home/components/widgets/FirstVisit/GuideLists';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { toUploadedPhoto } from '@/shared/lib/uploadedPhoto';

export default function NewcomerGuidePreview({
  payload,
}: {
  payload: Extract<PreviewPayload, { menu: 'newcomer-guide' }>;
}) {
  const v = payload.values;
  const bg = v.bg ? toUploadedPhoto(readSupabaseEnv()?.url ?? '', v.bg) : null;
  // 홈 «처음 오신 분께» 섹션 + 그 단추가 여는 창의 «새가족 과정 안내»(공개 홈에서는 떠 있는 창 — 여기서는 섹션 아래에 펼쳐 둔다)
  return (
    <>
      <FirstVisitSection guide={{ ...v, bg }} address={v.address} onOpen={() => {}} />
      <div className="bg-b1-bg px-[6vw] py-12">
        <div className="bg-b1-surface mx-auto flex max-w-[390px] flex-col overflow-hidden rounded-2xl shadow-2xl">
          <div className="border-b1-border text-b1-text text-body-sm flex min-h-[4.5rem] items-center border-b px-5 font-bold">
            {GUIDE_TITLE}
          </div>
          <div className="flex flex-col gap-6 px-5 py-5">
            <GuideLists steps={v.steps} weeks={v.weeks} />
          </div>
        </div>
      </div>
    </>
  );
}
