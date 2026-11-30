'use client';

// 시안 C — 미리보기 중심. 왼쪽에 공개 화면 모양을 크게 그리고 고칠 수 있는 자리마다 번호 핀. 오른쪽은 좁은 편집 패널(구역 탭).
// 핀을 누르면 그 칸으로 가고, 칸을 고치면 미리보기가 바로 바뀌며 그 핀이 켜진다. 상세는 미리보기 그대로 + 구역마다 [수정].
import { RequiredMark } from '@/domains/admin/components/features/AdminForm';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { ContentStatusBadge } from '@/domains/admin/components/features/StatusBadge';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { youthPoster } from '@/domains/home/components/widgets/RecentSermons/youthEmbed';
import { TURNTABLE_LABELS_DEFAULT } from '@/domains/home/components/widgets/RecentSermons/TurntableStage';
import { parseYoutubeVideoId } from '@/domains/resources/api/resourceInput';
import { YoutubeThumb } from '@/shared/components/features/YoutubeThumb';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/shared/components/ui/field';
import { Input } from '@/shared/components/ui/input';
import { Switch } from '@/shared/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { Textarea } from '@/shared/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/shared/components/ui/toggle-group';
import { cn } from '@/shared/lib/utils';
import { format, getDay, parseISO } from 'date-fns';
import { ko } from 'date-fns/locale';
import {
  HistoryIcon,
  ListIcon,
  TrashIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CircleCheckIcon,
  CircleXIcon,
  TriangleAlertIcon,
  XIcon,
  ArrowLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FileTextIcon,
  Maximize2Icon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
} from 'lucide-react';
import { OUTLINE_BTN } from '@/shared/components/ui/controlStyles';
import Image from 'next/image';
import { type ReactNode, useRef, useState } from 'react';

