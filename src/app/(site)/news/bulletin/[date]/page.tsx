import { issueLabel, issueLongDate } from '@/domains/news/api/bulletinList';
import { newsRepository } from '@/domains/news/api/newsRepository';
import { BulletinPage } from '@/domains/news/components/widgets/BulletinPage';
import type { Metadata } from 'next';
import { oneBuildParam } from '@/shared/lib/buildParams';
import { notFound } from 'next/navigation';
import { toIssueRef } from '@/domains/news/api/newsModel';
import { pageMetadata, photoOgImage } from '@/shared/lib/seo';

type Props = { params: Promise<{ date: string }> };

// 주보 화면에서 다른 호를 고르면 여기로 옮긴다(공유 · 새로고침 주소이기도 하다). 빌드 때는 최신 호 한 장만 만들고
// 나머지는 처음 열릴 때 만든다(ADR 0024 — Cache Components 는 빈 목록이 안 된다, oneBuildParam)
export const generateStaticParams = () =>
  oneBuildParam('date', async () => (await newsRepository.issues())[0]?.id);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { date } = await params;
  const issue = (await newsRepository.issues()).find(i => i.id === date);
  const path = `/news/bulletin/${date}`;
  if (!issue) return pageMetadata({ title: '주보 | 성복교회', path });
  return pageMetadata({
    title: `${issueLabel(issue.date)} | 주보 | 성복교회`,
    description: `성복교회 ${issueLongDate(issue.date)} 주일 주보입니다.`,
    path,
    image: photoOgImage(issue.pages[0], issueLabel(issue.date)),
  });
}

// 주보 한 호 — 같은 화면(BulletinPage)이 이 호를 펼친다. 없는 날짜는 404.
export default async function Page({ params }: Props) {
  const { date } = await params;
  const issues = await newsRepository.issues();
  const issue = issues.find(i => i.id === date);
  if (!issue) notFound();
  // 목록은 날짜만, 쪽 그림은 이 호만 보낸다(최적화 R5 — 호가 쌓여도 화면이 커지지 않게)
  return <BulletinPage issues={issues.map(toIssueRef)} issue={issue} basePath="/news/bulletin" />;
}
