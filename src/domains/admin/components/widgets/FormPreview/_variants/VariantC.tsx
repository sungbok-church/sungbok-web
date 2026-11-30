'use client';

// 시안 C — 미리보기 중심. 왼쪽에 공개 화면 모양을 크게 그리고 고칠 수 있는 자리마다 번호 핀. 오른쪽은 좁은 편집 패널(구역 탭).
// 핀을 누르면 그 칸으로 가고, 칸을 고치면 미리보기가 바로 바뀌며 그 핀이 켜진다. 상세는 미리보기 그대로 + 구역마다 [수정].
import { RequiredMark } from '@/domains/admin/components/features/AdminForm';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { ContentStatusBadge } from '@/domains/admin/components/features/StatusBadge';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Field, FieldGroup, FieldLabel } from '@/shared/components/ui/field';
import { Input } from '@/shared/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { Textarea } from '@/shared/components/ui/textarea';
import { cn } from '@/shared/lib/utils';
import { DownloadIcon, ExternalLinkIcon, PencilIcon, PlusIcon } from 'lucide-react';
import Image from 'next/image';
import { type ReactNode, useState } from 'react';

import { DEPT, HERO, RESOURCE, type Screen } from './data';

type Pin = { n: number; tab: string; field: string };

/** 미리보기 위 번호 핀 — 누르면 그 칸으로 */
const PinButton = ({
  pin,
  on,
  label,
  go,
  className,
}: {
  pin: Pin;
  on: boolean;
  label: string;
  go: (p: Pin) => void;
  className?: string;
}) => (
  <Button
    type="button"
    size="icon-xs"
    variant={on ? 'default' : 'outline'}
    aria-label={`${pin.n} ${label} 고치기`}
    onClick={() => go(pin)}
    className={cn('absolute z-[1] rounded-full tabular-nums shadow-sm', className)}
  >
    {pin.n}
  </Button>
);

const Text = ({
  id,
  label,
  value,
  onChange,
  onFocus,
  multiline,
  required,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  onFocus: () => void;
  multiline?: boolean;
  required?: boolean;
}) => (
  <Field>
    <FieldLabel htmlFor={id}>
      {label}
      {required && <RequiredMark />}
    </FieldLabel>
    {multiline ? (
      <Textarea
        id={id}
        value={value}
        rows={4}
        onChange={e => onChange(e.target.value)}
        onFocus={onFocus}
      />
    ) : (
      <Input id={id} value={value} onChange={e => onChange(e.target.value)} onFocus={onFocus} />
    )}
  </Field>
);

/** 넓으면 «미리보기 | 패널», 좁으면 미리보기 아래 패널 */
const Split = ({ preview, panel }: { preview: ReactNode; panel: ReactNode }) => (
  <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
    <div className="bg-muted min-w-0 rounded-xl border p-3 md:p-5">{preview}</div>
    <Card className="lg:sticky lg:top-20">{panel}</Card>
  </div>
);

const useGo = (initialTab: string) => {
  const [tab, setTab] = useState(initialTab);
  const [on, setOn] = useState(0);
  const go = (p: Pin) => {
    setTab(p.tab);
    setOn(p.n);
    // 탭이 바뀐 뒤 그려진 칸으로
    requestAnimationFrame(() => document.getElementById(p.field)?.focus());
  };
  return { tab, setTab, on, setOn, go };
};

const PanelFooter = () => (
  <CardFooter className="flex justify-end gap-2">
    <Button variant="ghost">취소</Button>
    <Button>저장</Button>
  </CardFooter>
);

// ── 다음세대 부서 ──
const DEPT_PINS = {
  door: { n: 1, tab: 'top', field: 'c-door' },
  tagline: { n: 2, tab: 'top', field: 'c-tagline' },
  ages: { n: 3, tab: 'intro', field: 'c-ages' },
  intro: { n: 4, tab: 'intro', field: 'c-intro' },
  staff: { n: 5, tab: 'staff', field: 'c-staff-0-name' },
  extra: { n: 6, tab: 'intro', field: 'c-extra' },
  showcase: { n: 7, tab: 'photos', field: 'c-photos' },
} satisfies Record<string, Pin>;

