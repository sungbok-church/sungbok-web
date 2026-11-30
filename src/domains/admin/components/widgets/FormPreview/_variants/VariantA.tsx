'use client';

// 시안 A — 공개 화면 순서 + 자리 지도. 칸을 공개 화면에 나오는 순서로 묶고 칸 이름을 자리 이름으로 짓는다.
// 오른쪽 지도(공개 페이지 축소 도식)가 지금 고치는 칸의 자리를 밝힌다. 넓으면 칸을 2열로.
import { RequiredMark } from '@/domains/admin/components/features/AdminForm';
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { ContentStatusBadge } from '@/domains/admin/components/features/StatusBadge';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Field, FieldGroup, FieldLabel } from '@/shared/components/ui/field';
import { Input } from '@/shared/components/ui/input';
import { Textarea } from '@/shared/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/shared/components/ui/toggle-group';
import { cn } from '@/shared/lib/utils';
import { ExternalLinkIcon, FileTextIcon, PencilIcon, PlusIcon } from 'lucide-react';
import Image from 'next/image';
import { type ReactNode, useState } from 'react';

import { DEPT, HERO, type Photo, RESOURCE, type Screen } from './data';

type SpotProps = { spot: string; onSpot: (s: string) => void };

const Text = ({
  id,
  label,
  defaultValue,
  multiline,
  required,
  className,
  hideLabel,
  spot,
  onSpot,
}: SpotProps & {
  id: string;
  label: string;
  defaultValue: string;
  multiline?: boolean;
  required?: boolean;
  className?: string;
  /** 묶음 제목이 곧 칸 이름일 때 — 같은 말을 두 번 보이지 않는다(낭독기에는 남긴다) */
  hideLabel?: boolean;
}) => (
  <Field className={className}>
    <FieldLabel htmlFor={id} className={cn(hideLabel && 'sr-only')}>
      {label}
      {required && <RequiredMark />}
    </FieldLabel>
    {multiline ? (
      <Textarea id={id} defaultValue={defaultValue} rows={4} onFocus={() => onSpot(spot)} />
    ) : (
      <Input id={id} defaultValue={defaultValue} onFocus={() => onSpot(spot)} />
    )}
  </Field>
);

const Thumb = ({ photo, tag }: { photo: Photo; tag?: string }) => (
  <figure className="relative m-0 aspect-[4/3] overflow-hidden rounded-lg border">
    <Image src={photo.src} alt={photo.alt} fill sizes="240px" className="object-cover" />
    {tag && (
      <Badge variant="secondary" className="absolute top-2 left-2">
        {tag}
      </Badge>
    )}
  </figure>
);

/** 번호 붙은 묶음 — 번호는 지도의 번호와 같다 */
const Step = ({
  n,
  title,
  spot,
  active,
  onSpot,
  children,
}: {
  n: number;
  title: string;
  spot: string;
  active: string;
  onSpot: (s: string) => void;
  children: ReactNode;
}) => (
  <Card
    onPointerEnter={() => onSpot(spot)}
    className={cn('transition-shadow', active === spot && 'ring-primary ring-2')}
  >
    <CardHeader>
      <CardTitle className="flex items-center gap-2">
        <Badge variant={active === spot ? 'default' : 'outline'}>{n}</Badge>
        {title}
      </CardTitle>
    </CardHeader>
    <CardContent>{children}</CardContent>
  </Card>
);

// ── 지도: 공개 페이지 축소 도식 ──
const Block = ({
  on,
  n,
  label,
  className,
  children,
}: {
  on: boolean;
  n?: number;
  label?: string;
  className?: string;
  children?: ReactNode;
}) => (
  <div
    className={cn(
      'bg-muted relative rounded-md border border-transparent transition-colors',
      on && 'border-primary bg-primary/15',
      className
    )}
  >
    {(n || label) && (
      <span
        className={cn(
          'text-muted-foreground absolute top-1 left-1.5 flex items-center gap-1 text-xs',
          on && 'text-primary font-medium'
        )}
      >
        {n && <span className="tabular-nums">{n}</span>}
        {label}
      </span>
    )}
    {children}
  </div>
);

const Line = ({ w = 'w-full' }: { w?: string }) => (
  <div className={cn('bg-border h-1.5 rounded-full', w)} />
);

