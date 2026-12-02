'use client';

import { Calendar } from '@/shared/components/ui/calendar';
import type { ComponentProps } from 'react';
import { ko } from 'react-day-picker/locale';

/**
 * 한글 달력 — DatePicker 가 팝오버를 열 때만 불러온다(next/dynamic). 달력 부품(react-day-picker + 한글)은
 * 90KB 넘게 커서, 날짜 칸이 있는 화면(목록 툴바 · 변경 이력 · 폼)을 열 때마다 받지 않게 따로 떼었다.
 */
export default function KoCalendar(props: ComponentProps<typeof Calendar>) {
  return <Calendar locale={ko} {...props} />;
}