const DeptC = () => {
  const { tab, setTab, on, setOn, go } = useGo('top');
  const [v, setV] = useState({
    tagline: DEPT.tagline,
    ages: DEPT.ages,
    intro: DEPT.intro,
    extra: DEPT.extra,
  });
  const set = (k: keyof typeof v) => (x: string) => setV(prev => ({ ...prev, [k]: x }));
  const P = DEPT_PINS;
  return (
    <>
      <PageHeader title={DEPT.name} />
      <Split
        preview={
          <div className="bg-b1-bg text-b1-text mx-auto flex max-w-2xl flex-col gap-5 rounded-lg p-4 md:p-6">
            <div className="relative aspect-[16/10] overflow-hidden rounded-2xl">
              <Image
                src={DEPT.photos[0].src}
                alt={DEPT.photos[0].alt}
                fill
                sizes="640px"
                className="object-cover"
              />
              <div
                aria-hidden
                className="from-b1-text/60 absolute inset-0 bg-linear-to-t to-transparent to-50%"
              />
              <p className="absolute inset-x-4 bottom-4 m-0 text-xl font-semibold text-balance text-white md:text-2xl">
                {v.tagline}
              </p>
              <PinButton
                pin={P.door}
                on={on === 1}
                label="첫 사진"
                go={go}
                className="top-3 left-3"
              />
              <PinButton
                pin={P.tagline}
                on={on === 2}
                label="첫 사진 위 문구"
                go={go}
                className="right-3 bottom-4"
              />
            </div>
            <div className="relative flex flex-wrap gap-x-3 gap-y-1 pr-8 text-sm">
              <span>
                {DEPT.worship.day} {DEPT.worship.time}
              </span>
              <span>{DEPT.worship.place}</span>
              <span className={cn(on === 3 && 'bg-b1-accent-soft rounded px-1')}>{v.ages}</span>
              <PinButton
                pin={P.ages}
                on={on === 3}
                label="대상 나이"
                go={go}
                className="top-0 right-0"
              />
            </div>
            <p className="relative m-0 pr-8 leading-relaxed whitespace-pre-line">
              {v.intro}
              <PinButton
                pin={P.intro}
                on={on === 4}
                label="소개 글"
                go={go}
                className="top-0 right-0"
              />
            </p>
            <ul className="border-b1-border relative m-0 flex list-none flex-col gap-3 border-t p-0 pt-4 pr-8">
              {DEPT.staff.map(p => (
                <li key={p.name} className="flex gap-3">
                  <span className="bg-b1-placeholder relative aspect-[4/5] w-12 shrink-0 overflow-hidden rounded-lg">
                    {p.photo && (
                      <Image
                        src={p.photo.src}
                        alt={p.photo.alt}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    )}
                  </span>
                  <span className="flex flex-col gap-0.5 text-sm">
                    <span className="font-semibold">
                      {p.name} <span className="text-b1-accent font-medium">{p.role}</span>
                    </span>
                    <span className="text-b1-sub">{p.greeting}</span>
                  </span>
                </li>
              ))}
              <PinButton
                pin={P.staff}
                on={on === 5}
                label="담당자"
                go={go}
                className="top-4 right-0"
              />
            </ul>
            <p className="border-b1-border relative m-0 border-t pt-3 pr-8 text-sm">
              {v.extra}
              <PinButton
                pin={P.extra}
                on={on === 6}
                label="소개 맨 아래 한 줄"
                go={go}
                className="top-3 right-0"
              />
            </p>
            <div className="relative grid grid-cols-3 gap-2">
              {DEPT.photos.slice(1).map(p => (
                <div key={p.alt} className="relative aspect-[3/4] overflow-hidden rounded-xl">
                  <Image src={p.src} alt={p.alt} fill sizes="200px" className="object-cover" />
                </div>
              ))}
              <PinButton
                pin={P.showcase}
                on={on === 7}
                label="사진 쇼케이스"
                go={go}
                className="top-2 right-2"
              />
            </div>
          </div>
        }
        panel={
          <Tabs value={tab} onValueChange={t => setTab(String(t))}>
            <CardHeader>
              <TabsList className="w-full">
                <TabsTrigger value="top">첫 화면</TabsTrigger>
                <TabsTrigger value="intro">소개</TabsTrigger>
                <TabsTrigger value="staff">담당자</TabsTrigger>
                <TabsTrigger value="photos">사진</TabsTrigger>
              </TabsList>
            </CardHeader>
            <CardContent>
              <TabsContent value="top">
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="c-door">1 첫 사진</FieldLabel>
                    <Button id="c-door" variant="outline" onFocus={() => setOn(1)}>
                      사진 바꾸기
                    </Button>
                  </Field>
                  <Text
                    id="c-tagline"
                    label="2 첫 사진 위 문구"
                    value={v.tagline}
                    onChange={set('tagline')}
                    onFocus={() => setOn(2)}
                  />
                </FieldGroup>
              </TabsContent>
              <TabsContent value="intro">
                <FieldGroup>
                  <Text
                    id="c-ages"
                    label="3 대상 나이"
                    value={v.ages}
                    onChange={set('ages')}
                    onFocus={() => setOn(3)}
                    required
                  />
                  <Text
                    id="c-intro"
                    label="4 소개 글"
                    value={v.intro}
                    onChange={set('intro')}
                    onFocus={() => setOn(4)}
                    multiline
                    required
                  />
                  <Text
                    id="c-extra"
                    label="6 소개 맨 아래 한 줄"
                    value={v.extra}
                    onChange={set('extra')}
                    onFocus={() => setOn(6)}
                  />
                </FieldGroup>
              </TabsContent>
              <TabsContent value="staff">
                <FieldGroup>
                  {DEPT.staff.map((p, i) => (
                    <FieldGroup key={p.name} className="rounded-lg border p-3">
                      <Field>
                        <FieldLabel htmlFor={`c-staff-${i}-name`}>이름</FieldLabel>
                        <Input
                          id={`c-staff-${i}-name`}
                          defaultValue={p.name}
                          onFocus={() => setOn(5)}
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor={`c-staff-${i}-greeting`}>인사말</FieldLabel>
                        <Textarea
                          id={`c-staff-${i}-greeting`}
                          defaultValue={p.greeting}
                          rows={2}
                          onFocus={() => setOn(5)}
                        />
                      </Field>
                    </FieldGroup>
                  ))}
                  <Button variant="outline" className="self-start">
                    <PlusIcon data-icon="inline-start" />
                    담당자 더하기
                  </Button>
                </FieldGroup>
              </TabsContent>
              <TabsContent value="photos">
                <Field>
                  <FieldLabel htmlFor="c-photos">7 사진 쇼케이스</FieldLabel>
                  <div className="grid grid-cols-3 gap-2">
                    {DEPT.photos.map((p, i) => (
                      <div
                        key={p.alt}
                        className="relative aspect-square overflow-hidden rounded-md border"
                      >
                        <Image
                          src={p.src}
                          alt={p.alt}
                          fill
                          sizes="100px"
                          className="object-cover"
                        />
                        {i === 0 && (
                          <Badge className="absolute top-1 left-1" variant="secondary">
                            1
                          </Badge>
                        )}
                      </div>
                    ))}
                  </div>
                  <Button id="c-photos" variant="outline" onFocus={() => setOn(7)}>
                    <PlusIcon data-icon="inline-start" />
                    사진 더하기
                  </Button>
                </Field>
              </TabsContent>
            </CardContent>
            <PanelFooter />
          </Tabs>
        }
      />
    </>
  );
};

