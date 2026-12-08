import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { Button } from '@/shared/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/shared/components/ui/empty';

interface Props {
  /** missing: 데이터가 없다(지워졌거나 아직 등록 전) · trashed: 휴지통에 있어 고칠 수 없다 */
  reason?: 'missing' | 'trashed';
  /** 돌아갈 곳(목록 · 상세) */
  back: { href: string; label: string };
}

const TEXT = {
  missing: { title: '등록된 정보가 없습니다', description: null },
  trashed: {
    title: '휴지통에 있는 항목은 고칠 수 없습니다',
    description: '복구한 뒤에 고칠 수 있습니다.',
  },
} as const;

/**
 * 권한은 있는데 데이터가 없을 때(2026-12-07 사용자 — «페이지를 찾을 수 없습니다» 로 두지 않는다). 모든 관리자 상세 · 수정 화면이 쓴다.
 * 권한이 없거나 맡은 부서가 아닐 때 · 주소 형식이 틀렸을 때는 그대로 없는 페이지(404 — 있는지조차 드러내지 않는다, 설계 6.4).
 */
export const MissingItem = ({ reason = 'missing', back }: Props) => (
  <Empty className="border">
    <EmptyHeader>
      <EmptyTitle>{TEXT[reason].title}</EmptyTitle>
      {TEXT[reason].description && <EmptyDescription>{TEXT[reason].description}</EmptyDescription>}
    </EmptyHeader>
    <EmptyContent>
      <Button variant="outline" nativeButton={false} render={<Link href={back.href} />}>
        {back.label}
      </Button>
    </EmptyContent>
  </Empty>
);
