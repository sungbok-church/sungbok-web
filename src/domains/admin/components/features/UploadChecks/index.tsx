import type { UploadCheck } from '@/domains/admin/lib/uploadChecks';
import { cn } from '@/shared/lib/utils';
import { Field, FieldTitle } from '@/shared/components/ui/field';
import { CircleCheckIcon, CircleIcon, CircleXIcon, TriangleAlertIcon } from 'lucide-react';

/**
 * «올리기 전 확인» 목록(2026-11-30 C안) — 맞음 · 확인 필요 · 저장할 수 없음. 저장을 눌러 보기 전에는 «저장할 수 없음» 도
 * 빈 원 · 흐린 글자(아직 안 한 일)로 — 빈 화면이 빨간 오류로 시작하지 않게. 낭독기는 아이콘 이름으로 상태를 읽는다.
 */
export const UploadChecks = ({
  checks,
  attempted,
}: {
  checks: readonly UploadCheck[];
  /** 저장을 눌러 본 뒤 — 막는 것을 오류로 보인다 */
  attempted: boolean;
}) => (
  <Field>
    <FieldTitle>올리기 전 확인</FieldTitle>
    <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">
      {checks.map(c => {
        const blocking = c.level === 'error';
        return (
          <li
            key={c.text}
            className={cn(
              'flex items-start gap-2',
              blocking && (attempted ? 'text-destructive' : 'text-muted-foreground')
            )}
          >
            {c.level === 'ok' ? (
              <CircleCheckIcon
                role="img"
                aria-label="확인됨"
                className="text-primary mt-0.5 size-4 shrink-0"
              />
            ) : c.level === 'warn' ? (
              <TriangleAlertIcon
                role="img"
                aria-label="확인 필요"
                className="mt-0.5 size-4 shrink-0"
              />
            ) : attempted ? (
              <CircleXIcon
                role="img"
                aria-label="저장할 수 없음"
                className="mt-0.5 size-4 shrink-0"
              />
            ) : (
              <CircleIcon role="img" aria-label="아직 안 함" className="mt-0.5 size-4 shrink-0" />
            )}
            {/* 띄어쓰기 없는 긴 파일 이름도 칸 안에서 줄을 바꾼다 */}
            <span className="min-w-0 wrap-anywhere">{c.text}</span>
          </li>
        );
      })}
    </ul>
  </Field>
);
