'use client';

import { saveHomePage } from '@/domains/admin/api/actions/homePageActions';
import type { AdminHomePage } from '@/domains/admin/api/server/homePage.server';
import {
  CharCount,
  FormActions,
  RequiredMark,
} from '@/domains/admin/components/features/AdminForm';
import { FileListField } from '@/domains/admin/components/features/FileListField';
import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { useSaveShortcut, useUnsavedGuard } from '@/domains/admin/hooks/useFormGuards';
import { MEDIA_BUCKET } from '@/domains/admin/lib/fileUpload';
import type { FileItem } from '@/domains/admin/lib/input/fileInput';
import { homePageSaveSchema } from '@/domains/admin/lib/input/homePageInput';
import { youtubeImages } from '@/domains/admin/lib/newsFeed';
import { notifyResult } from '@/domains/admin/lib/notify';
import { mottoLines } from '@/domains/home/api/homePage';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/shared/components/ui/field';
import { Input } from '@/shared/components/ui/input';
import { Switch } from '@/shared/components/ui/switch';
import { Textarea } from '@/shared/components/ui/textarea';
import { storagePublicUrl } from '@/shared/lib/storageUrl';
import { cn } from '@/shared/lib/utils';
import { parseYoutubeVideoId } from '@/shared/lib/youtube';
import { ArrowRightIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useRef, useState, useTransition } from 'react';

type Values = {
  mottoEyebrow: string;
  mottoText: string;
  mottoAccent: string;
  mottoVerse: string;
  strip: FileItem[];
  youthVideo: string;
  youthEyebrow: string;
  youthTitle: string;
  youthChannelOn: boolean;
  youthChannelLabel: string;
  youthChannelHref: string;
  youthWhen: string;
};

/** 첫 화면(홈 히어로)의 모습 한 줄 — 1번 구역에 늘어놓는다 */
export type HeroSummary = {
  id: string;
  name: string;
  meta: string;
  thumb: string | null;
  current: boolean;
};

type Source = 'here' | 'auto' | 'other';
type Section = { id: string; label: string; source: Source; from?: string };

const SOURCE_BADGE: Record<Source, { text: string; variant: 'accent' | 'neutral' | 'outline' }> = {
  here: { text: '여기서 고침', variant: 'accent' },
  auto: { text: '자동', variant: 'neutral' },
  other: { text: '다른 화면', variant: 'outline' },
};

// 홈의 구역 — 위에서부터(설계 2026-12-07 3.3). 자동 · 다른 화면은 어디서 오는지만 알리고 그 화면으로 보낸다.
const SECTIONS: Section[] = [
  // 첫 화면은 모습마다 «첫 화면» 화면에서 고친다(아래 [저장] 과 상관없다) — 여기서는 모습 목록만
  { id: 'hero', label: '첫 화면', source: 'other', from: '첫 화면 모습' },
  { id: 'strip', label: '사진 띠', source: 'here' },
  { id: 'motto', label: '표어', source: 'here' },
  { id: 'pastor', label: '담임목사 인사', source: 'other', from: '교회소개 › 담임목사' },
  { id: 'worship', label: '예배 시간', source: 'other', from: '예배 시간표' },
  { id: 'live', label: '라이브 · 최신 설교', source: 'auto', from: '성복교회 유튜브 채널' },
  { id: 'notice', label: '광고 영상', source: 'auto', from: '주일광고 최신 영상 10개' },
  { id: 'lp', label: '청년 예배 영상', source: 'here' },
  { id: 'nextgen', label: '다음세대', source: 'auto', from: '다음세대 부서 사진' },
  { id: 'news', label: '교회 소식', source: 'auto', from: '성복의 뜰 · 교회앨범 최신 글' },
  { id: 'firstvisit', label: '처음 오신 분께', source: 'other', from: '새가족 › 안내' },
];

/** 칸 → 구역(오류가 난 칸의 구역을 연다) */
const SECTION_OF: Record<string, string> = {
  mottoEyebrow: 'motto',
  mottoText: 'motto',
  mottoAccent: 'motto',
  mottoVerse: 'motto',
  strip: 'strip',
  youthVideo: 'lp',
  youthEyebrow: 'lp',
  youthTitle: 'lp',
  youthChannelLabel: 'lp',
  youthChannelHref: 'lp',
  youthWhen: 'lp',
};

