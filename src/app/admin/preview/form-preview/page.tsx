import { AppProvider } from '@/app/_provider';
import { requireAdminUser } from '@/domains/admin/api/server/session.server';
import { HeroFrame } from '@/domains/admin/components/widgets/FormPreview/_variants/HeroFrame';
import { Footer } from '@/shared/components/layout/Footer';
import { Header } from '@/shared/components/layout/Header';
import { SiteNavProvider } from '@/shared/components/layout/SiteNavProvider';
import { siteNav } from '@/shared/config/siteNav';

// 시안 미리보기 틀(임시 — 고른 뒤 지운다) — /admin/form-preview 의 [미리보기] 창이 iframe 으로 연다.
// [menu] 틀과 같은 공개 틀(헤더 · 푸터)에 시안 값으로 홈 부품을 그린다. 메뉴는 코드 메뉴(시안이라 DB 를 읽지 않는다).
export const instant = false;

export default async function FormPreviewFramePage() {
  await requireAdminUser();
  return (
    <AppProvider>
      <SiteNavProvider nav={siteNav}>
        <Header />
        <main className="flex-1">
          <HeroFrame />
        </main>
        <Footer />
      </SiteNavProvider>
    </AppProvider>
  );
}
