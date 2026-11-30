'use client';

// 시안 — 콘텐츠 목록 4종(주보 · 설교 시트지 · 교회앨범 · 성복의 뜰). 상세 · 수정의 C안과 같은 원칙: 줄 모양을 공개 목록처럼
// (썸네일 · 시트지는 공개 줄 그대로), 상태는 예외(임시저장 · 휴지통)만, «수정» 칸은 빼고(상세의 «기록»).
// 분류는 필터 막대 옆 [분류 편집]. 저장하지 않는다(시안).
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { YoutubeThumb } from '@/shared/components/features/YoutubeThumb';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/components/ui/alert-dialog';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import { Field, FieldLabel } from '@/shared/components/ui/field';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/shared/components/ui/input-group';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { Switch } from '@/shared/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';
import { cn } from '@/shared/lib/utils';
import { addDays, format, parseISO } from 'date-fns';
import { ko } from 'date-fns/locale';
import {
  FileTextIcon,
  EllipsisIcon,
  PencilIcon,
  TrashIcon,
  PlusIcon,
  SearchIcon,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { ALBUM, DEPT, HERO, SERIES_BY_SECTION } from './data';
import { type ListItem, ListEditDialog } from './ListEditDialog';

export type ListScreen = 'list-bulletin' | 'list-resources' | 'list-album' | 'list-garden';

const dot = (iso: string) => iso.replaceAll('-', '.');

type Status = 'PUBLISHED' | 'DRAFT';
/** 상태는 «공개» 가 아닐 때만 */
const StatusMark = ({ status, trashed }: { status: Status; trashed?: boolean }) =>
  trashed ? (
    <Badge variant="destructive">휴지통</Badge>
  ) : status === 'DRAFT' ? (
    <Badge variant="secondary">임시저장</Badge>
  ) : null;

const FilterSelect = ({ label, options }: { label: string; options: string[] }) => {
  const items = ['전체', ...options].map(v => ({ value: v, label: v }));
  const [value, setValue] = useState('전체');
  return (
    <Select items={items} value={value} onValueChange={v => v && setValue(String(v))}>
      <SelectTrigger aria-label={label}>
        <span className="text-muted-foreground">{label}</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        <SelectGroup>
          {items.map(o => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
};

const FilterBar = ({
  search,
  onSearch,
  children,
}: {
  search?: string;
  /** [검색] 또는 Enter — 칸의 글자로 목록을 거른다 */
  onSearch?: (q: string) => void;
  children?: ReactNode;
}) => {
  const [text, setText] = useState('');
  return (
    <div className="flex flex-wrap items-center gap-2">
      {search && (
        <form
          role="search"
          className="flex w-full gap-2 sm:w-96"
          onSubmit={e => {
            e.preventDefault();
            onSearch?.(text.trim());
          }}
        >
          <InputGroup>
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              placeholder={search}
              aria-label={search}
              value={text}
              onChange={e => setText(e.target.value)}
            />
          </InputGroup>
          <Button type="submit" variant="neutral">
            <SearchIcon data-icon="inline-start" />
            검색
          </Button>
        </form>
      )}
      {children}
      <Field orientation="horizontal" className="ml-1 w-auto">
        <Switch id="trash" />
        <FieldLabel htmlFor="trash">삭제된 항목</FieldLabel>
      </Field>
    </div>
  );
};

const NewButton = ({ label, href }: { label: string; href: string }) => (
  <Button nativeButton={false} render={<a href={href} />}>
    <PlusIcon data-icon="inline-start" />
    {label}
  </Button>
);

const matches = (q: string, ...texts: (string | undefined)[]) =>
  !q || texts.some(t => t?.includes(q));

/**
 * 줄 끝 «⋯» 메뉴(스타터의 cell-action 과 같은 짜임) — 제목 «작업», 수정 · 휴지통으로. 휴지통으로는 확인 창을 거친다.
 * 줄 전체 링크(상세) 위에 올라 따로 눌린다.
 */
const RowMenu = ({ name, editHref }: { name: string; editHref: string }) => {
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              className="relative z-10 shrink-0"
              aria-label={`${name} 작업`}
            />
          }
        >
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <DropdownMenuLabel>작업</DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => window.location.assign(editHref)}>
              <PencilIcon />
              수정
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onClick={() => setConfirm(true)}>
              <TrashIcon />
              휴지통으로
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>휴지통으로 보낼까요?</AlertDialogTitle>
            <AlertDialogDescription>
              «{name}» 이 홈페이지에서 내려갑니다. 30일 안에는 휴지통에서 되살릴 수 있습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => setConfirm(false)}>
              휴지통으로
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

/** 표 한 줄 전체를 누르는 자리(상세로) — 제목 링크가 줄을 덮는다 */
const RowLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} className="after:absolute after:inset-0 hover:underline">
    {children}
  </a>
);

