import { newsRepository } from '@/domains/news/api/newsRepository';
import { BulletinPage } from '@/domains/news/components/widgets/BulletinPage';
import { toIssueRef } from '@/domains/news/api/newsModel';

// 주보(B안 «바로 읽기») — 최신 주보가 바로 펼쳐진다. 다른 호를 고르면 그 호의 페이지(./날짜)로 옮긴다(기록을 쌓지 않음 — useDetailSelect).
export default async function Page() {
  // 목록은 날짜만, 쪽 그림은 펼칠 최신 호만 보낸다(최적화 R5)
  const issues = await newsRepository.issues();
  return (
    <BulletinPage
      issues={issues.map(toIssueRef)}
      issue={issues[0] ?? null}
      basePath="/news/bulletin"
    />
  );
}
