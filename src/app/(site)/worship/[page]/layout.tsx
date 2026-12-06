import { siteMenuPageRoute } from '@/shared/components/layout/SiteMenuRoute';

// 예배의 분류(주일예배 · 금요 …)는 관리자에서 더하는 영상 분류다(ADR 0034) — 분류가 없거나 꺼지면 404 · 제목은 분류 이름
const route = siteMenuPageRoute('worship');
export const generateMetadata = route.generateMetadata;
export default route.Layout;
