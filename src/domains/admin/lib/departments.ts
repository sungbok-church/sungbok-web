// 관리자 화면의 담당 부서 이름(DB department_slug → 이름) — 상수만 둔다. 폼 검사(zod)가 든 input/userInput 과 나눈 까닭: 변경 이력의
// 값 이름(auditFormat)이 관리자 틀(HistorySheet)에서 이 상수를 쓰는데, input 파일을 가져오면 관리자 모든 화면에 zod 가 실렸다
// (gzip 30KB, 2026-12-08 점검). 순수 데이터 파일.
import type { Database } from '@/shared/api/supabase/database.types';

export type DepartmentSlug = Database['public']['Enums']['department_slug'];

export const DEPARTMENTS: readonly { value: DepartmentSlug; label: string }[] = [
  { value: 'INFANT', label: '영아부' },
  { value: 'KINDERGARTEN', label: '유치부' },
  { value: 'LOWER_ELEMENTARY', label: '유년부' },
  { value: 'ELEMENTARY', label: '초등부' },
  { value: 'MIDDLE', label: '중등부' },
  { value: 'HIGH', label: '고등부' },
  { value: 'YOUNG_ADULT', label: '청년부' },
  { value: 'ENGLISH', label: '영어예배부' },
];
