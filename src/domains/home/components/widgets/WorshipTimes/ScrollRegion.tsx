'use client';

import { cn } from '@/shared/lib/utils';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

/**
 * 넘칠 때만 옆으로 넘기는 칸(주일 시간표 — 시각이 많아졌을 때). 넘칠 때만 키보드 초점을 받고(넘치지 않으면 Tab 이 멈추지
 * 않는다), 오른쪽에 더 있으면 끝을 흐리게 해 «옆으로 더 있다» 를 보인다(맥은 스크롤 막대가 숨는다).
 */
export const ScrollRegion = ({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) => {
  const box = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  const [atEnd, setAtEnd] = useState(true);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      setOverflow(el.scrollWidth > el.clientWidth + 1);
      setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 1);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.addEventListener('scroll', measure, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', measure);
    };
  }, []);

  return (
    <div className={cn('relative', className)}>
      <div
        ref={box}
        role="region"
        aria-label={label}
        tabIndex={overflow ? 0 : undefined}
        className="focus-visible:outline-b1-accent overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4"
      >
        {children}
      </div>
      {overflow && !atEnd && (
        <div
          aria-hidden
          className="from-b1-surface pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l to-transparent"
        />
      )}
    </div>
  );
};
