'use client';

// 시안 0 — 지금 화면(실제 위젯에 가짜 값). 저장 단추는 누르지 말 것(서버로 간다 — 로컬 DB 만).
import { DetailList } from '@/domains/admin/components/features/Detail/DetailList';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { ContentStatusBadge } from '@/domains/admin/components/features/StatusBadge';
import { DepartmentForm } from '@/domains/admin/components/widgets/DepartmentForm';
import { HomeHeroForm } from '@/domains/admin/components/widgets/HomeHeroForm';
import { ResourceForm } from '@/domains/admin/components/widgets/ResourceForm';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { ExternalLinkIcon, PencilIcon } from 'lucide-react';

import { DEPT, HERO, RESOURCE, type Screen } from './data';

const ROLE_OPTIONS = [
  { value: 'r1', label: '전도사' },
  { value: 'r2', label: '부장' },
];
const NOW = '2026-11-29T11:14:00Z';

// 폼은 처음 값이 바뀌면 다시 맞춘다 — 그릴 때마다 새 객체를 넘기면 끝없이 다시 그리므로 한 번만 만든다
const DEPT_INITIAL = {
  ages: DEPT.ages,
  tagline: DEPT.tagline,
  intro: DEPT.intro,
  extra: DEPT.extra,
  photos: [],
  staff: DEPT.staff.map((s, i) => ({
    key: `s${i}`,
    id: null,
    name: s.name,
    roleId: i === 0 ? 'r1' : 'r2',
    greeting: s.greeting,
    photo: [],
  })),
};
const HERO_INITIAL = { kind: HERO.kind, photo: [], video: HERO.video, youthVideo: HERO.lpVideo };
const SERIES_BY_SECTION = {
  SUNDAY: [{ value: 's1', label: RESOURCE.series }],
  SERIES: [],
  SEASONAL: [],
};
const EDITING = {
  id: '01a00000-0000-7000-8000-000000000068',
  updatedAt: NOW,
  status: 'PUBLISHED' as const,
};
const RESOURCE_INITIAL = {
  section: 'SUNDAY' as const,
  seriesId: 's1',
  episode: RESOURCE.episode,
  title: RESOURCE.title,
  date: RESOURCE.date,
  year: RESOURCE.year,
  passage: RESOURCE.passage,
  file: [],
  pages: [],
  videos: RESOURCE.videos,
};

export const Current = ({ screen }: { screen: Screen }) => {
  if (screen === 'dept')
    return (
      <>
        <PageHeader title={DEPT.name} />
        <DepartmentForm
          userId="preview"
          slug="kindergarten"
          updatedAt={NOW}
          cancelHref="/admin/form-preview"
          roles={ROLE_OPTIONS}
          initial={DEPT_INITIAL}
        />
      </>
    );
  if (screen === 'hero')
    return (
      <>
        <PageHeader title="홈 히어로" />
        <HomeHeroForm userId="preview" updatedAt={NOW} initial={HERO_INITIAL} />
      </>
    );
  if (screen === 'resource')
    return (
      <>
        <PageHeader title={RESOURCE.title} />
        <ResourceForm
          userId="preview"
          canAddSeries={false}
          seriesBySection={SERIES_BY_SECTION}
          editing={EDITING}
          initial={RESOURCE_INITIAL}
        />
      </>
    );
  // 상세 — 지금 화면과 같은 짜임(머리 · 값 목록 카드 · 쪽 그림 카드 · 수정 시각)
  return (
    <>
      <PageHeader
        title={RESOURCE.title}
        badge={<ContentStatusBadge status="PUBLISHED" />}
        actions={
          <>
            <Button variant="outline">
              <ExternalLinkIcon data-icon="inline-start" />
              사이트에서 보기
            </Button>
            <Button>
              <PencilIcon data-icon="inline-start" />
              수정
            </Button>
          </>
        }
      />
      <Card>
        <CardContent>
          <DetailList
            items={[
              { label: '분류', value: RESOURCE.section },
              { label: '묶음', value: `${RESOURCE.series} ${RESOURCE.episode}회` },
              { label: '날짜', value: RESOURCE.date },
              { label: '본문', value: RESOURCE.passage },
              { label: '원본', value: RESOURCE.file.name },
              { label: '설교 영상', value: RESOURCE.videoTitle },
              { label: '주소 번호', value: RESOURCE.slug },
            ]}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>쪽 그림 {RESOURCE.pages}장</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="m-0 grid list-none grid-cols-2 gap-4 p-0 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: RESOURCE.pages }, (_, i) => (
              <li key={i} className="bg-muted aspect-[1/1.414] rounded-md border" />
            ))}
          </ol>
        </CardContent>
      </Card>
      <p className="text-muted-foreground m-0 text-xs">수정 {RESOURCE.updated}</p>
    </>
  );
};
