'use client';

// 시안 B — 촘촘한 그리드 설정판. 카드 대신 한 판 위에 «구역 이름 열(좁게) | 칸 그리드»를 줄줄이. 짧은 칸은 한 줄에 여럿,
// 긴 글만 넓게. 저장 막대는 위에 붙는다(긴 화면에서 끝까지 내려가지 않게). 상세는 값 카드 그리드.
import { RequiredMark } from '@/domains/admin/components/features/AdminForm';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { ContentStatusBadge } from '@/domains/admin/components/features/StatusBadge';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Field, FieldGroup, FieldLabel } from '@/shared/components/ui/field';
import { Input } from '@/shared/components/ui/input';
import { Separator } from '@/shared/components/ui/separator';
import { Textarea } from '@/shared/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/shared/components/ui/toggle-group';
import { cn } from '@/shared/lib/utils';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ExternalLinkIcon,
  FileTextIcon,
  PencilIcon,
  PlusIcon,
  XIcon,
} from 'lucide-react';
import Image from 'next/image';
import { Fragment, type ReactNode, useState } from 'react';

import { DEPT, HERO, type Photo, RESOURCE, type Screen } from './data';

const Text = ({
  id,
  label,
  defaultValue,
  multiline,
  rows = 3,
  required,
  className,
}: {
  id: string;
  label: string;
  defaultValue: string;
  multiline?: boolean;
  rows?: number;
  required?: boolean;
  className?: string;
}) => (
  <Field className={className}>
    <FieldLabel htmlFor={id}>
      {label}
      {required && <RequiredMark />}
    </FieldLabel>
    {multiline ? (
      <Textarea id={id} defaultValue={defaultValue} rows={rows} />
    ) : (
      <Input id={id} defaultValue={defaultValue} />
    )}
  </Field>
);

const Tile = ({ photo, tag, className }: { photo: Photo; tag?: string; className?: string }) => (
  <figure className={cn('relative m-0 aspect-[4/3] overflow-hidden rounded-md border', className)}>
    <Image src={photo.src} alt={photo.alt} fill sizes="200px" className="object-cover" />
    {tag && (
      <Badge variant="default" className="absolute top-1.5 left-1.5">
        {tag}
      </Badge>
    )}
  </figure>
);

/** 한 판 — 구역마다 «이름 열 | 칸» 한 줄, 사이에 가는 선 */
const Board = ({ rows }: { rows: { title: string; count?: string; body: ReactNode }[] }) => (
  <Card>
    <CardContent className="flex flex-col">
      {rows.map((r, i) => (
        <Fragment key={r.title}>
          {i > 0 && <Separator className="my-6" />}
          <section className="grid gap-4 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-8">
            <h2 className="m-0 flex items-baseline gap-2 text-sm font-semibold">
              {r.title}
              {r.count && (
                <span className="text-muted-foreground font-normal tabular-nums">{r.count}</span>
              )}
            </h2>
            <div className="min-w-0">{r.body}</div>
          </section>
        </Fragment>
      ))}
    </CardContent>
  </Card>
);

/** 위에 붙는 저장 막대 */
const TopBar = ({ title, badge }: { title: string; badge?: ReactNode }) => (
  <div className="bg-background/95 sticky top-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
    <div className="flex min-w-0 items-center gap-2">
      <h1 className="m-0 truncate text-xl font-semibold tracking-tight">{title}</h1>
      {badge}
    </div>
    <div className="flex gap-2">
      <Button variant="ghost">취소</Button>
      <Button variant="outline">미리보기</Button>
      <Button>저장</Button>
    </div>
  </div>
);

