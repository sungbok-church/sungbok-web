import { requirePermission } from '@/domains/admin/api/server/adminContext.server';
import { Deferred } from '@/domains/admin/components/features/Deferred';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { ResetAfterSave } from '@/domains/admin/components/features/ResetAfterSave';
import { FormScreenSkeleton } from '@/domains/admin/components/features/ScreenSkeleton';
import { HomeHeroForm } from '@/domains/admin/components/widgets/HomeHeroForm';

// 권한을 서버에서 확인해야 해 화면 전체가 오는 대로(Deferred — ADR 0027)
export const instant = true;

// 새 홈 히어로 모습(2026-12-01 시안 B) — 만든 모습은 «기본» 이 아니다. 홈에 보이려면 기간을 정하거나 목록 · 상세의 «기본으로 정하기».
export default function AdminHomeHeroNewPage() {
  return <Deferred content={newScreen()} fallback={<FormScreenSkeleton />} />;
}

const newScreen = async () => {
  const ctx = await requirePermission('home-hero', 'CREATE');
  return (
    <>
      <PageHeader title="새 첫 화면 모습" />
      {/* 만든 뒤 떠나면 다음에 올 때 빈 폼(ResetAfterSave) */}
      <ResetAfterSave>
        <HomeHeroForm
          userId={ctx.user.id}
          heroId={null}
          isDefault={false}
          updatedAt=""
          cancelHref="/admin/home-hero"
          initial={{
            name: '',
            periodOn: false,
            showFrom: '',
            showUntil: '',
            kind: 'PHOTO',
            photo: [],
            video: '',
          }}
        />
      </ResetAfterSave>
    </>
  );
};