// ── 홈 히어로 ──
const HERO_PINS = {
  hero: { n: 1, tab: 'hero', field: 'c-hero-alt' },
  lp: { n: 2, tab: 'lp', field: 'c-lp' },
} satisfies Record<string, Pin>;

const HeroC = () => {
  const { tab, setTab, on, setOn, go } = useGo('hero');
  const [alt, setAlt] = useState(HERO.photo.alt);
  const [lp, setLp] = useState(HERO.lpVideo);
  return (
    <>
      <PageHeader title="홈 히어로" />
      <Split
        preview={
          <div className="bg-b1-bg text-b1-text mx-auto flex max-w-2xl flex-col gap-4 overflow-hidden rounded-lg">
            <div className="relative aspect-[16/10]">
              <Image src={HERO.photo.src} alt={alt} fill sizes="640px" className="object-cover" />
              <PinButton
                pin={HERO_PINS.hero}
                on={on === 1}
                label="첫 화면"
                go={go}
                className="top-3 left-3"
              />
            </div>
            <div className="flex flex-col gap-2 px-4 opacity-50" aria-hidden>
              <div className="bg-b1-placeholder h-10 rounded-lg" />
              <div className="bg-b1-placeholder h-16 rounded-lg" />
            </div>
            <div className="bg-b1-text/90 relative mx-4 mb-4 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-2xl p-4">
              <div className="relative size-24 overflow-hidden rounded-full border-8 border-black/60 md:size-28">
                <Image src={HERO.lpPoster} alt="" fill sizes="112px" className="object-cover" />
              </div>
              <div className="flex flex-col gap-1 text-white">
                <span className="text-sm font-semibold">청년 예배</span>
                <span className="truncate text-xs opacity-70">{lp}</span>
              </div>
              <PinButton
                pin={HERO_PINS.lp}
                on={on === 2}
                label="LP 턴테이블 영상"
                go={go}
                className="top-3 right-3"
              />
            </div>
          </div>
        }
        panel={
          <Tabs value={tab} onValueChange={t => setTab(String(t))}>
            <CardHeader>
              <TabsList className="w-full">
                <TabsTrigger value="hero">1 첫 화면</TabsTrigger>
                <TabsTrigger value="lp">2 청년 예배 LP</TabsTrigger>
              </TabsList>
            </CardHeader>
            <CardContent>
              <TabsContent value="hero">
                <FieldGroup>
                  <Field>
                    <FieldLabel>대표 사진</FieldLabel>
                    <Button variant="outline">사진 바꾸기</Button>
                  </Field>
                  <Text
                    id="c-hero-alt"
                    label="대체 텍스트"
                    value={alt}
                    onChange={setAlt}
                    onFocus={() => setOn(1)}
                  />
                </FieldGroup>
              </TabsContent>
              <TabsContent value="lp">
                <FieldGroup>
                  <Text
                    id="c-lp"
                    label="LP 턴테이블 영상"
                    value={lp}
                    onChange={setLp}
                    onFocus={() => setOn(2)}
                    required
                  />
                  <Badge variant="outline">PC · 태블릿</Badge>
                </FieldGroup>
              </TabsContent>
            </CardContent>
            <PanelFooter />
          </Tabs>
        }
      />
    </>
  );
};