export const VariantB = ({ screen }: { screen: Screen }) => {
  const [kind, setKind] = useState(HERO.kind);

  if (screen === 'dept')
    return (
      <>
        <TopBar title={DEPT.name} />
        <Board
          rows={[
            {
              title: '첫 화면',
              body: (
                <FieldGroup className="grid gap-6 md:grid-cols-[12rem_minmax(0,1fr)]">
                  <Field>
                    <FieldLabel>첫 사진</FieldLabel>
                    <Tile photo={DEPT.photos[0]} />
                  </Field>
                  <Text id="b-tagline" label="첫 사진 위 문구" defaultValue={DEPT.tagline} />
                </FieldGroup>
              ),
            },
            {
              title: '소개',
              body: (
                <FieldGroup className="grid gap-6 md:grid-cols-3">
                  <Field data-disabled>
                    <FieldLabel htmlFor="b-day">예배</FieldLabel>
                    <Input
                      id="b-day"
                      disabled
                      readOnly
                      value={`${DEPT.worship.day} ${DEPT.worship.time} · ${DEPT.worship.place}`}
                    />
                  </Field>
                  <Text id="b-ages" label="대상 나이" defaultValue={DEPT.ages} required />
                  <div className="hidden md:block" />
                  <Text
                    id="b-intro"
                    label="소개 글"
                    defaultValue={DEPT.intro}
                    multiline
                    rows={4}
                    required
                    className="md:col-span-3"
                  />
                </FieldGroup>
              ),
            },
            {
              title: '담당자',
              count: `${DEPT.staff.length}명`,
              body: (
                <div className="flex flex-col gap-3">
                  {DEPT.staff.map((p, i) => (
                    <FieldGroup
                      key={p.name}
                      className="grid items-start gap-4 rounded-lg border p-3 md:grid-cols-[3.5rem_9rem_9rem_minmax(0,1fr)_auto]"
                    >
                      <div className="bg-muted relative aspect-[4/5] w-14 overflow-hidden rounded-md border">
                        {p.photo && (
                          <Image
                            src={p.photo.src}
                            alt={p.photo.alt}
                            fill
                            sizes="56px"
                            className="object-cover"
                          />
                        )}
                      </div>
                      <Text id={`b-s${i}-name`} label="이름" defaultValue={p.name} required />
                      <Text id={`b-s${i}-role`} label="직분" defaultValue={p.role} required />
                      <Text
                        id={`b-s${i}-greeting`}
                        label="인사말"
                        defaultValue={p.greeting}
                        multiline
                        rows={2}
                      />
                      <div className="flex gap-1 md:flex-col">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`${i + 1}번째 담당자 위로`}
                        >
                          <ArrowUpIcon />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`${i + 1}번째 담당자 아래로`}
                        >
                          <ArrowDownIcon />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`${i + 1}번째 담당자 빼기`}
                        >
                          <XIcon />
                        </Button>
                      </div>
                    </FieldGroup>
                  ))}
                  <Button variant="outline" className="self-start">
                    <PlusIcon data-icon="inline-start" />
                    담당자 더하기
                  </Button>
                  <Text
                    id="b-extra"
                    label="담당자 아래 한 줄"
                    defaultValue={DEPT.extra}
                    className="mt-3"
                  />
                </div>
              ),
            },
            {
              title: '사진',
              count: `${DEPT.photos.length}장`,
              body: (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-6">
                  {DEPT.photos.map((p, i) => (
                    <Tile key={p.alt} photo={p} tag={i === 0 ? '첫 사진' : String(i + 1)} />
                  ))}
                </div>
              ),
            },
          ]}
        />
      </>
    );

  if (screen === 'hero')
    return (
      <>
        <TopBar title="홈 히어로" />
        <Board
          rows={[
            {
              title: '첫 화면',
              body: (
                <FieldGroup className="grid gap-6 md:grid-cols-[16rem_minmax(0,1fr)]">
                  <Field>
                    <FieldLabel>대표 사진</FieldLabel>
                    <Tile photo={HERO.photo} />
                  </Field>
                  <div className="grid content-start gap-6 xl:grid-cols-2">
                    <Field>
                      <FieldLabel>보일 것</FieldLabel>
                      <ToggleGroup
                        variant="outline"
                        aria-label="보일 것"
                        value={[kind]}
                        onValueChange={next => {
                          if (next[0] === 'PHOTO' || next[0] === 'YOUTUBE') setKind(next[0]);
                        }}
                      >
                        <ToggleGroupItem value="PHOTO">사진</ToggleGroupItem>
                        <ToggleGroupItem value="YOUTUBE">유튜브 영상</ToggleGroupItem>
                      </ToggleGroup>
                    </Field>
                    <Text id="b-alt" label="대체 텍스트" defaultValue={HERO.photo.alt} />
                    {kind === 'YOUTUBE' && (
                      <Text
                        id="b-video"
                        label="유튜브 주소"
                        defaultValue=""
                        required
                        className="xl:col-span-2"
                      />
                    )}
                  </div>
                </FieldGroup>
              ),
            },
            {
              title: '청년 예배 LP',
              body: (
                <FieldGroup className="grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
                  <Text id="b-lp" label="LP 턴테이블 영상" defaultValue={HERO.lpVideo} required />
                  <Badge variant="outline" className="mb-2">
                    PC · 태블릿
                  </Badge>
                </FieldGroup>
              ),
            },
          ]}
        />
      </>
    );

  if (screen === 'resource')
    return (
      <>
        <TopBar title={RESOURCE.title} />
        <Board
          rows={[
            {
              title: '분류',
              body: (
                <FieldGroup className="grid gap-6 sm:grid-cols-2 xl:grid-cols-6">
                  <Text
                    id="b-section"
                    label="분류"
                    defaultValue={RESOURCE.section}
                    required
                    className="xl:col-span-2"
                  />
                  <Text
                    id="b-series"
                    label="묶음"
                    defaultValue={RESOURCE.series}
                    required
                    className="xl:col-span-2"
                  />
                  <Text id="b-episode" label="회차" defaultValue={RESOURCE.episode} />
                  <Text id="b-date" label="날짜" defaultValue={RESOURCE.date} />
                </FieldGroup>
              ),
            },
            {
              title: '내용',
              body: (
                <FieldGroup className="grid gap-6 sm:grid-cols-2 xl:grid-cols-6">
                  <Text
                    id="b-title"
                    label="제목"
                    defaultValue={RESOURCE.title}
                    required
                    className="sm:col-span-2 xl:col-span-4"
                  />
                  <Text
                    id="b-passage"
                    label="본문"
                    defaultValue={RESOURCE.passage}
                    className="sm:col-span-2 xl:col-span-2"
                  />
                </FieldGroup>
              ),
            },
            {
              title: '파일',
              count: `${RESOURCE.pages}쪽`,
              body: (
                <FieldGroup className="grid gap-6 xl:grid-cols-[18rem_minmax(0,1fr)]">
                  <Field>
                    <FieldLabel>원본</FieldLabel>
                    <div className="flex items-center gap-2 rounded-md border p-3 text-sm">
                      <FileTextIcon />
                      <span className="min-w-0 truncate">{RESOURCE.file.name}</span>
                      <span className="text-muted-foreground ml-auto">{RESOURCE.file.size}</span>
                    </div>
                  </Field>
                  <Field>
                    <FieldLabel>쪽 그림</FieldLabel>
                    <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 xl:grid-cols-8">
                      {Array.from({ length: RESOURCE.pages }, (_, i) => (
                        <div key={i} className="bg-muted aspect-[1/1.414] rounded-sm border" />
                      ))}
                    </div>
                  </Field>
                </FieldGroup>
              ),
            },
            {
              title: '설교 영상',
              body: (
                <Text
                  id="b-videos"
                  label="설교 영상 주소"
                  defaultValue={RESOURCE.videos}
                  multiline
                  rows={2}
                />
              ),
            },
          ]}
        />
      </>
    );

  // 상세 — 값 카드 그리드
  const facts: [string, string][] = [
    ['분류', RESOURCE.section],
    ['묶음', `${RESOURCE.series} ${RESOURCE.episode}회`],
    ['날짜', RESOURCE.date],
    ['본문', RESOURCE.passage],
  ];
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
      <dl className="m-0 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {facts.map(([k, v]) => (
          <Card key={k} size="sm">
            <CardContent className="flex flex-col gap-1">
              <dt className="text-muted-foreground text-sm">{k}</dt>
              <dd className="m-0 text-lg font-semibold">{v}</dd>
            </CardContent>
          </Card>
        ))}
      </dl>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>쪽 그림 {RESOURCE.pages}장</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-4">
              {Array.from({ length: RESOURCE.pages }, (_, i) => (
                <li key={i} className="bg-muted aspect-[1/1.414] rounded-md border" />
              ))}
            </ol>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <dl className="m-0 flex flex-col gap-4 text-sm">
              {[
                ['원본', RESOURCE.file.name],
                ['설교 영상', RESOURCE.videoTitle],
                ['주소 번호', RESOURCE.slug],
                ['수정', RESOURCE.updated],
              ].map(([k, v]) => (
                <div key={k} className="flex flex-col gap-1">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="m-0 break-words">{v}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>
    </>
  );
};
