'use client';

// 시안 — 단추 색 규칙. 하는 일이 같으면 같은 색, 다르면 다른 색. 지우는 일은 빨강(완전히 지우기는 빨강 채움).
// 색은 배지의 상태 색과 같은 b1 토큰(button.tsx 에 더한 변형 accent · success · warning · danger · neutral).
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { Button } from '@/shared/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card';
import {
  CopyIcon,
  DownloadIcon,
  EyeIcon,
  ExternalLinkIcon,
  FileSpreadsheetIcon,
  HistoryIcon,
  ListIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SaveIcon,
  SearchIcon,
  Settings2Icon,
  Trash2Icon,
  TrashIcon,
  XIcon,
} from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

type Variant = ComponentProps<typeof Button>['variant'];

export const ACTION_GROUPS: {
  name: string;
  note: string;
  variant: Variant;
  buttons: { icon: ReactNode; label: string }[];
}[] = [
  {
    name: '만들기 · 확정',
    note: '새 글을 만들거나 저장 · 공개처럼 일을 끝내는 단추. 한 화면에 하나만 눈에 띄게.',
    variant: 'default',
    buttons: [
      { icon: <PlusIcon data-icon="inline-start" />, label: '주보 올리기' },
      { icon: <SaveIcon data-icon="inline-start" />, label: '저장' },
      { icon: null, label: '공개' },
    ],
  },
  {
    name: '고치기',
    note: '이미 있는 글을 고치러 가는 단추.',
    variant: 'accent',
    buttons: [{ icon: <PencilIcon data-icon="inline-start" />, label: '수정' }],
  },
  {
    name: '지우기',
    note: '휴지통으로 보내기 · 지우기. 되돌릴 수 있는 일은 연한 빨강.',
    variant: 'destructive',
    buttons: [
      { icon: <TrashIcon data-icon="inline-start" />, label: '휴지통으로' },
      { icon: <Trash2Icon data-icon="inline-start" />, label: '지우기' },
    ],
  },
  {
    name: '완전히 지우기',
    note: '되돌릴 수 없는 일. 진한 빨강 — 확인 창 안에서만 보인다.',
    variant: 'danger',
    buttons: [{ icon: <Trash2Icon data-icon="inline-start" />, label: '완전히 지우기' }],
  },
  {
    name: '되살리기',
    note: '휴지통에서 꺼내기.',
    variant: 'warning',
    buttons: [{ icon: <RotateCcwIcon data-icon="inline-start" />, label: '복구' }],
  },
  {
    name: '내보내기',
    note: '파일로 받기(엑셀 · 원본).',
    variant: 'success',
    buttons: [
      { icon: <FileSpreadsheetIcon data-icon="inline-start" />, label: '엑셀 받기' },
      { icon: <DownloadIcon data-icon="inline-start" />, label: '내려받기' },
    ],
  },
  {
    name: '찾기',
    note: '목록 거르기. 회색.',
    variant: 'neutral',
    buttons: [
      { icon: <SearchIcon data-icon="inline-start" />, label: '검색' },
      { icon: <RotateCcwIcon data-icon="inline-start" />, label: '초기화' },
    ],
  },
  {
    name: '보기 · 도구',
    note: '보기만 하거나 곁에서 돕는 단추. 흰 바탕 테두리.',
    variant: 'outline',
    buttons: [
      { icon: <HistoryIcon data-icon="inline-start" />, label: '변경 이력' },
      { icon: <EyeIcon data-icon="inline-start" />, label: '미리보기' },
      { icon: <ExternalLinkIcon data-icon="inline-start" />, label: '사이트에서 보기' },
      { icon: <ListIcon data-icon="inline-start" />, label: '목록' },
      { icon: <CopyIcon data-icon="inline-start" />, label: '복제해서 새로 쓰기' },
      { icon: <Settings2Icon data-icon="inline-start" />, label: '분류 편집' },
    ],
  },
  {
    name: '그만두기',
    note: '취소 · 닫기. 글자만.',
    variant: 'ghost',
    buttons: [
      { icon: null, label: '취소' },
      { icon: <XIcon data-icon="inline-start" />, label: '닫기' },
    ],
  },
];

export const ButtonGuide = () => (
  <>
    <PageHeader title="단추 색" />
    <Card>
      <CardHeader>
        <CardTitle>하는 일이 같으면 같은 색</CardTitle>
        <CardDescription>
          모든 관리자 화면의 단추가 이 표를 따릅니다. 지우는 일은 빨강입니다.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="m-0 flex list-none flex-col p-0">
          {ACTION_GROUPS.map((g, i) => (
            <li
              key={g.name}
              className={
                i > 0
                  ? 'grid gap-3 border-t py-4 md:grid-cols-[10rem_minmax(0,1fr)_minmax(0,18rem)] md:items-center'
                  : 'grid gap-3 pb-4 md:grid-cols-[10rem_minmax(0,1fr)_minmax(0,18rem)] md:items-center'
              }
            >
              <span className="font-semibold">{g.name}</span>
              <span className="flex flex-wrap gap-2">
                {g.buttons.map(b => (
                  <Button key={b.label} variant={g.variant}>
                    {b.icon}
                    {b.label}
                  </Button>
                ))}
              </span>
              <span className="text-muted-foreground text-sm">{g.note}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  </>
);