// ── 설교 시트지(수정 · 상세 공통 미리보기) ──
const RES_PINS = {
  card: { n: 1, tab: 'card', field: 'c-title' },
  passage: { n: 2, tab: 'card', field: 'c-passage' },
  pages: { n: 3, tab: 'file', field: 'c-pages' },
  file: { n: 4, tab: 'file', field: 'c-file' },
  video: { n: 5, tab: 'video', field: 'c-videos' },
} satisfies Record<string, Pin>;

const ResourcePreview = ({
  v,
  on,
  go,
  edit,
}: {
  v: { title: string; passage: string; episode: string };
  on: number;
  go?: (p: Pin) => void;
  /** 상세 — 구역마다 [수정] */
  edit?: boolean;
}) => {
  const pin = (p: Pin, label: string, className: string) =>
    go ? <PinButton pin={p} on={on === p.n} label={label} go={go} className={className} /> : null;
  const editButton = edit ? (
    <Button size="sm" variant="outline" className="absolute top-3 right-3">
      <PencilIcon data-icon="inline-start" />
      수정
    </Button>
  ) : null;
  return (
    <div className="flex flex-col gap-4">
      <section className="bg-b1-bg text-b1-text relative rounded-lg p-4">
        <span className="text-b1-sub text-xs">자료실 목록</span>
        <div className="mt-2 flex gap-3">
          <div className="bg-b1-placeholder aspect-[1/1.414] w-16 shrink-0 rounded-md" />
          <div className="flex min-w-0 flex-col gap-1 pr-8">
            <span className="text-b1-accent text-xs font-medium">
              {RESOURCE.series} {v.episode}회
            </span>
            <span className="font-semibold">{v.title}</span>
            <span className="text-b1-sub text-sm">
              {RESOURCE.date} · {v.passage}
            </span>
          </div>
        </div>
        {pin(RES_PINS.card, '목록 카드', 'top-9 right-3')}
        {pin(RES_PINS.passage, '본문', 'bottom-4 right-3')}
        {editButton}
      </section>
      <section className="bg-b1-bg text-b1-text relative rounded-lg p-4">
        <span className="text-b1-sub text-xs">시트지 열람</span>
        <div className="mt-2 grid grid-cols-4 gap-2 pr-8">
          {Array.from({ length: RESOURCE.pages }, (_, i) => (
            <div key={i} className="bg-b1-placeholder aspect-[1/1.414] rounded-sm" />
          ))}
        </div>
        <Button size="sm" variant="secondary" className="mt-3" tabIndex={-1}>
          <DownloadIcon data-icon="inline-start" />
          원본 내려받기
        </Button>
        {pin(RES_PINS.pages, '쪽 그림', 'top-9 right-3')}
        {pin(RES_PINS.file, '원본', 'bottom-4 left-44')}
        {editButton}
      </section>
      <section className="bg-b1-bg text-b1-text relative rounded-lg p-4">
        <span className="text-b1-sub text-xs">설교 영상 화면</span>
        <div className="mt-2 grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="bg-b1-text/80 aspect-video rounded-md" />
          <div className="border-b1-border flex flex-col gap-1 rounded-md border p-3 pr-8 text-sm">
            <span className="text-b1-sub text-xs">설교 시트지</span>
            <span className="font-medium">{v.title}</span>
          </div>
        </div>
        {pin(RES_PINS.video, '설교 영상 연결', 'bottom-4 right-3')}
        {editButton}
      </section>
    </div>
  );
};