import {
  ALBUM,
  BULLETIN,
  DEPT,
  HERO,
  RESOURCE,
  ROLE_LIST,
  type Screen,
  SECTIONS,
  SERIES_BY_SECTION,
  type WorshipRow,
} from './data';
import { DateField, PdfField, SelectField, WorshipRows, YoutubeField } from './Fields';
import type { HeroFrameValues } from './HeroFrame';
import { type ListItem, ListEditDialog } from './ListEditDialog';
import { PreviewButton } from './PreviewButton';
import { SortableList } from './Sortable';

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
  ages: { n: 3, tab: 'worship', field: 'c-worship-g2-day' },
  intro: { n: 4, tab: 'intro', field: 'c-intro' },
  staff: { n: 5, tab: 'staff', field: 'c-staff-s0-name' },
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
  const [services, setServices] = useState<WorshipRow[]>(DEPT.services);
  const [roleList, setRoleList] = useState<ListItem[]>(ROLE_LIST);
  // 사진 — 첫 장이 첫 화면(도입부) 사진, 나머지가 쇼케이스. 손잡이로 끌어 순서를 바꾼다
  const [photos, setPhotos] = useState(DEPT.photos.map((p, i) => ({ ...p, key: `p${i}` })));
  // 담당자 — 순서(손잡이로 끌기) · 직분(목록 번호)을 함께 든다
  const [staff, setStaff] = useState(
    DEPT.staff.map((p, i) => ({
      ...p,
      key: `s${i}`,
      roleKey: ROLE_LIST.find(r => r.label === p.role)?.key ?? '',
    }))
  );
  const roleLabel = (key: string) => roleList.find(r => r.key === key)?.label ?? '';
  const P = DEPT_PINS;
  return (
    <>
      <PageHeader title={DEPT.name} />
      <Split
        preview={
          <div className="bg-b1-bg text-b1-text mx-auto flex max-w-2xl flex-col gap-5 rounded-lg p-4 md:p-6">
            <div className="relative aspect-[16/10] overflow-hidden rounded-2xl">
              <Image
                src={photos[0].src}
                alt={photos[0].alt}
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
              {services.map(w => (
                <span key={w.key} className={cn(on === 3 && 'bg-b1-accent-soft rounded px-1')}>
                  {w.day} {w.time} · {w.place}
                </span>
              ))}
              <span className={cn(on === 3 && 'bg-b1-accent-soft rounded px-1')}>{v.ages}</span>
              <PinButton
                pin={P.ages}
                on={on === 3}
                label="예배 · 대상 나이"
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
              {staff.map(p => (
                <li key={p.key} className="flex gap-3">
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
                      {p.name}{' '}
                      <span className="text-b1-accent font-medium">{roleLabel(p.roleKey)}</span>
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
              {photos.slice(1).map(p => (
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
                <TabsTrigger value="worship">예배</TabsTrigger>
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
              <TabsContent value="worship">
                <FieldGroup>
                  <WorshipRows
                    idPrefix="c-worship"
                    rows={services}
                    onFocus={() => setOn(3)}
                    onChange={setServices}
                  />
                  <Text
                    id="c-ages"
                    label="3 대상 나이"
                    value={v.ages}
                    onChange={set('ages')}
                    onFocus={() => setOn(3)}
                    required
                  />
                  <FieldDescription>
                    «예배 시간표» 화면과 같은 값입니다. 여기서 고치면 홈 예배 시간표에도 바뀝니다.
                  </FieldDescription>
                </FieldGroup>
              </TabsContent>
              <TabsContent value="intro">
                <FieldGroup>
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
                  <SortableList
                    items={staff}
                    idOf={p => p.key}
                    nameOf={p => p.name || '이름 없는 담당자'}
                    onReorder={next => {
                      setOn(5);
                      setStaff(next);
                    }}
                    className="flex flex-col gap-3"
                  >
                    {(p, i, handle) => (
                      <div className="bg-card flex gap-1 rounded-lg border p-3 pl-1">
                        {handle}
                        <FieldGroup className="min-w-0 flex-1 gap-4">
                          <Field>
                            <FieldLabel htmlFor={`c-staff-${p.key}-name`}>이름</FieldLabel>
                            <Input
                              id={`c-staff-${p.key}-name`}
                              value={p.name}
                              onChange={e =>
                                setStaff(prev =>
                                  prev.map((x, j) => (j === i ? { ...x, name: e.target.value } : x))
                                )
                              }
                              onFocus={() => setOn(5)}
                            />
                          </Field>
                          <SelectField
                            id={`c-staff-${p.key}-role`}
                            label="직분"
                            options={roleList
                              .filter(r => r.active || r.key === p.roleKey)
                              .map(r => ({ value: r.key, label: r.label }))}
                            defaultValue={p.roleKey}
                            onValueChange={r => {
                              setOn(5);
                              setStaff(prev =>
                                prev.map((x, j) => (j === i ? { ...x, roleKey: r } : x))
                              );
                            }}
                            required
                          />
                          <Field>
                            <FieldLabel htmlFor={`c-staff-${p.key}-greeting`}>인사말</FieldLabel>
                            <Textarea
                              id={`c-staff-${p.key}-greeting`}
                              defaultValue={p.greeting}
                              rows={2}
                              onFocus={() => setOn(5)}
                            />
                          </Field>
                        </FieldGroup>
                      </div>
                    )}
                  </SortableList>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline">
                      <PlusIcon data-icon="inline-start" />
                      담당자 더하기
                    </Button>
                    <ListEditDialog
                      noun="직분"
                      usedUnit="명"
                      items={roleList}
                      onSave={setRoleList}
                    />
                  </div>
                  <FieldDescription>
                    직분 목록은 모든 부서가 함께 씁니다. 이름을 바꾸면 모든 부서 페이지에 같이
                    바뀝니다.
                  </FieldDescription>
                </FieldGroup>
              </TabsContent>
              <TabsContent value="photos">
                <Field>
                  <FieldLabel htmlFor="c-photos">7 사진 쇼케이스</FieldLabel>
                  <SortableList
                    grid
                    items={photos}
                    idOf={p => p.key}
                    nameOf={p => p.alt}
                    onReorder={next => {
                      setOn(next[0].key !== photos[0].key ? 1 : 7);
                      setPhotos(next);
                    }}
                    className="grid grid-cols-3 gap-2"
                  >
                    {(p, i, handle) => (
                      <div className="bg-background relative aspect-square overflow-hidden rounded-md border">
                        <Image
                          src={p.src}
                          alt={p.alt}
                          fill
                          sizes="100px"
                          className="object-cover"
                        />
                        <Badge
                          className="absolute top-1 left-1"
                          variant={i === 0 ? 'default' : 'secondary'}
                        >
                          {i === 0 ? '첫 화면' : i + 1}
                        </Badge>
                        <div className="bg-background/90 absolute inset-x-0 bottom-0 flex justify-between">
                          {handle}
                          <Button
                            size="icon-sm"
                            variant="destructive"
                            aria-label={`${p.alt} 빼기`}
                            disabled={photos.length === 1}
                            onClick={() => setPhotos(prev => prev.filter(x => x.key !== p.key))}
                          >
                            <XIcon />
                          </Button>
                        </div>
                      </div>
                    )}
                  </SortableList>
                  <FieldDescription>
                    첫 장이 첫 화면 사진이 됩니다. 순서는 ⠿ 손잡이를 끌거나 화살표로 바꿉니다.
                  </FieldDescription>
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
  hero: { n: 1, tab: 'hero', field: 'c-hero-kind' },
  lp: { n: 2, tab: 'lp', field: 'c-lp' },
} satisfies Record<string, Pin>;

const HeroC = () => {
  const { tab, setTab, on, setOn, go } = useGo('hero');
  const [kind, setKind] = useState(HERO.kind);
  const [alt, setAlt] = useState(HERO.photo.alt);
  const [video, setVideo] = useState(HERO.video);
  const [lp, setLp] = useState(HERO.lpVideo);
  const [eyebrow, setEyebrow] = useState(TURNTABLE_LABELS_DEFAULT.eyebrow);
  const [title, setTitle] = useState(TURNTABLE_LABELS_DEFAULT.title);
  const [channelOn, setChannelOn] = useState(true);
  const [channelLabel, setChannelLabel] = useState(TURNTABLE_LABELS_DEFAULT.channel?.label ?? '');
  const [channelHref, setChannelHref] = useState(TURNTABLE_LABELS_DEFAULT.channel?.href ?? '');
  const heroVideoId = kind === 'YOUTUBE' ? parseYoutubeVideoId(video) : undefined;
  const lpId = parseYoutubeVideoId(lp);
  const values: HeroFrameValues = {
    kind,
    alt,
    video,
    lpVideo: lp,
    labels: {
      eyebrow,
      title,
      channel: channelOn ? { label: channelLabel, href: channelHref } : null,
    },
  };
  return (
    <>
      <PageHeader title="홈 히어로" />
      <Split
        preview={
          <div className="mx-auto flex max-w-2xl flex-col gap-4">
            {/* 첫 화면 — 공개 화면처럼 왼쪽에 문구, 사진이면 오른쪽 전경 · 유튜브면 화면 전체(문구 쪽은 밝은 막) */}
            <div className="bg-b1-bg text-b1-text relative aspect-[16/10] overflow-hidden rounded-lg">
              {kind === 'PHOTO' && (
                <div className="absolute inset-y-0 right-0 w-[74%] mask-l-from-60% mask-l-to-100%">
                  <Image
                    src={HERO.photo.src}
                    alt={alt}
                    fill
                    sizes="480px"
                    className="object-cover"
                  />
                </div>
              )}
              {kind === 'YOUTUBE' && (
                <div className="absolute inset-0">
                  {heroVideoId ? (
                    <YoutubeThumb
                      src={youthPoster(heroVideoId)}
                      alt=""
                      fill
                      sizes="640px"
                      className="object-cover"
                    />
                  ) : (
                    <Image
                      src={HERO.photo.src}
                      alt=""
                      fill
                      sizes="640px"
                      className="object-cover"
                    />
                  )}
                  <div
                    aria-hidden
                    className="from-b1-bg via-b1-bg/80 absolute inset-0 bg-linear-to-r via-40% to-transparent to-75%"
                  />
                </div>
              )}
              <div className="relative flex h-full max-w-[60%] flex-col justify-center gap-2 p-5 md:p-7">
                <span className="text-b1-sub text-xs font-semibold">대한예수교장로회 성복교회</span>
                <p className="m-0 text-xl leading-tight font-extrabold tracking-tight md:text-3xl">
                  삶에 <span className="text-b1-accent">기쁨</span>과
                  <br />
                  <span className="text-b1-accent">소망</span>을 주는 교회
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="bg-b1-accent text-b1-bg rounded-full px-3 py-1.5">
                    이번 주 예배 시간
                  </span>
                  <span className="px-1">오시는 길</span>
                </div>
              </div>
              <PinButton
                pin={HERO_PINS.hero}
                on={on === 1}
                label="첫 화면"
                go={go}
                className="top-3 right-3"
              />
            </div>

            {/* LP 턴테이블 — 펼쳐진 영상 카드 모양. 글자 · 채널 칩은 고친 대로 */}
            <div className="bg-b1-text relative aspect-video overflow-hidden rounded-lg p-[6%]">
              <div className="relative size-full overflow-hidden rounded-xl">
                {lpId ? (
                  <YoutubeThumb
                    src={youthPoster(lpId)}
                    alt=""
                    fill
                    sizes="640px"
                    className="object-cover"
                  />
                ) : (
                  <div className="bg-b1-placeholder absolute inset-0" />
                )}
                <div
                  aria-hidden
                  className="from-b1-text/70 absolute inset-0 bg-linear-to-t to-transparent to-60%"
                />
                <div className="absolute inset-x-4 bottom-4 text-white">
                  {eyebrow && (
                    <div className="text-[10px] tracking-[0.16em] opacity-85">{eyebrow}</div>
                  )}
                  {title && <div className="mt-0.5 text-lg font-bold md:text-xl">{title}</div>}
                </div>
                {channelOn && (
                  <span className="bg-b1-bg text-b1-text absolute right-2 bottom-2 rounded-full px-3 py-1 text-[11px] font-semibold">
                    {channelLabel || '채널 이름'}
                  </span>
                )}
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
                <TabsTrigger value="lp">2 LP 영상</TabsTrigger>
              </TabsList>
            </CardHeader>
            <CardContent>
              <TabsContent value="hero">
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="c-hero-kind">보일 것</FieldLabel>
                    <ToggleGroup
                      id="c-hero-kind"
                      variant="outline"
                      aria-label="보일 것"
                      value={[kind]}
                      onValueChange={next => {
                        setOn(1);
                        if (next[0] === 'PHOTO' || next[0] === 'YOUTUBE') setKind(next[0]);
                      }}
                    >
                      <ToggleGroupItem value="PHOTO">사진</ToggleGroupItem>
                      <ToggleGroupItem value="YOUTUBE">유튜브 영상</ToggleGroupItem>
                    </ToggleGroup>
                  </Field>
                  {kind === 'YOUTUBE' && (
                    <YoutubeField
                      id="c-hero-video"
                      label="유튜브 주소"
                      value={video}
                      onChange={setVideo}
                      onFocus={() => setOn(1)}
                      required
                    />
                  )}
                  <Field>
                    <FieldLabel>
                      {kind === 'YOUTUBE' ? '대표 사진(영상 전 · 휴대폰)' : '대표 사진'}
                    </FieldLabel>
                    <Button variant="outline" className="self-start">
                      사진 바꾸기
                    </Button>
                  </Field>
                  <Text
                    id="c-hero-alt"
                    label="대체 텍스트"
                    value={alt}
                    onChange={setAlt}
                    onFocus={() => setOn(1)}
                  />
                  <FieldDescription>
                    «삶에 기쁨과 소망을 주는 교회» 문구와 단추는 늘 왼쪽에 얹힙니다.
                  </FieldDescription>
                </FieldGroup>
              </TabsContent>
              <TabsContent value="lp">
                <FieldGroup>
                  <YoutubeField
                    id="c-lp"
                    label="유튜브 주소"
                    value={lp}
                    onChange={setLp}
                    onFocus={() => setOn(2)}
                    required
                    description="썸네일은 유튜브 것을 씁니다. PC · 태블릿에서만 보입니다."
                  />
                  <Text
                    id="c-lp-eyebrow"
                    label="윗줄"
                    value={eyebrow}
                    onChange={setEyebrow}
                    onFocus={() => setOn(2)}
                  />
                  <Text
                    id="c-lp-title"
                    label="제목"
                    value={title}
                    onChange={setTitle}
                    onFocus={() => setOn(2)}
                    required
                  />
                  <Field orientation="horizontal">
                    <Switch
                      id="c-lp-channel"
                      checked={channelOn}
                      onCheckedChange={c => {
                        setOn(2);
                        setChannelOn(c);
                      }}
                    />
                    <FieldLabel htmlFor="c-lp-channel">채널 칩 보이기</FieldLabel>
                  </Field>
                  {channelOn && (
                    <>
                      <Text
                        id="c-lp-channel-label"
                        label="채널 칩 글자"
                        value={channelLabel}
                        onChange={setChannelLabel}
                        onFocus={() => setOn(2)}
                      />
                      <Text
                        id="c-lp-channel-href"
                        label="채널 주소"
                        value={channelHref}
                        onChange={setChannelHref}
                        onFocus={() => setOn(2)}
                      />
                    </>
                  )}
                </FieldGroup>
              </TabsContent>
            </CardContent>
            <CardFooter className="flex justify-end gap-2">
              <Button variant="ghost">취소</Button>
              <PreviewButton values={values} />
              <Button>저장</Button>
            </CardFooter>
          </Tabs>
        }
      />
    </>
  );
};

// ── 설교 시트지(수정 · 상세 공통 미리보기) ──
// 공개 화면 두 곳을 그대로 본뜬다 — 자료실 목록의 한 줄(ResourceLibrary)과 문서 열람 페이지(ResourceViewPage: 머리 카드 ·
// 내려받기 · 설교 영상 보기 · 쪽 넘김 열람기). 날짜는 공개 화면처럼 2026.11.29.
const RES_PINS = {
  group: { n: 1, tab: 'basic', field: 'c-series' },
  title: { n: 2, tab: 'basic', field: 'c-title' },
  meta: { n: 3, tab: 'basic', field: 'c-date' },
  file: { n: 4, tab: 'file', field: 'c-file' },
  video: { n: 5, tab: 'video', field: 'c-videos' },
  pages: { n: 6, tab: 'file', field: 'c-file' },
} satisfies Record<string, Pin>;

type ResourceValues = {
  series: string;
  episode: string;
  title: string;
  date: string;
  passage: string;
  hasFile: boolean;
  video: string;
};

const RESOURCE_INITIAL: ResourceValues = {
  series: RESOURCE.series,
  episode: RESOURCE.episode,
  title: RESOURCE.title,
  date: RESOURCE.date,
  passage: RESOURCE.passage,
  hasFile: true,
  video: RESOURCE.videos,
};

const dot = (date: string) => date.replaceAll('-', '.');

/** 시트지 한 쪽 — 공개 열람기의 종이(쪽 그림은 PDF 에서 저절로 만든다) */
const Paper = ({ v }: { v: ResourceValues }) => (
  <div className="bg-b1-surface mx-auto flex aspect-[1/1.414] w-full max-w-md flex-col gap-2 p-[7%] text-[10px] shadow-sm">
    <p className="text-b1-sub m-0 self-end">
      {v.date ? `${dot(v.date)} 소그룹 시트지` : '소그룹 시트지'}
    </p>
    <div className="border-b1-border flex items-baseline gap-4 border-b pb-1">
      <span className="text-b1-sub shrink-0">
        {v.series} {v.episode}
      </span>
      <span className="truncate text-xs font-bold">{v.title}</span>
    </div>
    <p className="text-b1-sub m-0 self-center">이번 주 말씀 ({v.passage})</p>
    {Array.from({ length: 14 }, (_, i) => (
      <div
        key={i}
        aria-hidden
        className={cn('bg-b1-placeholder h-1.5 rounded-full', i % 5 === 4 ? 'w-2/3' : 'w-full')}
      />
    ))}
  </div>
);

const ResourcePreview = ({
  v,
  on,
  go,
}: {
  v: ResourceValues;
  on: number;
  go?: (p: Pin) => void;
}) => {
  const pin = (p: Pin, label: string, className: string) =>
    go ? <PinButton pin={p} on={on === p.n} label={label} go={go} className={className} /> : null;
  const group = `${v.series}${v.episode ? ` ${v.episode}회` : ''}`;
  const hasVideo = Boolean(parseYoutubeVideoId(v.video));
  const hl = (n: number) => cn(on === n && 'bg-b1-accent-soft rounded px-1');
  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground m-0 text-xs">자료실 목록의 한 줄</p>
      <section className="bg-b1-bg text-b1-text relative rounded-lg px-4 py-5">
        <div className="flex items-center gap-4 pr-10">
          <span className="border-b1-border bg-b1-surface text-b1-accent grid h-[60px] w-12 shrink-0 place-items-center rounded-md border">
            <FileTextIcon aria-hidden />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-caption m-0 flex gap-2.5 tabular-nums">
              <span className={cn('text-b1-accent font-bold', hl(1))}>{group}</span>
              <span className={cn('text-b1-sub', hl(3))}>{dot(v.date)}</span>
            </p>
            <p className={cn('text-body m-0 font-semibold', hl(2))}>{v.title}</p>
            {v.passage && <p className={cn('text-b1-sub text-caption m-0', hl(3))}>{v.passage}</p>}
          </div>
          {v.hasFile && <DownloadIcon aria-hidden className="text-b1-sub shrink-0" />}
        </div>
        {pin(RES_PINS.group, '묶음 · 회차', 'top-3 right-3')}
      </section>

      <p className="text-muted-foreground m-0 mt-2 text-xs">문서 열람 페이지</p>
      <section className="bg-b1-bg text-b1-text relative rounded-lg p-4">
        <span className="text-b1-sub text-caption inline-flex items-center gap-1.5">
          <ArrowLeftIcon aria-hidden className="size-4" />
          자료 목록
        </span>
        <article className="border-b1-border bg-b1-placeholder mt-3 overflow-hidden rounded-xl border">
          <header className="border-b1-border bg-b1-surface border-b px-4 py-4">
            <p className={cn('text-b1-accent text-caption m-0 font-bold', hl(1))}>{group}</p>
            <div className="relative mt-1.5 pr-8">
              <h3 className={cn('text-h3 m-0 font-bold tracking-[-0.02em]', hl(2))}>{v.title}</h3>
              {pin(RES_PINS.title, '제목', 'top-0.5 right-0')}
            </div>
            <div className="relative mt-2 pr-8">
              <p className="text-b1-sub text-caption m-0 flex flex-wrap gap-x-3.5 tabular-nums">
                {v.date && <span className={hl(3)}>{dot(v.date)}</span>}
                {v.passage && <span className={hl(3)}>{v.passage}</span>}
              </p>
              {pin(RES_PINS.meta, '날짜 · 본문', '-top-1 right-0')}
            </div>
            {(v.hasFile || hasVideo) && (
              <div className="mt-4 flex flex-wrap gap-2">
                {v.hasFile && (
                  <span className="relative">
                    <span
                      className={cn(
                        'bg-b1-accent text-b1-surface text-label inline-flex min-h-11 items-center gap-2 rounded-md px-4 font-bold',
                        on === 4 && 'ring-b1-accent ring-2 ring-offset-2'
                      )}
                    >
                      <DownloadIcon aria-hidden className="size-4" />
                      내려받기
                    </span>
                    {pin(RES_PINS.file, '원본 파일', '-top-2.5 -right-2.5')}
                  </span>
                )}
                {hasVideo && (
                  <span className="relative">
                    <span
                      className={cn(
                        OUTLINE_BTN,
                        'text-label min-h-11 px-4',
                        on === 5 && 'ring-b1-accent ring-2 ring-offset-2'
                      )}
                    >
                      <PlayIcon aria-hidden className="size-3.5 fill-current" />
                      설교 영상 보기
                    </span>
                    {pin(RES_PINS.video, '설교 영상', '-top-2.5 -right-2.5')}
                  </span>
                )}
              </div>
            )}
          </header>
          {v.hasFile ? (
            <>
              <div className="border-b1-border flex items-center justify-between border-b px-3 py-2">
                <span className="text-caption flex items-center gap-3 tabular-nums">
                  <ChevronLeftIcon aria-hidden className="text-b1-sub size-4" />1 / {RESOURCE.pages}
                  <ChevronRightIcon aria-hidden className="size-4" />
                </span>
                <span className="text-caption inline-flex items-center gap-1.5">
                  <Maximize2Icon aria-hidden className="size-3.5" />
                  크게 보기
                </span>
              </div>
              <div className="relative max-h-96 overflow-hidden p-4">
                <Paper v={v} />
                {pin(RES_PINS.pages, '쪽 그림(PDF 에서 저절로)', 'top-6 right-6')}
              </div>
              <p className="text-b1-sub text-caption border-b1-border m-0 border-t px-4 py-2">
                문서 미리보기 · 1 / {RESOURCE.pages}
              </p>
            </>
          ) : (
            <div className="bg-b1-bg grid justify-items-center gap-2 px-5 py-12 text-center">
              <p className="text-b1-text m-0 font-semibold">원본 파일이 없습니다</p>
              <p className="text-b1-sub text-caption m-0">
                PDF 를 올리면 쪽 그림이 여기에 보입니다.
              </p>
            </div>
          )}
        </article>
      </section>
    </div>
  );
};

const ResourceC = () => {
  const { tab, setTab, on, setOn, go } = useGo('basic');
  const [v, setV] = useState(RESOURCE_INITIAL);
  const [section, setSection] = useState(RESOURCE.section);
  const [seriesLists, setSeriesLists] = useState<Record<string, ListItem[]>>(SERIES_BY_SECTION);
  const seriesList = seriesLists[section] ?? [];
  const set = (k: 'series' | 'episode' | 'title' | 'date' | 'passage' | 'video') => (x: string) =>
    setV(prev => ({ ...prev, [k]: x }));
  return (
    <>
      <PageHeader title={RESOURCE.title} />
      <Split
        preview={<ResourcePreview v={v} on={on} go={go} />}
        panel={
          <Tabs value={tab} onValueChange={t => setTab(String(t))}>
            <CardHeader>
              <TabsList className="w-full">
                <TabsTrigger value="basic">기본</TabsTrigger>
                <TabsTrigger value="file">파일</TabsTrigger>
                <TabsTrigger value="video">설교 영상</TabsTrigger>
              </TabsList>
            </CardHeader>
            <CardContent>
              <TabsContent value="basic">
                <FieldGroup>
                  <SelectField
                    id="c-section"
                    label="분류"
                    options={SECTIONS}
                    defaultValue={section}
                    onValueChange={x => {
                      setSection(x);
                      // 분류를 바꾸면 그 분류의 묶음에서 다시 고른다
                      set('series')(seriesLists[x]?.find(s => s.active)?.label ?? '');
                    }}
                    required
                  />
                  <div className="grid grid-cols-[minmax(0,1fr)_5rem] items-start gap-4">
                    <SelectField
                      key={section}
                      id="c-series"
                      label="1 묶음"
                      options={seriesList
                        .filter(s => s.active || s.label === v.series)
                        .map(s => ({ value: s.key, label: s.label }))}
                      defaultValue={seriesList.find(s => s.label === v.series)?.key ?? ''}
                      onValueChange={k => {
                        setOn(1);
                        set('series')(seriesList.find(s => s.key === k)?.label ?? '');
                      }}
                      required
                      action={
                        <ListEditDialog
                          noun="묶음"
                          usedUnit="개"
                          items={seriesList}
                          showSlug
                          onSave={next => {
                            const cur = seriesList.find(s => s.label === v.series)?.key;
                            setSeriesLists(prev => ({ ...prev, [section]: next }));
                            // 고른 묶음의 이름을 바꿨으면 미리보기도 새 이름으로
                            const renamed = next.find(s => s.key === cur)?.label;
                            if (renamed) set('series')(renamed);
                          }}
                        />
                      }
                    />
                    <Text
                      id="c-episode"
                      label="회차"
                      value={v.episode}
                      onChange={set('episode')}
                      onFocus={() => setOn(1)}
                    />
                  </div>
                  <Text
                    id="c-title"
                    label="2 제목"
                    value={v.title}
                    onChange={set('title')}
                    onFocus={() => setOn(2)}
                    required
                  />
                  <DateField
                    id="c-date"
                    label="3 날짜"
                    defaultValue={v.date}
                    onValueChange={x => {
                      setOn(3);
                      set('date')(x);
                    }}
                  />
                  <Text
                    id="c-passage"
                    label="3 본문"
                    value={v.passage}
                    onChange={set('passage')}
                    onFocus={() => setOn(3)}
                  />
                </FieldGroup>
              </TabsContent>
              <TabsContent value="file">
                <FieldGroup>
                  <PdfField
                    id="c-file"
                    label="4 원본(PDF · 한글)"
                    file={RESOURCE.file}
                    onChange={f => {
                      setOn(4);
                      setV(prev => ({ ...prev, hasFile: Boolean(f) }));
                    }}
                  />
                </FieldGroup>
              </TabsContent>
              <TabsContent value="video">
                <YoutubeField
                  id="c-videos"
                  label="5 설교 영상 주소"
                  value={v.video}
                  onChange={set('video')}
                  onFocus={() => setOn(5)}
                  description="넣으면 문서 열람 페이지에 «설교 영상 보기» 가 생깁니다."
                />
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
        <>
          <Button variant="outline">
            <ListIcon data-icon="inline-start" />
            목록
          </Button>
          <Button variant="outline">
            <HistoryIcon data-icon="inline-start" />
            변경 이력
          </Button>
          <Button variant="outline">
            <ExternalLinkIcon data-icon="inline-start" />
            사이트에서 보기
          </Button>
          <Button variant="destructive">
            <TrashIcon data-icon="inline-start" />
            휴지통으로
          </Button>
          <Button variant="accent" nativeButton={false} render={<a href="?s=resource&v=c" />}>
            <PencilIcon data-icon="inline-start" />
            수정
          </Button>
        </>
      }
    />
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="bg-muted min-w-0 rounded-xl border p-3 md:p-5">
        <ResourcePreview v={RESOURCE_INITIAL} on={0} />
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
              ['설교 영상', RESOURCE.videoTitle],
              ['주소', `/resources/sunday-sermon/${RESOURCE.slug}`],
              ['등록', RESOURCE.created],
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

// ── 주보 등록 ──
// 매주 올리는 글이라 «놓치기 쉬운 것» 을 화면이 확인한다: 주일 날짜인지 · 같은 날 주보가 있는지 · 그림 수가 지난주와 같은지 ·
// 펼친 두 면(가로) 그림인지 · 순서. 왼쪽은 공개 주보 화면(BulletinPage)의 모양 — 머리 · 다른 주보 보기 · 쪽 넘김 · 썸네일.
const BUL_PINS = {
  date: { n: 1, tab: '', field: 'c-bul-date' },
  pages: { n: 2, tab: '', field: 'c-bul-pages' },
} satisfies Record<string, Pin>;

type Sheet = { key: string; name: string; src: string | null; w: number; h: number };

const PLACEHOLDER_SHEETS: Sheet[] = [1, 2, 3, 4].map(n => ({
  key: `p${n}`,
  name: `주보_1122_${n}.jpg`,
  src: null,
  w: 2480,
  h: 1754,
}));

const dayName = (iso: string) => format(parseISO(iso), 'EEEE', { locale: ko });
const monthDay = (iso: string) => format(parseISO(iso), 'M월 d일', { locale: ko });

/** 펼친 두 면 자리 그림 — 실제 그림을 고르기 전 */
const SpreadSketch = ({ n, small }: { n: number; small?: boolean }) => (
  <div className="bg-b1-surface grid size-full grid-cols-2 gap-[4%] p-[4%]">
    {[0, 1].map(side => (
      <div key={side} className="flex flex-col gap-[6%]">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} aria-hidden className="bg-b1-placeholder h-[6%] rounded-full" />
        ))}
        {!small && (
          <span className="text-b1-sub mt-auto text-[10px]">
            {n}장 · {side === 0 ? '왼쪽' : '오른쪽'}
          </span>
        )}
      </div>
    ))}
  </div>
);

const SheetImage = ({ sheet, n, small }: { sheet: Sheet; n: number; small?: boolean }) =>
  sheet.src ? (
    // eslint-disable-next-line @next/next/no-img-element -- 고른 파일(blob:)을 바로 보인다(시안)
    <img src={sheet.src} alt={`${n}장`} className="size-full object-contain" />
  ) : (
    <SpreadSketch n={n} small={small} />
  );

type Check = { level: 'ok' | 'warn' | 'error'; text: string };

const BulletinC = () => {
  const { on, setOn, go } = useGo('');
  const [date, setDate] = useState(BULLETIN.date);
  const [sheets, setSheets] = useState<Sheet[]>(PLACEHOLDER_SHEETS);
  const [sel, setSel] = useState(0);
  const [half, setHalf] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // 고른 순서가 아니라 파일 이름 순서로(숫자는 숫자대로 — 주보_2 가 주보_10 앞) 한꺼번에 붙인다
  const addFiles = async (files: File[]) => {
    const images = files
      .filter(f => f.type.startsWith('image/'))
      .sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }));
    const loaded = await Promise.all(
      images.map(
        f =>
          new Promise<Sheet>(resolve => {
            const src = URL.createObjectURL(f);
            const img = new window.Image();
            img.onload = () =>
              resolve({ key: src, name: f.name, src, w: img.naturalWidth, h: img.naturalHeight });
            img.src = src;
          })
      )
    );
    setSheets(prev => [...prev, ...loaded]);
  };

  // 확인 — 저장을 막는 것(error)과 알려만 주는 것(warn)
  const last = BULLETIN.existing[0];
  const dup = BULLETIN.existing.find(b => b.date === date);
  const portrait = sheets.map((s, i) => (s.h > s.w ? i + 1 : 0)).filter(Boolean);
  const checks: Check[] = [
    !date
      ? { level: 'error', text: '주일 날짜를 골라 주세요.' }
      : getDay(parseISO(date)) === 0
        ? { level: 'ok', text: `${monthDay(date)}은 주일입니다.` }
        : {
            level: 'warn',
            text: `${monthDay(date)}은 ${dayName(date)}입니다. 주일 날짜가 맞는지 확인해 주세요.`,
          },
    dup
      ? {
          level: 'error',
          text: `${monthDay(dup.date)} 주보가 이미 있습니다. 그 주보를 고치거나 날짜를 바꿔 주세요.`,
        }
      : { level: 'ok', text: '같은 날 주보가 없습니다.' },
    sheets.length === 0
      ? { level: 'error', text: '주보 파일을 올려 주세요.' }
      : sheets.length === last.pages
        ? { level: 'ok', text: `주보 파일 ${sheets.length}장 — 지난주와 같습니다.` }
        : {
            level: 'warn',
            text: `주보 파일 ${sheets.length}장 — 지난주(${monthDay(last.date)})는 ${last.pages}장이었습니다.`,
          },
    portrait.length === 0
      ? { level: 'ok', text: '모두 펼친 두 면(가로) 그림입니다.' }
      : {
          level: 'warn',
          text: `${portrait.join(', ')}장이 세로 그림입니다. 펼친 두 면을 한 장으로 올렸는지 확인해 주세요.`,
        },
  ];
  const blocked = checks.some(c => c.level === 'error');
  const latest = !BULLETIN.existing.some(b => b.date > date);
  const cur = sheets[Math.min(sel, sheets.length - 1)];
  const year = date ? date.slice(0, 4) : '';

  return (
    <>
      <PageHeader title="주보 등록" />
      <Split
        preview={
          <div className="bg-b1-bg text-b1-text overflow-hidden rounded-xl border">
            <div className="border-b1-border bg-b1-surface relative flex items-start justify-between gap-3 border-b px-4 py-4">
              <div className="relative pr-8">
                <p
                  className={cn(
                    'text-h3 m-0 font-bold',
                    on === 1 && 'bg-b1-accent-soft rounded px-1'
                  )}
                >
                  {date ? `${monthDay(date)} 주보` : '날짜 없음'}
                </p>
                <p className="text-b1-sub text-caption m-0 mt-1">
                  {year}년{latest ? ' · 최신 주보' : ''}
                </p>
                <PinButton
                  pin={BUL_PINS.date}
                  on={on === 1}
                  label="주일 날짜"
                  go={go}
                  className="top-0.5 right-0"
                />
              </div>
              <span className="border-b1-border text-caption inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5">
                <Maximize2Icon aria-hidden className="size-3.5" />
                크게 보기
              </span>
            </div>
            <div className="grid grid-cols-[10.5rem_minmax(0,1fr)]">
              <nav
                aria-label="다른 주보 보기(미리보기)"
                className="border-b1-border flex flex-col gap-1 border-r p-3 text-sm"
              >
                <span className="text-caption font-semibold">다른 주보 보기</span>
                <span className="text-b1-sub text-caption mt-2">{year}년</span>
                {[
                  { date, pages: sheets.length, mine: true },
                  ...BULLETIN.existing.map(b => ({ ...b, mine: false })),
                ]
                  .filter(b => b.date)
                  .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.mine ? -1 : 1))
                  .map(b => (
                    <span
                      key={`${b.date}-${b.mine}`}
                      className={cn(
                        'flex items-center justify-between gap-1 rounded-md px-2 py-1.5 whitespace-nowrap',
                        b.mine && 'bg-b1-accent-soft text-b1-accent font-semibold',
                        b.mine && dup && 'text-destructive bg-destructive/10'
                      )}
                    >
                      {monthDay(b.date)} 주보
                      {b.mine && (
                        <Badge variant={dup ? 'destructive' : 'default'}>
                          {dup ? '겹침' : '새로'}
                        </Badge>
                      )}
                    </span>
                  ))}
              </nav>
              <div className="relative flex min-w-0 flex-col gap-3 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-caption flex items-center gap-3 tabular-nums">
                    <ChevronLeftIcon aria-hidden className="text-b1-sub size-4" />
                    {sheets.length ? Math.min(sel, sheets.length - 1) + 1 : 0} / {sheets.length}장
                    <ChevronRightIcon aria-hidden className="size-4" />
                  </span>
                  <ToggleGroup
                    size="sm"
                    variant="outline"
                    aria-label="보기"
                    value={[half ? 'half' : 'spread']}
                    onValueChange={next => next[0] && setHalf(next[0] === 'half')}
                  >
                    <ToggleGroupItem value="half">한 면</ToggleGroupItem>
                    <ToggleGroupItem value="spread">양면</ToggleGroupItem>
                  </ToggleGroup>
                </div>
                <div
                  className={cn(
                    'bg-b1-surface relative overflow-hidden rounded-sm shadow-sm',
                    on === 2 && 'ring-b1-accent ring-2 ring-offset-2'
                  )}
                  style={{
                    aspectRatio: cur ? `${half ? cur.w / 2 : cur.w} / ${cur.h}` : '1.414 / 1',
                  }}
                >
                  {cur ? (
                    <div className={cn('absolute inset-y-0 left-0', half ? 'w-[200%]' : 'w-full')}>
                      <SheetImage sheet={cur} n={Math.min(sel, sheets.length - 1) + 1} />
                    </div>
                  ) : (
                    <span className="text-b1-sub absolute inset-0 grid place-items-center text-sm">
                      그림이 없습니다
                    </span>
                  )}
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {sheets.map((s, i) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setSel(i)}
                      className={cn(
                        'flex w-20 shrink-0 flex-col items-center gap-1 rounded-md border p-1 text-[11px]',
                        i === sel ? 'border-b1-accent' : 'border-transparent'
                      )}
                    >
                      <span className="relative block aspect-[1.414/1] w-full overflow-hidden">
                        <SheetImage sheet={s} n={i + 1} small />
                      </span>
                      {i + 1} / {sheets.length}
                    </button>
                  ))}
                </div>
                <PinButton
                  pin={BUL_PINS.pages}
                  on={on === 2}
                  label="그림"
                  go={go}
                  className="top-14 right-5"
                />
              </div>
            </div>
          </div>
        }
        panel={
          <>
            <CardHeader>
              <CardTitle>주보</CardTitle>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <DateField
                  id="c-bul-date"
                  label="1 주일 날짜"
                  defaultValue={date}
                  required
                  invalid={Boolean(dup)}
                  onValueChange={d => {
                    setOn(1);
                    setDate(d);
                  }}
                >
                  {dup && <FieldError>{monthDay(dup.date)} 주보가 이미 있습니다.</FieldError>}
                </DateField>
                <Field>
                  <FieldLabel htmlFor="c-bul-pages">
                    2 주보 파일(펼친 두 면 한 장씩)
                    <RequiredMark />
                  </FieldLabel>
                  <SortableList
                    items={sheets}
                    idOf={s => s.key}
                    nameOf={s => `${sheets.indexOf(s) + 1}장 ${s.name}`}
                    onReorder={setSheets}
                    className="flex flex-col gap-1.5"
                  >
                    {(s, i, handle) => (
                      <div
                        className={cn(
                          'bg-background flex items-center gap-2 rounded-md border p-1.5 text-sm',
                          i === sel && 'border-primary'
                        )}
                      >
                        {handle}
                        <button
                          type="button"
                          className="relative aspect-[1.414/1] w-14 shrink-0 overflow-hidden rounded-sm border"
                          aria-label={`${i + 1}장 미리보기에서 보기`}
                          onClick={() => {
                            setOn(2);
                            setSel(i);
                          }}
                        >
                          <SheetImage sheet={s} n={i + 1} small />
                        </button>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="font-medium tabular-nums">{i + 1}장</span>
                          <span className="text-muted-foreground truncate text-xs">{s.name}</span>
                        </span>
                        {s.h > s.w && <Badge variant="outline">세로</Badge>}
                        <Button
                          size="icon-sm"
                          variant="destructive"
                          aria-label={`${i + 1}장 빼기`}
                          onClick={() => setSheets(prev => prev.filter((_, j) => j !== i))}
                        >
                          <XIcon />
                        </Button>
                      </div>
                    )}
                  </SortableList>
                  <div
                    className="flex items-center justify-center rounded-lg border border-dashed p-4"
                    onDragOver={e => e.preventDefault()}
                    onDrop={e => {
                      e.preventDefault();
                      void addFiles(Array.from(e.dataTransfer.files));
                    }}
                  >
                    <Button
                      id="c-bul-pages"
                      type="button"
                      variant="outline"
                      onClick={() => input.current?.click()}
                      onFocus={() => setOn(2)}
                    >
                      <PlusIcon data-icon="inline-start" />
                      주보 파일 올리기
                    </Button>
                    <input
                      ref={input}
                      type="file"
                      multiple
                      accept="image/*"
                      aria-hidden
                      tabIndex={-1}
                      className="sr-only"
                      onChange={e => {
                        void addFiles(Array.from(e.target.files ?? []));
                        e.target.value = '';
                      }}
                    />
                  </div>
                  <FieldDescription>
                    여러 파일을 한 번에 올리면 파일 이름 순서로 붙습니다. 끌어다 놓아도 됩니다.
                    순서는 ⠿ 손잡이를 끌거나 화살표로 바꿉니다.
                  </FieldDescription>
                </Field>
                <Field>
                  <FieldLabel>올리기 전 확인</FieldLabel>
                  <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">
                    {checks.map(c => (
                      <li
                        key={c.text}
                        className={cn(
                          'flex items-start gap-2',
                          c.level === 'error' && 'text-destructive'
                        )}
                      >
                        {c.level === 'ok' ? (
                          <CircleCheckIcon
                            aria-label="확인됨"
                            className="text-primary mt-0.5 size-4 shrink-0"
                          />
                        ) : c.level === 'warn' ? (
                          <TriangleAlertIcon
                            aria-label="확인 필요"
                            className="mt-0.5 size-4 shrink-0"
                          />
                        ) : (
                          <CircleXIcon
                            aria-label="저장할 수 없음"
                            className="mt-0.5 size-4 shrink-0"
                          />
                        )}
                        {c.text}
                      </li>
                    ))}
                  </ul>
                </Field>
              </FieldGroup>
            </CardContent>
            <CardFooter className="flex justify-end gap-2">
              <Button variant="ghost">취소</Button>
              <Button variant="outline">임시 저장</Button>
              <Button disabled={blocked}>공개</Button>
            </CardFooter>
          </>
        }
      />
    </>
  );
};