// ── 주보 ──
const BULLETINS: { date: string; pages: number; status: Status }[] = [
  { date: '2026-11-22', pages: 3, status: 'DRAFT' },
  ...Array.from({ length: 19 }, (_, i) => ({
    date: format(addDays(parseISO('2026-11-15'), -7 * i), 'yyyy-MM-dd'),
    pages: 4,
    status: 'PUBLISHED' as const,
  })),
];

const SpreadThumb = () => (
  <span className="bg-background grid aspect-[1.414/1] w-16 grid-cols-2 gap-1 rounded-sm border p-1">
    {[0, 1].map(s => (
      <span key={s} className="flex flex-col gap-0.5">
        {Array.from({ length: 4 }, (_, i) => (
          <span key={i} className="bg-muted h-1 rounded-full" />
        ))}
      </span>
    ))}
  </span>
);

const BulletinList = () => (
  <>
    <PageHeader title="주보" actions={<NewButton label="주보 올리기" href="?s=bulletin&v=c" />} />
    <FilterBar>
      <FilterSelect label="연도" options={['2026년', '2025년']} />
      <FilterSelect label="상태" options={['공개', '임시저장']} />
    </FilterBar>
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-24">첫 장</TableHead>
          <TableHead>주일</TableHead>
          <TableHead className="w-20 text-right">장수</TableHead>
          <TableHead className="w-12">
            <span className="sr-only">작업</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {BULLETINS.map(b => (
          <TableRow key={b.date} className="relative">
            <TableCell>
              <SpreadThumb />
            </TableCell>
            <TableCell>
              <span className="flex items-center gap-2">
                <RowLink href="#">
                  <span className="font-medium">
                    {format(parseISO(b.date), 'yyyy년 M월 d일', { locale: ko })} 주보
                  </span>
                </RowLink>
                <StatusMark status={b.status} />
              </span>
            </TableCell>
            <TableCell className="text-right tabular-nums">{b.pages}장</TableCell>
            <TableCell className="text-right">
              <RowMenu
                name={`${format(parseISO(b.date), 'M월 d일', { locale: ko })} 주보`}
                editHref="?s=bulletin&v=c"
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </>
);

// ── 설교 시트지 ──
const SHEETS: {
  date: string;
  section: string;
  series: string;
  episode?: number;
  title: string;
  passage?: string;
  status: Status;
}[] = [
  {
    date: '2026-11-15',
    section: '가정 · 명절 · 절기',
    series: '절기',
    title: '[추수감사절]추수! 성과가 아닌 은혜로 감사하리라!',
    status: 'PUBLISHED',
  },
  {
    date: '2026-11-08',
    section: '가정 · 명절 · 절기',
    series: '절기',
    title: '[성찬]성찬을 통해 은혜를 공급받고, 삶으로 응답하다.',
    status: 'PUBLISHED',
  },
  {
    date: '2026-11-01',
    section: '가정 · 명절 · 절기',
    series: '절기',
    title: '[세례]물세례의 의식을 넘어 성령 세례의 능력으로',
    status: 'PUBLISHED',
  },
  {
    date: '2026-10-25',
    section: '주일 강해',
    series: '사도행전 강해',
    episode: 66,
    title: '구원을 위한 영과 육의 도장 깨기',
    passage: '사도행전 13:4-7',
    status: 'PUBLISHED',
  },
  {
    date: '2026-10-18',
    section: '주일 강해',
    series: '사도행전 강해',
    episode: 65,
    title: '내려가는 용기와 떠나는 결단',
    passage: '사도행전 13:4-5',
    status: 'PUBLISHED',
  },
  {
    date: '2026-10-11',
    section: '주일 강해',
    series: '사도행전 강해',
    episode: 64,
    title: '예상을 깨는 성령님의 뜻 앞에 서게 될 때',
    passage: '사도행전 13:1-3',
    status: 'PUBLISHED',
  },
  {
    date: '2026-10-04',
    section: '주일 강해',
    series: '사도행전 강해',
    episode: 63,
    title: '상처 입은 치유자: 나의 약점을 강점으로 사용하시는 하나님!',
    passage: '사도행전 13:1',
    status: 'PUBLISHED',
  },
  {
    date: '2026-09-27',
    section: '주일 강해',
    series: '사도행전 강해',
    episode: 62,
    title: '흥왕(興旺)하는 말씀의 역사를 축복과 은혜로 누리려면',
    status: 'PUBLISHED',
  },
  {
    date: '2026-09-20',
    section: '가정 · 명절 · 절기',
    series: '명절',
    title: '20260920 추석 예배 순서지',
    status: 'PUBLISHED',
  },
  {
    date: '2026-09-20',
    section: '주일 강해',
    series: '사도행전 강해',
    episode: 61,
    title: '흥왕(興旺)하는 말씀에 죽고 사는 인생!',
    status: 'PUBLISHED',
  },
  {
    date: '2026-08-30',
    section: '가정 · 명절 · 절기',
    series: '가정예배',
    title: '20260830 가정예배 순서지',
    status: 'DRAFT',
  },
  {
    date: '2026-07-19',
    section: '시리즈',
    series: '죽음, 그리고 천국과 지옥',
    episode: 7,
    title: '내세에 관련된 남은 질문들!',
    status: 'PUBLISHED',
  },
];

const ResourceList = () => {
  const [q, setQ] = useState('');
  const [cats, setCats] = useState<ListItem[]>(SERIES_BY_SECTION['주일 강해']);
  return (
    <>
      <PageHeader
        title="설교 시트지"
        actions={<NewButton label="시트지 올리기" href="?s=resource&v=c" />}
      />
      <FilterBar search="제목 · 본문" onSearch={setQ}>
        <FilterSelect label="분류" options={['주일 강해', '시리즈', '가정 · 명절 · 절기']} />
        <FilterSelect label="상태" options={['공개', '임시저장']} />
        <ListEditDialog noun="묶음" usedUnit="개" items={cats} showSlug onSave={setCats} />
      </FilterBar>
      <ul className="m-0 flex list-none flex-col rounded-lg border p-0">
        {SHEETS.filter(r => matches(q, r.title, r.passage, r.series)).map((r, i) => (
          <li
            key={`${r.date}-${r.title}`}
            className={cn('relative flex items-center gap-4 px-4 py-3', i > 0 && 'border-t')}
          >
            <span className="bg-background text-primary grid h-12 w-10 shrink-0 place-items-center rounded-md border">
              <FileTextIcon />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                <span className="text-primary font-semibold">
                  {r.series}
                  {r.episode ? ` ${r.episode}회` : ''}
                </span>
                <span className="text-muted-foreground">{dot(r.date)}</span>
                <span className="text-muted-foreground">· {r.section}</span>
                <StatusMark status={r.status} />
              </span>
              <RowLink href="?s=detail&v=c">
                <span className="font-medium">{r.title}</span>
              </RowLink>
              {r.passage && <span className="text-muted-foreground text-xs">{r.passage}</span>}
            </span>
            <RowMenu name={r.title} editHref="?s=resource&v=c" />
          </li>
        ))}
      </ul>
    </>
  );
};

// ── 교회앨범 ──
const ALBUM_THUMBS = [HERO.photo, ...DEPT.photos];

const AlbumList = () => {
  const [q, setQ] = useState('');
  const [cats, setCats] = useState<ListItem[]>(ALBUM.categories);
  return (
    <>
      <PageHeader
        title="교회앨범"
        actions={<NewButton label="앨범 올리기" href="?s=album&v=c" />}
      />
      <FilterBar search="제목" onSearch={setQ}>
        <FilterSelect label="분류" options={cats.map(c => c.label)} />
        <FilterSelect label="상태" options={['공개', '임시저장']} />
        <ListEditDialog noun="분류" usedUnit="개" items={cats} showSlug onSave={setCats} />
      </FilterBar>
      <ul className="m-0 grid list-none grid-cols-2 gap-4 p-0 md:grid-cols-3 xl:grid-cols-4">
        {ALBUM.existing
          .filter(a => matches(q, a.title))
          .map((a, i) => (
            <li key={a.title} className="relative flex flex-col gap-2">
              <span className="bg-muted relative block aspect-[4/3] overflow-hidden rounded-lg border">
                {/* eslint-disable-next-line @next/next/no-img-element -- 시안(레포 사진) */}
                <img
                  src={ALBUM_THUMBS[i % ALBUM_THUMBS.length].src.src}
                  alt=""
                  className="size-full object-cover"
                />
                <Badge variant="secondary" className="absolute right-2 bottom-2 tabular-nums">
                  {a.photos}장
                </Badge>
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-muted-foreground text-xs">{a.category}</span>
                <RowLink href="#">
                  <span className="font-medium">{a.title}</span>
                </RowLink>
              </span>
              <span className="flex">
                <RowMenu name={a.title} editHref="?s=album&v=c" />
              </span>
            </li>
          ))}
      </ul>
    </>
  );
};

// ── 성복의 뜰 ──
const VIDEOS: { date: string; title: string; category: string; status: Status }[] = [
  {
    date: '2026-11-06',
    title: '2026 가을특별부흥집회 11.06 박길호 목사',
    category: '부흥집회',
    status: 'PUBLISHED',
  },
  {
    date: '2026-10-30',
    title: '2026 가을특별부흥집회 10.30 최기수 목사',
    category: '부흥집회',
    status: 'PUBLISHED',
  },
  {
    date: '2026-10-23',
    title: '2026 가을특별부흥집회 10.23 김희석 교수',
    category: '부흥집회',
    status: 'PUBLISHED',
  },
  {
    date: '2026-10-16',
    title: '2026 가을특별부흥집회 10.16 원로목사님',
    category: '부흥집회',
    status: 'PUBLISHED',
  },
  {
    date: '2026-09-30',
    title: '초등부, 4층복도, 1교구실 리모델링',
    category: '교회소식',
    status: 'DRAFT',
  },
  {
    date: '2026-01-23',
    title: '2026신년특별부흥집회(1월23일)',
    category: '부흥집회',
    status: 'PUBLISHED',
  },
  {
    date: '2025-09-26',
    title: '유치부, 유년부 리모델링 완공',
    category: '교회소식',
    status: 'PUBLISHED',
  },
  { date: '2025-07-19', title: '성복워터파크 홍보영상', category: '교회소식', status: 'PUBLISHED' },
];
const VIDEO_IDS = ['HYruCseVKZo', 'uNPR3QMtDVo'];

const GardenList = () => {
  const [q, setQ] = useState('');
  const [cats, setCats] = useState<ListItem[]>([
    { key: 'g-revival', label: '부흥집회', active: true, used: 14, slug: 'revival' },
    { key: 'g-news', label: '교회소식', active: true, used: 16, slug: 'church-news' },
  ]);
  return (
    <>
      <PageHeader title="성복의 뜰" actions={<NewButton label="영상 올리기" href="#" />} />
      <FilterBar search="제목" onSearch={setQ}>
        <FilterSelect label="분류" options={cats.map(c => c.label)} />
        <FilterSelect label="연도" options={['2026년', '2025년']} />
        <FilterSelect label="상태" options={['공개', '임시저장']} />
        <ListEditDialog noun="분류" usedUnit="개" items={cats} showSlug onSave={setCats} />
      </FilterBar>
      <ul className="m-0 flex list-none flex-col rounded-lg border p-0">
        {VIDEOS.filter(v => matches(q, v.title)).map((v, i) => (
          <li
            key={v.title}
            className={cn('relative flex items-center gap-4 px-4 py-3', i > 0 && 'border-t')}
          >
            <span className="bg-muted relative aspect-video w-28 shrink-0 overflow-hidden rounded-md border">
              <YoutubeThumb
                src={`https://i.ytimg.com/vi/${VIDEO_IDS[i % 2]}/hqdefault.jpg`}
                alt=""
                fill
                sizes="112px"
                className="object-cover"
              />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                <span className="text-primary font-semibold">{v.category}</span>
                <span className="text-muted-foreground">{dot(v.date)}</span>
                <StatusMark status={v.status} />
              </span>
              <RowLink href="#">
                <span className="font-medium">{v.title}</span>
              </RowLink>
            </span>
            <RowMenu name={v.title} editHref="#" />
          </li>
        ))}
      </ul>
    </>
  );
};

export const ListScreens = ({ screen }: { screen: ListScreen }) => (
  <>
    {screen === 'list-bulletin' && <BulletinList />}
    {screen === 'list-resources' && <ResourceList />}
    {screen === 'list-album' && <AlbumList />}
    {screen === 'list-garden' && <GardenList />}
  </>
);
