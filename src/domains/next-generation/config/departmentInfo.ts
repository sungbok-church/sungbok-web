// 다음세대 부서에서 코드에 남는 값(설계 6.13) — 이름은 홈페이지 메뉴를 따른다. 예배 요일 · 시간 · 장소는 예배 시간표
// (worship_services — 2026-11-30 DB 로 옮김), 소개 · 담당자 · 사진은 DB(관리자). 순수 데이터.
import type { DepartmentSlug } from './departmentSlug';

export type DepartmentInfo = {
  name: string;
};

export const DEPARTMENT_INFO: Record<DepartmentSlug, DepartmentInfo> = {
  infant: { name: '영아부' },
  kindergarten: { name: '유치부' },
  'lower-elementary': { name: '유년부' },
  elementary: { name: '초등부' },
  middle: { name: '중등부' },
  high: { name: '고등부' },
  'young-adult': { name: '청년부' },
  english: { name: '영어예배부' },
};