// ── 교회앨범 등록 ──
// 왼쪽은 공개 앨범 화면(«함께한 기록» 목록 + 화보)의 모양 — 새 앨범이 목록 어디에 어떤 썸네일로 들어가는지, 화보가 어떻게 넘어가는지.
// 첫 장이 목록 썸네일이 된다. 사진은 파일 이름 순서로 붙고 손잡이를 끌거나 화살표로 바꾼다(주보와 같은 방식).
const ALB_PINS = {
  title: { n: 1, tab: '', field: 'c-alb-title' },
  category: { n: 2, tab: '', field: 'c-alb-category' },
  photos: { n: 3, tab: '', field: 'c-alb-photos' },
} satisfies Record<string, Pin>;

const ALBUM_MAX = 30;
const ALBUM_START: Sheet[] = [...DEPT.photos, HERO.photo].map((p, i) => ({
  key: `a${i}`,
  name: `찬양축제_${String(i + 1).padStart(2, '0')}.jpg`,
  src: p.src.src,
  w: p.src.width,
  h: p.src.height,
}));

const AlbumC = () => {
  const { on, setOn, go } = useGo('');
  const [title, setTitle] = useState(ALBUM.title);
  const [cats, setCats] = useState<ListItem[]>(ALBUM.categories);
  const [cat, setCat] = useState(ALBUM.categories[0].key);
  const [photos, setPhotos] = useState<Sheet[]>(ALBUM_START);
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const catLabel = cats.find(c => c.key === cat)?.label ?? '';

  const addFiles = async (files: File[]) => {
    const images = files
      .filter(f => f.type.startsWith('image/'))
      .sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }));
    const loaded = await Promise.all(
      images.map(
        f =>
          new Promise<Sheet>(resolve => {
            const src = URL.createObjectURL(f);
            const img = new window.Image();
            img.onload = () =>
              resolve({ key: src, name: f.name, src, w: img.naturalWidth, h: img.naturalHeight });
            img.src = src;
          })
      )
    );
    setPhotos(prev => [...prev, ...loaded].slice(0, ALBUM_MAX));
  };

  const sameTitle = ALBUM.existing.some(a => a.title === title.trim());
  const checks: Check[] = [
    !title.trim()
      ? { level: 'error', text: '제목을 적어 주세요.' }
      : sameTitle
        ? { level: 'warn', text: '같은 제목의 앨범이 이미 있습니다. 다른 행사인지 확인해 주세요.' }
        : { level: 'ok', text: '제목이 있습니다.' },
    photos.length === 0
      ? { level: 'error', text: '사진을 올려 주세요.' }
      : { level: 'ok', text: `사진 ${photos.length}장 (${ALBUM_MAX}장까지).` },
    ...(photos.length >= ALBUM_MAX
      ? [
          {
            level: 'warn' as const,
            text: `${ALBUM_MAX}장이 다 찼습니다. 더 올리려면 앨범을 나눠 주세요.`,
          },
        ]
      : []),
    photos.length > 0
      ? { level: 'ok', text: `1장(${photos[0].name})이 목록 썸네일이 됩니다.` }
      : { level: 'warn', text: '첫 장이 목록 썸네일이 됩니다.' },
  ];
  const blocked = checks.some(c => c.level === 'error');
  const cur = photos[Math.min(sel, photos.length - 1)];
  const list = [
    {
      title: title.trim() || '제목 없음',
      category: catLabel,
      mine: true,
      thumb: photos[0] ?? null,
    },
    ...ALBUM.existing.map(a => ({ ...a, mine: false, thumb: null as Sheet | null })),
  ];

  return (
    <>
      <PageHeader title="교회앨범 등록" />
      <Split
        preview={
          <div className="bg-b1-bg text-b1-text overflow-hidden rounded-xl border p-4">
            <p className="text-body m-0 font-bold">함께한 기록</p>
            <div className="mt-3 grid gap-4 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
              <div className="flex flex-col">
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {['전체', ...cats.filter(c => c.active).map(c => c.label)].map(c => (
                    <span
                      key={c}
                      className={cn(
                        'text-caption rounded-full border px-2.5 py-1',
                        c === '전체' &&
                          'bg-b1-accent-soft text-b1-accent border-transparent font-semibold'
                      )}
                    >
                      {c}
                    </span>
                  ))}
                </div>
                <span className="text-b1-sub text-caption mb-1">{list.length}개의 기록</span>
                <ol className="border-b1-border m-0 list-none border-t p-0">
                  {list.map(a => (
                    <li
                      key={`${a.title}-${a.mine}`}
                      className={cn(
                        'border-b1-border relative flex items-center gap-3 border-b py-2.5 pr-2 pl-2',
                        a.mine && 'bg-b1-accent-soft border-l-b1-accent border-l-2'
                      )}
                    >
                      <span className="bg-b1-placeholder relative aspect-square w-11 shrink-0 overflow-hidden rounded-sm">
                        {a.thumb?.src && (
                          // eslint-disable-next-line @next/next/no-img-element -- 시안(고른 파일 · 레포 사진)
                          <img src={a.thumb.src} alt="" className="size-full object-cover" />
                        )}
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span
                          className={cn(
                            'text-b1-sub text-[11px]',
                            a.mine && on === 2 && 'text-b1-accent font-semibold'
                          )}
                        >
                          {a.category}
                        </span>
                        <span
                          className={cn(
                            'truncate text-sm font-semibold',
                            a.mine && 'text-b1-accent',
                            a.mine && on === 1 && 'underline'
                          )}
                        >
                          {a.title}
                        </span>
                      </span>
                      {a.mine && <Badge className="mr-7 ml-auto shrink-0">새로</Badge>}
                      {a.mine && (
                        <PinButton
                          pin={ALB_PINS.title}
                          on={on === 1 || on === 2}
                          label="제목 · 분류"
                          go={go}
                          className="top-1/2 right-1 -translate-y-1/2"
                        />
                      )}
                    </li>
                  ))}
                </ol>
              </div>
              <div className="relative flex min-w-0 flex-col gap-2">
                <div
                  className={cn(
                    'bg-b1-placeholder relative grid aspect-[4/3] place-items-center overflow-hidden rounded-xl',
                    on === 3 && 'ring-b1-accent ring-2 ring-offset-2'
                  )}
                >
                  {cur?.src ? (
                    // eslint-disable-next-line @next/next/no-img-element -- 시안(고른 파일 · 레포 사진)
                    <img src={cur.src} alt="" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-b1-sub text-sm">사진이 없습니다</span>
                  )}
                  <PinButton
                    pin={ALB_PINS.photos}
                    on={on === 3}
                    label="사진"
                    go={go}
                    className="top-2 right-2"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-b1-sub text-caption">
                    {catLabel} · {photos.length}장의 화보
                  </span>
                  <span className="border-b1-border text-caption inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5">
                    <Maximize2Icon aria-hidden className="size-3.5" />
                    크게 보기
                  </span>
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {photos.map((p, i) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setSel(i)}
                      className={cn(
                        'relative aspect-square w-12 shrink-0 overflow-hidden rounded-sm border-2',
                        i === sel ? 'border-b1-accent' : 'border-transparent'
                      )}
                      aria-label={`${i + 1}번째 사진 보기`}
                    >
                      {p.src && (
                        // eslint-disable-next-line @next/next/no-img-element -- 시안
                        <img src={p.src} alt="" className="size-full object-cover" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        }
        panel={
          <>
            <CardHeader>
              <CardTitle>교회앨범</CardTitle>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Text
                  id="c-alb-title"
                  label="1 제목"
                  value={title}
                  onChange={setTitle}
                  onFocus={() => setOn(1)}
                  required
                />
                <SelectField
                  id="c-alb-category"
                  label="2 분류"
                  options={cats
                    .filter(c => c.active || c.key === cat)
                    .map(c => ({ value: c.key, label: c.label }))}
                  defaultValue={cat}
                  onValueChange={k => {
                    setOn(2);
                    setCat(k);
                  }}
                  required
                  action={
                    <ListEditDialog
                      noun="분류"
                      usedUnit="개"
                      items={cats}
                      showSlug
                      onSave={setCats}
                    />
                  }
                />
                <Field>
                  <FieldLabel htmlFor="c-alb-photos">
                    3 사진 ({photos.length}/{ALBUM_MAX})
                    <RequiredMark />
                  </FieldLabel>
                  <SortableList
                    grid
                    items={photos}
                    idOf={p => p.key}
                    nameOf={p => `${photos.indexOf(p) + 1}번째 사진`}
                    onReorder={setPhotos}
                    className="grid grid-cols-3 gap-1.5"
                  >
                    {(p, i, handle) => (
                      <div
                        className={cn(
                          'bg-background relative overflow-hidden rounded-md border',
                          i === sel && 'border-primary'
                        )}
                      >
                        <button
                          type="button"
                          className="block aspect-square w-full"
                          aria-label={`${i + 1}번째 사진 미리보기에서 보기`}
                          onClick={() => {
                            setOn(3);
                            setSel(i);
                          }}
                        >
                          {p.src && (
                            // eslint-disable-next-line @next/next/no-img-element -- 시안
                            <img src={p.src} alt="" className="size-full object-cover" />
                          )}
                        </button>
                        <Badge
                          variant={i === 0 ? 'default' : 'secondary'}
                          className="absolute top-1 left-1"
                        >
                          {i === 0 ? '썸네일' : i + 1}
                        </Badge>
                        <div className="bg-background/90 absolute inset-x-0 bottom-0 flex justify-between">
                          {handle}
                          <Button
                            size="icon-sm"
                            variant="destructive"
                            aria-label={`${i + 1}번째 사진 빼기`}
                            onClick={() => setPhotos(prev => prev.filter((_, j) => j !== i))}
                          >
                            <XIcon />
                          </Button>
                        </div>
                      </div>
                    )}
                  </SortableList>
                  <div
                    className="flex items-center justify-center rounded-lg border border-dashed p-4"
                    onDragOver={e => e.preventDefault()}
                    onDrop={e => {
                      e.preventDefault();
                      void addFiles(Array.from(e.dataTransfer.files));
                    }}
                  >
                    <Button
                      id="c-alb-photos"
                      type="button"
                      variant="outline"
                      disabled={photos.length >= ALBUM_MAX}
                      onClick={() => input.current?.click()}
                      onFocus={() => setOn(3)}
                    >
                      <PlusIcon data-icon="inline-start" />
                      사진 올리기
                    </Button>
                    <input
                      ref={input}
                      type="file"
                      multiple
                      accept="image/*"
                      aria-hidden
                      tabIndex={-1}
                      className="sr-only"
                      onChange={e => {
                        void addFiles(Array.from(e.target.files ?? []));
                        e.target.value = '';
                      }}
                    />
                  </div>
                  <FieldDescription>
                    여러 장을 한 번에 올리면 파일 이름 순서로 붙습니다. 순서는 ⠿ 손잡이를 끌거나
                    화살표로 바꾸고, 첫 장이 목록 썸네일입니다.
                  </FieldDescription>
                </Field>
                <Field>
                  <FieldLabel>올리기 전 확인</FieldLabel>
                  <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">
                    {checks.map(c => (
                      <li
                        key={c.text}
                        className={cn(
                          'flex items-start gap-2',
                          c.level === 'error' && 'text-destructive'
                        )}
                      >
                        {c.level === 'ok' ? (
                          <CircleCheckIcon
                            aria-label="확인됨"
                            className="text-primary mt-0.5 size-4 shrink-0"
                          />
                        ) : c.level === 'warn' ? (
                          <TriangleAlertIcon
                            aria-label="확인 필요"
                            className="mt-0.5 size-4 shrink-0"
                          />
                        ) : (
                          <CircleXIcon
                            aria-label="저장할 수 없음"
                            className="mt-0.5 size-4 shrink-0"
                          />
                        )}
                        {c.text}
                      </li>
                    ))}
                  </ul>
                </Field>
              </FieldGroup>
            </CardContent>
            <CardFooter className="flex justify-end gap-2">
              <Button variant="ghost">취소</Button>
              <Button variant="outline">임시 저장</Button>
              <Button disabled={blocked}>공개</Button>
            </CardFooter>
          </>
        }
      />
    </>
  );
};

export const VariantC = ({ screen }: { screen: Screen }) =>
  screen === 'dept' ? (
    <DeptC />
  ) : screen === 'hero' ? (
    <HeroC />
  ) : screen === 'resource' ? (
    <ResourceC />
  ) : screen === 'bulletin' ? (
    <BulletinC />
  ) : screen === 'album' ? (
    <AlbumC />
  ) : (
    <DetailC />
  );