const SiteMap = ({ screen, active }: { screen: Screen; active: string }) => {
  if (screen === 'dept')
    return (
      <div className="flex flex-col gap-2">
        <Block
          on={active === 'door' || active === 'tagline'}
          n={1}
          label="첫 사진"
          className="aspect-[4/3]"
        >
          <div
            className={cn(
              'bg-foreground/20 absolute inset-x-3 bottom-3 h-3 rounded-sm',
              active === 'tagline' && 'bg-primary'
            )}
          />
        </Block>
        <Block
          on={active === 'facts'}
          n={2}
          label="정보 줄"
          className="flex h-9 items-end gap-1 px-1.5 pb-1.5"
        >
          <Line w="w-1/4" />
          <Line w="w-1/4" />
          <div
            className={cn('bg-border h-1.5 w-1/5 rounded-full', active === 'facts' && 'bg-primary')}
          />
        </Block>
        <Block
          on={active === 'intro'}
          n={3}
          label="소개 글"
          className="flex h-14 flex-col justify-end gap-1 p-1.5"
        >
          <Line />
          <Line w="w-4/5" />
        </Block>
        <Block
          on={active === 'staff'}
          n={4}
          label="담당자"
          className="flex h-16 flex-col justify-end gap-1.5 p-1.5"
        >
          {[0, 1].map(i => (
            <div key={i} className="flex items-center gap-1.5">
              <div className="bg-border h-4 w-3 rounded-sm" />
              <Line w="w-2/3" />
            </div>
          ))}
        </Block>
        <Block
          on={active === 'extra'}
          n={5}
          label="소개 맨 아래"
          className="flex h-9 items-end p-1.5"
        >
          <Line w="w-3/4" />
        </Block>
        <Block
          on={active === 'showcase'}
          n={6}
          label="사진 쇼케이스"
          className="grid h-20 grid-cols-3 items-end gap-1 p-1.5 pt-5"
        >
          {[0, 1, 2].map(i => (
            <div key={i} className="bg-border h-full rounded-sm" />
          ))}
        </Block>
      </div>
    );
  if (screen === 'hero')
    return (
      <div className="flex flex-col gap-2">
        <Block on={active === 'hero'} n={1} label="첫 화면 (홈 맨 위)" className="aspect-[16/10]" />
        <Block on={false} label="새가족 · 예배 안내" className="h-10" />
        <Block on={false} label="최신 설교 · 라이브" className="h-12" />
        <Block
          on={active === 'lp'}
          n={2}
          label="청년 예배 LP"
          className="flex h-24 items-center justify-center"
        >
          <div
            className={cn(
              'border-border size-14 rounded-full border-8',
              active === 'lp' && 'border-primary'
            )}
          />
        </Block>
        <Block on={false} label="사진 띠" className="h-10" />
      </div>
    );
  // 시트지 — 공개 화면 세 곳
  return (
    <div className="flex flex-col gap-2">
      <Block
        on={active === 'card'}
        n={1}
        label="자료실 목록 카드"
        className="flex h-20 items-end gap-1.5 p-1.5"
      >
        <div className="bg-border h-12 w-9 rounded-sm" />
        <div className="flex flex-1 flex-col gap-1">
          <Line w="w-1/3" />
          <Line />
          <Line w="w-1/2" />
        </div>
      </Block>
      <Block
        on={active === 'viewer'}
        n={2}
        label="시트지 열람"
        className="grid h-24 grid-cols-4 items-end gap-1 p-1.5 pt-5"
      >
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="bg-border h-full rounded-sm" />
        ))}
      </Block>
      <Block
        on={active === 'video'}
        n={3}
        label="설교 영상 화면"
        className="flex h-24 items-end gap-1.5 p-1.5 pt-5"
      >
        <div className="bg-border h-full flex-[2] rounded-sm" />
        <div
          className={cn('bg-border h-2/3 flex-1 rounded-sm', active === 'video' && 'bg-primary')}
        />
      </Block>
    </div>
  );
};

const Layout = ({
  screen,
  active,
  header,
  children,
}: {
  screen: Screen;
  active: string;
  header: ReactNode;
  children: ReactNode;
}) => (
  <>
    {header}
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_16rem] xl:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
      <aside
        aria-label="공개 화면 자리"
        className="bg-card hidden rounded-xl border p-3 lg:sticky lg:top-20 lg:block"
      >
        <SiteMap screen={screen} active={active} />
      </aside>
    </div>
  </>
);

const Actions = () => (
  <div className="flex justify-end gap-2">
    <Button variant="ghost">취소</Button>
    <Button variant="outline">미리보기</Button>
    <Button>저장</Button>
  </div>
);