const ResourceC = () => {
  const { tab, setTab, on, setOn, go } = useGo('card');
  const [v, setV] = useState({
    title: RESOURCE.title,
    passage: RESOURCE.passage,
    episode: RESOURCE.episode,
  });
  const set = (k: keyof typeof v) => (x: string) => setV(prev => ({ ...prev, [k]: x }));
  return (
    <>
      <PageHeader title={RESOURCE.title} />
      <Split
        preview={<ResourcePreview v={v} on={on} go={go} />}
        panel={
          <Tabs value={tab} onValueChange={t => setTab(String(t))}>
            <CardHeader>
              <TabsList className="w-full">
                <TabsTrigger value="card">목록 카드</TabsTrigger>
                <TabsTrigger value="file">파일</TabsTrigger>
                <TabsTrigger value="video">설교 영상</TabsTrigger>
              </TabsList>
            </CardHeader>
            <CardContent>
              <TabsContent value="card">
                <FieldGroup>
                  <div className="grid grid-cols-2 gap-4">
                    <Field>
                      <FieldLabel htmlFor="c-section">분류</FieldLabel>
                      <Input
                        id="c-section"
                        defaultValue={RESOURCE.section}
                        onFocus={() => setOn(1)}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="c-episode">회차</FieldLabel>
                      <Input
                        id="c-episode"
                        value={v.episode}
                        onChange={e => set('episode')(e.target.value)}
                        onFocus={() => setOn(1)}
                      />
                    </Field>
                  </div>
                  <Text
                    id="c-title"
                    label="1 제목"
                    value={v.title}
                    onChange={set('title')}
                    onFocus={() => setOn(1)}
                    required
                  />
                  <Text
                    id="c-passage"
                    label="2 본문"
                    value={v.passage}
                    onChange={set('passage')}
                    onFocus={() => setOn(2)}
                  />
                </FieldGroup>
              </TabsContent>
              <TabsContent value="file">
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="c-file">4 원본</FieldLabel>
                    <Button id="c-file" variant="outline" onFocus={() => setOn(4)}>
                      {RESOURCE.file.name}
                    </Button>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="c-pages">3 쪽 그림 {RESOURCE.pages}장</FieldLabel>
                    <Button id="c-pages" variant="outline" onFocus={() => setOn(3)}>
                      쪽 그림 다시 만들기
                    </Button>
                  </Field>
                </FieldGroup>
              </TabsContent>
              <TabsContent value="video">
                <Field>
                  <FieldLabel htmlFor="c-videos">5 설교 영상</FieldLabel>
                  <Textarea
                    id="c-videos"
                    defaultValue={RESOURCE.videos}
                    rows={3}
                    onFocus={() => setOn(5)}
                  />
                </Field>
              </TabsContent>
            </CardContent>
            <PanelFooter />
          </Tabs>
        }
      />
    </>
  );
};

const DetailC = () => (
  <>
    <PageHeader
      title={RESOURCE.title}
      badge={<ContentStatusBadge status="PUBLISHED" />}
      actions={
        <Button variant="outline">
          <ExternalLinkIcon data-icon="inline-start" />
          사이트에서 보기
        </Button>
      }
    />
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="bg-muted min-w-0 rounded-xl border p-3 md:p-5">
        <ResourcePreview
          v={{ title: RESOURCE.title, passage: RESOURCE.passage, episode: RESOURCE.episode }}
          on={0}
          edit
        />
      </div>
      <Card size="sm" className="lg:sticky lg:top-20">
        <CardHeader>
          <CardTitle>기록</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="m-0 flex flex-col gap-3 text-sm">
            {[
              ['분류', RESOURCE.section],
              ['원본', RESOURCE.file.name],
              ['주소 번호', RESOURCE.slug],
              ['수정', RESOURCE.updated],
            ].map(([k, val]) => (
              <div key={k} className="flex flex-col gap-0.5">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="m-0 break-words">{val}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  </>
);

export const VariantC = ({ screen }: { screen: Screen }) =>
  screen === 'dept' ? (
    <DeptC />
  ) : screen === 'hero' ? (
    <HeroC />
  ) : screen === 'resource' ? (
    <ResourceC />
  ) : (
    <DetailC />
  );
