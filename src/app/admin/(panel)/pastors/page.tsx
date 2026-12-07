import { redirect } from 'next/navigation';

// 원로 · 담임목사 — 메뉴 주소는 담임목사 보기로(왼쪽 메뉴는 «원로목사 · 담임목사» 두 줄이 바로 간다)
export default function AdminPastorsPage() {
  redirect('/admin/pastors/lead');
}
