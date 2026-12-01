import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import type { ReactNode } from 'react';

/**
 * 콘텐츠 목록 줄의 글 덩어리(2026-11-30 C안 — 공개 목록처럼): 윗줄(묶음 · 날짜 · 상태) · 제목(상세로) · 아랫줄(본문 등).
 * 상태는 공개가 아닐 때만 온다(ContentStatusMark).
 */
export const ListTitle = ({
  href,
  title,
  eyebrow,
  meta = [],
  status,
  sub,
}: {
  /** 상세 주소 — 비우면 글자만(줄 전체가 이미 링크인 좁은 화면의 카드) */
  href?: string;
  title: ReactNode;
  /** 윗줄 맨 앞 — 묶음 · 분류(강조) */
  eyebrow?: string;
  /** 윗줄 나머지(날짜 등) — 빈 값은 뺀다 */
  meta?: (string | null | undefined)[];
  status?: ReactNode;
  sub?: string | null;
}) => {
  const rest = meta.filter(Boolean);
  // 윗줄이 상태뿐이면(주보) 그 한 줄만 높아지지 않게 제목 뒤에 붙인다
  const top = Boolean(eyebrow || rest.length > 0);
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      {top && (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums">
          {eyebrow && <span className="text-primary font-semibold">{eyebrow}</span>}
          {rest.map(m => (
            <span key={m} className="text-muted-foreground">
              {m}
            </span>
          ))}
          {status}
        </span>
      )}
      <span className="flex flex-wrap items-center gap-2">
        {href ? (
          <Link href={href} className="font-medium break-words underline-offset-4 hover:underline">
            {title}
          </Link>
        ) : (
          <span className="font-medium break-words">{title}</span>
        )}
        {!top && status}
      </span>
      {sub && <span className="text-muted-foreground text-xs">{sub}</span>}
    </span>
  );
};