const fromPage = (p: AdminHomePage): Values => ({
  mottoEyebrow: p.mottoEyebrow,
  mottoText: p.mottoText,
  mottoAccent: p.mottoAccent ?? '',
  mottoVerse: p.mottoVerse ?? '',
  strip: p.strip,
  youthVideo: `https://youtu.be/${p.youthVideoId}`,
  youthEyebrow: p.youthEyebrow,
  youthTitle: p.youthTitle,
  youthChannelOn: p.youthChannelLabel !== null,
  // 칩을 꺼 둔 채면 켤 때 채울 글자 · 주소는 처음 값(청년부 채널)
  youthChannelLabel: p.youthChannelLabel ?? '청년부 유튜브 채널',
  youthChannelHref: p.youthChannelHref ?? 'https://www.youtube.com/@allliveworship',
  youthWhen: p.youthWhen ?? '',
});

const same = (a: Values, b: Values) => JSON.stringify(a) === JSON.stringify(b);

/** 다른 화면으로 — 권한이 없으면 글자만 */
const GoLink = ({ href, label }: { href: string | null; label: string }) =>
  href ? (
    <Button variant="outline" nativeButton={false} render={<Link href={href} />}>
      {label}에서 고치기
      <ArrowRightIcon data-icon="inline-end" />
    </Button>
  ) : (
    <p className="text-muted-foreground m-0 text-sm">{label}에서 고칩니다.</p>
  );