export const VariantA = ({ screen }: { screen: Screen }) => {
  const [active, setActive] = useState('');
  const s = (spot: string) => ({ spot, onSpot: setActive });
  const step = { active, onSpot: setActive };

  if (screen === 'dept')
    return (
      <Layout screen={screen} active={active} header={<PageHeader title={DEPT.name} />}>
        <Step n={1} title="첫 화면" spot="door" {...step}>
          <FieldGroup className="grid gap-6 md:grid-cols-[14rem_minmax(0,1fr)]">
            <Field onFocus={() => setActive('door')}>
              <FieldLabel>첫 사진</FieldLabel>
              <Thumb photo={DEPT.photos[0]} />
            </Field>
            <Text
              id="a-tagline"
              label="첫 사진 위 큰 문구"
              defaultValue={DEPT.tagline}
              {...s('tagline')}
            />
          </FieldGroup>
        </Step>
        <Step n={2} title="정보 줄" spot="facts" {...step}>
          <FieldGroup className="grid gap-6 md:grid-cols-3">
            <Field data-disabled>
              <FieldLabel htmlFor="a-day">예배</FieldLabel>
              <Input
                id="a-day"
                disabled
                value={`${DEPT.worship.day} ${DEPT.worship.time}`}
                readOnly
              />
            </Field>
            <Field data-disabled>
              <FieldLabel htmlFor="a-place">장소</FieldLabel>
              <Input id="a-place" disabled value={DEPT.worship.place} readOnly />
            </Field>
            <Text id="a-ages" label="대상 나이" defaultValue={DEPT.ages} required {...s('facts')} />
          </FieldGroup>
        </Step>
        <Step n={3} title="소개 글" spot="intro" {...step}>
          <Text
            id="a-intro"
            hideLabel
            label="소개 글"
            defaultValue={DEPT.intro}
            multiline
            required
            {...s('intro')}
          />
        </Step>
        <Step n={4} title="담당자" spot="staff" {...step}>
          <div className="grid gap-4 xl:grid-cols-2">
            {DEPT.staff.map((p, i) => (
              <FieldGroup
                key={p.name}
                className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-4 rounded-lg border p-4"
              >
                <div className="bg-muted relative aspect-[4/5] overflow-hidden rounded-md border">
                  {p.photo && (
                    <Image
                      src={p.photo.src}
                      alt={p.photo.alt}
                      fill
                      sizes="72px"
                      className="object-cover"
                    />
                  )}
                </div>
                <div className="flex min-w-0 flex-col gap-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Text
                      id={`a-staff-${i}-name`}
                      label="이름"
                      defaultValue={p.name}
                      required
                      {...s('staff')}
                    />
                    <Text
                      id={`a-staff-${i}-role`}
                      label="직분"
                      defaultValue={p.role}
                      required
                      {...s('staff')}
                    />
                  </div>
                  <Text
                    id={`a-staff-${i}-greeting`}
                    label="인사말"
                    defaultValue={p.greeting}
                    multiline
                    {...s('staff')}
                  />
                </div>
              </FieldGroup>
            ))}
          </div>
          <Button variant="outline" className="mt-4">
            <PlusIcon data-icon="inline-start" />
            담당자 더하기
          </Button>
        </Step>
        <Step n={5} title="소개 맨 아래 한 줄" spot="extra" {...step}>
          <Text
            id="a-extra"
            hideLabel
            label="소개 맨 아래 한 줄"
            defaultValue={DEPT.extra}
            {...s('extra')}
          />
        </Step>
        <Step n={6} title="사진 쇼케이스" spot="showcase" {...step}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {DEPT.photos.slice(1).map(p => (
              <Thumb key={p.alt} photo={p} />
            ))}
          </div>
        </Step>
        <Actions />
      </Layout>
    );

  if (screen === 'hero') return <HeroA active={active} setActive={setActive} />;

  if (screen === 'resource')
    return (
      <Layout screen={screen} active={active} header={<PageHeader title={RESOURCE.title} />}>
        <Step n={1} title="자료실 목록 카드" spot="card" {...step}>
          <FieldGroup className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
            <Text
              id="a-section"
              label="분류"
              defaultValue={RESOURCE.section}
              required
              {...s('card')}
            />
            <Text
              id="a-series"
              label="묶음"
              defaultValue={RESOURCE.series}
              required
              {...s('card')}
            />
            <Text id="a-episode" label="회차" defaultValue={RESOURCE.episode} {...s('card')} />
            <Text id="a-date" label="날짜" defaultValue={RESOURCE.date} {...s('card')} />
            <Text
              id="a-title"
              label="제목"
              defaultValue={RESOURCE.title}
              required
              className="md:col-span-2 xl:col-span-3"
              {...s('card')}
            />
            <Text id="a-passage" label="본문" defaultValue={RESOURCE.passage} {...s('card')} />
          </FieldGroup>
        </Step>
        <Step n={2} title="시트지 열람" spot="viewer" {...step}>
          <FieldGroup className="grid gap-6 md:grid-cols-[16rem_minmax(0,1fr)]">
            <Field>
              <FieldLabel>원본 파일</FieldLabel>
              <div className="flex items-center gap-2 rounded-lg border p-3 text-sm">
                <FileTextIcon />
                <span className="min-w-0 truncate">{RESOURCE.file.name}</span>
              </div>
            </Field>
            <Field>
              <FieldLabel>쪽 그림 {RESOURCE.pages}장</FieldLabel>
              <div className="grid grid-cols-4 gap-2">
                {Array.from({ length: RESOURCE.pages }, (_, i) => (
                  <div key={i} className="bg-muted aspect-[1/1.414] rounded-md border" />
                ))}
              </div>
            </Field>
          </FieldGroup>
        </Step>
        <Step n={3} title="설교 영상 화면에 붙는 카드" spot="video" {...step}>
          <Text
            id="a-videos"
            hideLabel
            label="연결할 설교 영상"
            defaultValue={RESOURCE.videos}
            multiline
            {...s('video')}
          />
        </Step>
        <Actions />
      </Layout>
    );

  // 상세 — 같은 순서로 읽는다. 묶음마다 [수정]
  return (
    <Layout
      screen="resource"
      active={active}
      header={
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
      }
    >
      <Step n={1} title="자료실 목록 카드" spot="card" {...step}>
        <dl className="m-0 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 xl:grid-cols-4">
          {[
            ['분류', RESOURCE.section],
            ['묶음', `${RESOURCE.series} ${RESOURCE.episode}회`],
            ['날짜', RESOURCE.date],
            ['본문', RESOURCE.passage],
          ].map(([k, v]) => (
            <div key={k} className="flex flex-col gap-1">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="m-0 font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      </Step>
      <Step n={2} title="시트지 열람" spot="viewer" {...step}>
        <div className="grid gap-4 md:grid-cols-[14rem_minmax(0,1fr)]">
          <div className="flex items-center gap-2 self-start rounded-lg border p-3 text-sm">
            <FileTextIcon />
            <span className="min-w-0 truncate">{RESOURCE.file.name}</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {Array.from({ length: RESOURCE.pages }, (_, i) => (
              <div key={i} className="bg-muted aspect-[1/1.414] rounded-md border" />
            ))}
          </div>
        </div>
      </Step>
      <Step n={3} title="설교 영상 화면에 붙는 카드" spot="video" {...step}>
        <p className="m-0 text-sm font-medium">{RESOURCE.videoTitle}</p>
      </Step>
      <p className="text-muted-foreground m-0 text-xs">수정 {RESOURCE.updated}</p>
    </Layout>
  );
};

const HeroA = ({ active, setActive }: { active: string; setActive: (s: string) => void }) => {
  const [kind, setKind] = useState(HERO.kind);
  const s = (spot: string) => ({ spot, onSpot: setActive });
  const step = { active, onSpot: setActive };
  return (
    <Layout screen="hero" active={active} header={<PageHeader title="홈 히어로" />}>
      <Step n={1} title="첫 화면 (홈 맨 위)" spot="hero" {...step}>
        <FieldGroup className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Field>
            <FieldLabel>대표 사진</FieldLabel>
            <Thumb photo={HERO.photo} />
          </Field>
          <div className="flex flex-col gap-6">
            <Field>
              <FieldLabel>보일 것</FieldLabel>
              <ToggleGroup
                variant="outline"
                aria-label="보일 것"
                value={[kind]}
                onValueChange={next => {
                  if (next[0] === 'PHOTO' || next[0] === 'YOUTUBE') setKind(next[0]);
                  setActive('hero');
                }}
              >
                <ToggleGroupItem value="PHOTO">사진</ToggleGroupItem>
                <ToggleGroupItem value="YOUTUBE">유튜브 영상</ToggleGroupItem>
              </ToggleGroup>
            </Field>
            {kind === 'YOUTUBE' && (
              <Text id="a-hero-video" label="유튜브 주소" defaultValue="" required {...s('hero')} />
            )}
            <Text
              id="a-hero-alt"
              label="사진 대체 텍스트"
              defaultValue={HERO.photo.alt}
              {...s('hero')}
            />
          </div>
        </FieldGroup>
      </Step>
      <Step n={2} title="청년 예배 LP 턴테이블" spot="lp" {...step}>
        <FieldGroup className="grid gap-6 md:grid-cols-[10rem_minmax(0,1fr)]">
          <div className="relative aspect-square overflow-hidden rounded-full border">
            <Image src={HERO.lpPoster} alt="" fill sizes="160px" className="object-cover" />
          </div>
          <div className="flex flex-col gap-3">
            <Text
              id="a-lp"
              label="LP 영상 (유튜브 주소)"
              defaultValue={HERO.lpVideo}
              required
              {...s('lp')}
            />
            <div className="flex gap-2">
              <Badge variant="outline">PC · 태블릿</Badge>
            </div>
          </div>
        </FieldGroup>
      </Step>
      <Actions />
    </Layout>
  );
};