/** 글자 칸 하나 — 오류는 칸 아래 */
const TextInput = ({
  id,
  label,
  value,
  onChange,
  error,
  rows,
  disabled,
  placeholder,
  required,
  max,
  inputMode,
  hint,
}: {
  /** 칸 아래 도움말 */
  hint?: string;
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  rows?: number;
  disabled: boolean;
  placeholder?: string;
  required?: boolean;
  /** 글자 수 한도(DB check 와 같다) — 한도 가까이 쓰면 «45 / 50» */
  max: number;
  /** 주소 칸 — 휴대폰 자판에 / · .com */
  inputMode?: 'url';
}) => (
  <Field data-invalid={error ? true : undefined}>
    <div className="flex items-center gap-2">
      <FieldLabel htmlFor={id}>
        {label}
        {required && <RequiredMark />}
      </FieldLabel>
      <CharCount value={value} max={max} />
    </div>
    {rows ? (
      <Textarea
        id={id}
        rows={rows}
        maxLength={max}
        value={value}
        onChange={e => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        disabled={disabled}
        placeholder={placeholder}
      />
    ) : (
      <Input
        id={id}
        maxLength={max}
        value={value}
        onChange={e => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        disabled={disabled}
        placeholder={placeholder}
        inputMode={inputMode}
      />
    )}
    {hint && <FieldDescription>{hint}</FieldDescription>}
    {error && <FieldError>{error}</FieldError>}
  </Field>
);

/**
 * 홈 화면(2026-12-07 — 관리자 «홈», ADR 0035 · 설계 2026-12-07 3.3). 왼쪽은 홈의 구역을 위에서부터 번호로(구역마다 «여기서 고침 /
 * 자동 / 다른 화면»), 오른쪽은 고른 구역의 칸. 여기서 고치는 것(사진 띠 · 표어 · 청년 예배 LP)은 아래 [저장] 한 번으로, 첫 화면은
 * 모습마다 따로(홈 히어로), 나머지는 그 화면으로 보낸다. 설정이라 저장하면 바로 공개된다.
 */
export const HomePageForm = ({
  page,
  canUpdate,
  heroes,
  links,
}: {
  page: AdminHomePage;
  /** «홈» 수정 권한 — 없으면 칸을 잠그고 [저장] 을 숨긴다 */
  canUpdate: boolean;
  /** 첫 화면의 모습들 — 홈 히어로 조회 권한이 없으면 null */
  heroes: HeroSummary[] | null;
  /** 다른 화면 주소(권한이 있을 때만) */
  links: Partial<
    Record<
      | 'hero'
      | 'worship'
      | 'announcements'
      | 'departments'
      | 'garden'
      | 'album'
      | 'newcomerGuide'
      | 'pastor',
      string
    >
  >;
}) => {
  // 고친 값의 기준 판 — 저장은 이 판(updatedAt)으로 보내 그사이 다른 사람이 저장했으면 서버가 충돌로 막는다.
  // 새 판이 오면 고치던 것이 없거나(값이 기준과 같다) 내가 저장한 판이면 새 값으로 올린다. 고치던 것이 있으면 기준을 그대로 둔다
  // (옛 값에 새 수정 시각을 붙여 남의 저장을 말없이 덮지 않게). 폼을 key 로 새로 만들지 않는다 — 내가 저장해도 새 판이 와서
  // 열어 둔 구역 · 포커스가 첫 구역으로 돌아간다
  const [base, setBase] = useState(() => ({ at: page.updatedAt, values: fromPage(page) }));
  const [values, setValues] = useState(base.values);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sel, setSel] = useState('strip');
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const router = useRouter();
  const adopt = () => {
    const next = fromPage(page);
    setBase({ at: page.updatedAt, values: next });
    setValues(next);
    setErrors({});
  };
  if (
    page.updatedAt !== base.at &&
    (same(values, base.values) ||
      (savedAt !== null && Date.parse(page.updatedAt) === Date.parse(savedAt)))
  )
    adopt();
  const initial = base.values;
  const [uploading, setUploading] = useState(false);
  const [pending, startTransition] = useTransition();
  const panelTitle = useRef<HTMLDivElement>(null);
  const dirty = !same(values, initial);
  useUnsavedGuard(dirty || uploading);
  const set = (patch: Partial<Values>) => {
    setValues(v => ({ ...v, ...patch }));
    // 고친 칸의 오류는 지운다
    setErrors(e => {
      const next = { ...e };
      Object.keys(patch).forEach(k => delete next[k]);
      return next;
    });
  };
  const locked = !canUpdate || pending;
  const baseUrl = readSupabaseEnv()?.url ?? '';
  const youthId = parseYoutubeVideoId(values.youthVideo) ?? null;

  const save = () => {
    if (!canUpdate || !dirty || pending || uploading) return;
    const input = { ...values, updatedAt: base.at };
    const parsed = homePageSaveSchema.safeParse(input);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      parsed.error.issues.forEach(i => {
        const k = String(i.path[0]);
        next[k] ??= i.message;
      });
      setErrors(next);
      // 첫 오류가 있는 구역을 연다(보이지 않는 칸의 오류로 저장이 막힌 채 남지 않게)
      const first = SECTION_OF[String(parsed.error.issues[0]?.path[0])];
      if (first) setSel(first);
      return;
    }
    startTransition(async () => {
      const result = await saveHomePage(input);
      // 새 판이 오면(먼저든 나중이든) 서버가 다듬은 값으로 맞춘다 — 붙여 넣은 주소 등이 «저장 전» 으로 남지 않게
      if (result.ok) setSavedAt(result.data?.updatedAt ?? null);
      // 서버가 돌려준 칸 오류도 칸 아래에 · 그 구역을 연다
      if (!result.ok && result.error.fields) {
        const fields = Object.fromEntries(
          Object.entries(result.error.fields).map(([k, m]) => [k.split('.')[0], m[0] ?? ''])
        );
        setErrors(fields);
        const first = SECTION_OF[Object.keys(fields)[0] ?? ''];
        if (first) setSel(first);
      }
      // 그사이 다른 사람이 저장했으면 지금 판을 다시 읽는다 — 고친 값은 그대로(기준은 옛 판이라 덮어쓰지 않는다), [되돌리기] 로 새 값을 받는다
      if (!result.ok && result.error.code === 'CONFLICT') router.refresh();
      notifyResult(result);
    });
  };
  useSaveShortcut(save);

  const panel = (id: string): ReactNode => {
    switch (id) {
      case 'hero':
        return (
          <div className="flex flex-col gap-4">
            {heroes === null ? (
              <p className="text-muted-foreground m-0 text-sm">첫 화면을 볼 권한이 없습니다.</p>
            ) : heroes.length === 0 ? (
              <p className="text-muted-foreground m-0 text-sm">모습이 없습니다.</p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {heroes.map(h => (
                  <li key={h.id}>
                    <Link
                      href={`/admin/home-hero/${h.id}`}
                      className="hover:bg-muted flex items-center gap-3 rounded-md p-1.5 text-sm no-underline"
                    >
                      <span className="bg-muted block h-10 w-16 shrink-0 overflow-hidden rounded">
                        {h.thumb && (
                          // eslint-disable-next-line @next/next/no-img-element -- 올린 그림 그대로(작은 칸)
                          <img src={h.thumb} alt="" className="h-full w-full object-cover" />
                        )}
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-medium">{h.name}</span>
                        <span className="text-muted-foreground truncate text-xs">{h.meta}</span>
                      </span>
                      {h.current && (
                        <Badge variant="success" className="ml-auto">
                          지금 홈에 보임
                        </Badge>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {links.hero && (
              <Button variant="outline" nativeButton={false} render={<Link href={links.hero} />}>
                첫 화면 모습 관리
                <ArrowRightIcon data-icon="inline-end" />
              </Button>
            )}
          </div>
        );
      case 'strip':
        return (
          <Field data-invalid={errors.strip ? true : undefined}>
            <FieldLabel id="home-strip-label" htmlFor="home-strip">
              사진
            </FieldLabel>
            <FileListField
              id="home-strip"
              labelId="home-strip-label"
              menuKey="home"
              kinds={['IMAGE']}
              itemLabel="번째 사진"
              pickLabel="사진 올리기"
              variants
              value={values.strip}
              onChange={strip => set({ strip })}
              onBusyChange={setUploading}
              disabled={locked}
              invalid={Boolean(errors.strip)}
            />
            <FieldDescription>비우면 기본 사진이 보입니다.</FieldDescription>
            {errors.strip && <FieldError>{errors.strip}</FieldError>}
          </Field>
        );
      case 'motto':
        return (
          <FieldGroup>
            <TextInput
              id="home-motto-eyebrow"
              required
              max={30}
              label="윗줄"
              value={values.mottoEyebrow}
              onChange={mottoEyebrow => set({ mottoEyebrow })}
              error={errors.mottoEyebrow}
              disabled={locked}
            />
            <TextInput
              id="home-motto-text"
              required
              max={80}
              label="표어"
              rows={2}
              hint="줄을 바꾸면 홈에서도 줄이 바뀝니다(세 줄까지)."
              value={values.mottoText}
              onChange={mottoText => set({ mottoText })}
              error={errors.mottoText}
              disabled={locked}
            />
            <TextInput
              id="home-motto-accent"
              max={20}
              label="색을 넣을 낱말"
              value={values.mottoAccent}
              onChange={mottoAccent => set({ mottoAccent })}
              error={errors.mottoAccent}
              disabled={locked}
            />
            <TextInput
              id="home-motto-verse"
              max={80}
              label="성경 구절"
              value={values.mottoVerse}
              onChange={mottoVerse => set({ mottoVerse })}
              error={errors.mottoVerse}
              disabled={locked}
            />
          </FieldGroup>
        );
      case 'lp':
        return (
          <FieldGroup>
            <TextInput
              id="home-lp-video"
              inputMode="url"
              required
              max={200}
              label="유튜브 주소"
              value={values.youthVideo}
              onChange={youthVideo => set({ youthVideo })}
              error={errors.youthVideo}
              disabled={locked}
            />
            {youthId && (
              // eslint-disable-next-line @next/next/no-img-element -- 유튜브가 주는 썸네일 그대로(ADR 0013)
              <img
                src={youtubeImages(youthId, false).thumbnail}
                alt="고른 영상 썸네일"
                width={480}
                height={360}
                className="bg-muted aspect-video w-full rounded-md border object-cover"
              />
            )}
            <TextInput
              id="home-lp-eyebrow"
              max={60}
              label="윗줄"
              value={values.youthEyebrow}
              onChange={youthEyebrow => set({ youthEyebrow })}
              error={errors.youthEyebrow}
              disabled={locked}
            />
            <TextInput
              id="home-lp-title"
              required
              max={40}
              label="제목"
              value={values.youthTitle}
              onChange={youthTitle => set({ youthTitle })}
              error={errors.youthTitle}
              disabled={locked}
            />
            <TextInput
              id="home-lp-when"
              max={60}
              label="모이는 때 · 곳"
              value={values.youthWhen}
              onChange={youthWhen => set({ youthWhen })}
              error={errors.youthWhen}
              disabled={locked}
            />
            <Field orientation="horizontal">
              <Switch
                id="home-lp-channel"
                checked={values.youthChannelOn}
                onCheckedChange={youthChannelOn => set({ youthChannelOn })}
                disabled={locked}
              />
              <FieldLabel htmlFor="home-lp-channel">채널 링크 보이기</FieldLabel>
            </Field>
            {values.youthChannelOn && (
              <>
                <TextInput
                  id="home-lp-channel-label"
                  required
                  max={40}
                  label="채널 이름"
                  value={values.youthChannelLabel}
                  onChange={youthChannelLabel => set({ youthChannelLabel })}
                  error={errors.youthChannelLabel}
                  disabled={locked}
                />
                <TextInput
                  id="home-lp-channel-href"
                  inputMode="url"
                  required
                  max={300}
                  label="채널 주소"
                  value={values.youthChannelHref}
                  onChange={youthChannelHref => set({ youthChannelHref })}
                  error={errors.youthChannelHref}
                  disabled={locked}
                  placeholder="https://www.youtube.com/@…"
                />
              </>
            )}
          </FieldGroup>
        );
      case 'worship':
        return <GoLink href={links.worship ?? null} label="예배 시간표" />;
      case 'notice':
        return <GoLink href={links.announcements ?? null} label="주일광고" />;
      case 'nextgen':
        return <GoLink href={links.departments ?? null} label="다음세대 부서" />;
      case 'news':
        return (
          <div className="flex flex-wrap gap-2">
            <GoLink href={links.garden ?? null} label="성복의 뜰" />
            <GoLink href={links.album ?? null} label="교회앨범" />
          </div>
        );
      case 'firstvisit':
        return <GoLink href={links.newcomerGuide ?? null} label="새가족 안내" />;
      case 'pastor':
        return <GoLink href={links.pastor ?? null} label="담임목사" />;
      default:
        return null;
    }
  };
  /** 여기서 고치는 구역 — 칸을 늘 그려 둔다(고르지 않으면 숨김). 올리던 사진 · 고치던 칸이 구역을 옮겨도 사라지지 않게 */
  const EDITABLE = ['strip', 'motto', 'lp'];
  /** 자동 구역 중 그 화면으로 가는 단추가 있는 것 */
  const AUTO_LINK = new Set(['notice', 'nextgen', 'news']);

  /** 왼쪽 축소 도식 — 구역마다 지금 값의 대강 */
  const sketch = (id: string): ReactNode => {
    // 작은 칸 — 폭별 파일 중 가장 작은 것(없으면 원본)
    const thumbs = (items: FileItem[]) =>
      items
        .slice(0, 6)
        .map(f =>
          storagePublicUrl(
            baseUrl,
            MEDIA_BUCKET,
            [...(f.variants ?? [])].sort((a, b) => a[0] - b[0])[0]?.[1] ?? f.path
          )
        );
    switch (id) {
      case 'hero': {
        const now = heroes?.find(h => h.current);
        return now?.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element -- 올린 그림 그대로(작은 칸)
          <img src={now.thumb} alt="" className="h-16 w-full rounded object-cover" />
        ) : null;
      }
      case 'strip':
        return values.strip.length > 0 ? (
          <span className="flex gap-1">
            {thumbs(values.strip).map(src => (
              // eslint-disable-next-line @next/next/no-img-element -- 올린 그림 그대로(작은 칸)
              <img
                key={src}
                src={src}
                alt=""
                className="h-10 min-w-0 flex-1 rounded object-cover"
              />
            ))}
          </span>
        ) : (
          <span className="text-muted-foreground text-xs">기본 사진</span>
        );
      case 'motto':
        return (
          <span className="block text-sm leading-tight font-bold">
            {mottoLines(values.mottoText, values.mottoAccent || null).map((line, i) => (
              <span key={i} className="block">
                {line.map((p, j) => (
                  <span key={j} className={p.accent ? 'text-primary' : undefined}>
                    {p.text}
                  </span>
                ))}
              </span>
            ))}
          </span>
        );
      case 'lp':
        return youthId ? (
          // eslint-disable-next-line @next/next/no-img-element -- 유튜브가 주는 썸네일 그대로(ADR 0013)
          <img
            src={youtubeImages(youthId, false).thumbnail}
            alt=""
            className="h-14 w-24 rounded object-cover"
          />
        ) : null;
      default:
        return null;
    }
  };

  const current = SECTIONS.find(s => s.id === sel) ?? SECTIONS[0];
  const dirtyIn = (id: string) =>
    Object.entries(SECTION_OF).some(
      ([k, s]) =>
        s === id &&
        JSON.stringify(values[k as keyof Values]) !== JSON.stringify(initial[k as keyof Values])
    );

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={e => {
        e.preventDefault();
        save();
      }}
    >
      {/* 목록과 칸을 한 그리드에 — 넓은 화면은 칸이 오른쪽(붙어 따라온다), 좁은 화면은 고른 구역 바로 아래(order). 칸은 한 곳에만 */}
      <div className="grid items-start gap-2 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-x-6">
        {SECTIONS.map((s, i) => {
          const b = SOURCE_BADGE[s.source];
          const on = s.id === sel;
          const hasError = Object.keys(errors).some(k => SECTION_OF[k] === s.id);
          return (
            <div key={s.id} className="lg:col-start-1" style={{ order: i * 2 }}>
              <button
                type="button"
                onClick={() => {
                  setSel(s.id);
                  // 좁은 화면 — 칸이 이 구역 바로 아래에 열리므로 키보드 · 낭독기도 그 칸으로(넓은 화면은 오른쪽에 늘 있다)
                  if (!window.matchMedia('(min-width: 1024px)').matches)
                    requestAnimationFrame(() => panelTitle.current?.focus());
                }}
                aria-expanded={on}
                aria-controls="home-panel"
                className={cn(
                  'bg-card hover:bg-muted/50 focus-visible:ring-ring/50 grid w-full grid-cols-[28px_minmax(0,1fr)] gap-3 rounded-lg border p-3 text-left transition-colors outline-none focus-visible:ring-[3px]',
                  on && 'border-primary bg-primary/5',
                  hasError && 'border-destructive'
                )}
              >
                <span
                  className={cn(
                    'flex size-7 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
                    on ? 'bg-primary text-primary-foreground' : 'bg-muted'
                  )}
                >
                  {i + 1}
                </span>
                <span className="flex min-w-0 flex-col gap-2">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    {s.label}
                    {hasError && <Badge variant="destructive">오류</Badge>}
                    {dirtyIn(s.id) && <Badge variant="warning">저장 전</Badge>}
                    <Badge variant={b.variant} className="ml-auto">
                      {b.text}
                    </Badge>
                  </span>
                  {sketch(s.id)}
                  {s.from && <span className="text-muted-foreground text-xs">{s.from}</span>}
                </span>
              </button>
            </div>
          );
        })}

        <Card
          id="home-panel"
          style={{ order: SECTIONS.findIndex(s => s.id === sel) * 2 + 1 }}
          className="lg:sticky lg:top-20 lg:col-start-2 lg:row-span-11 lg:row-start-1"
        >
          <CardHeader>
            <CardTitle ref={panelTitle} tabIndex={-1} className="outline-none">
              {SECTIONS.indexOf(current) + 1}. {current.label}
            </CardTitle>
            {/* 고칠 것이 없는 구역(라이브 · 최신 설교)만 어디서 오는지 — 다른 구역은 줄 · 단추가 이미 알린다 */}
            {current.source === 'auto' && !AUTO_LINK.has(current.id) && current.from && (
              <CardDescription>{current.from}에서 옵니다.</CardDescription>
            )}
          </CardHeader>
          <CardContent>
            {EDITABLE.map(id => (
              <div key={id} hidden={sel !== id}>
                {panel(id)}
              </div>
            ))}
            {!EDITABLE.includes(sel) && panel(sel)}
          </CardContent>
        </Card>
      </div>

      {/* 보기와 고치기가 한 화면이라 [취소] 대신 [되돌리기] — 대시보드로 나가지 않고 값만 처음으로 */}
      {canUpdate && (
        <FormActions
          submitting={pending}
          canSubmit={dirty && !uploading}
          onReset={{ run: adopt, enabled: dirty && !uploading }}
        />
      )}
    </form>
  );
};
