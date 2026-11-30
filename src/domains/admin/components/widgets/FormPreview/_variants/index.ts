// 관리자 상세 · 수정 화면 가독성 시안 레지스트리 — 0 = 지금 화면(비교 기준). 확정 뒤 폴더째 지운다.
import type { ComponentType } from 'react';

import { Current } from './Current';
import type { Screen } from './data';
import { VariantA } from './VariantA';
import { VariantB } from './VariantB';
import { VariantC } from './VariantC';

export type FormVariant = {
  id: string;
  label: string;
  title: string;
  C: ComponentType<{ screen: Screen }>;
};

export const FORM_VARIANTS: FormVariant[] = [
  { id: '0', label: '0', title: '지금', C: Current },
  { id: 'a', label: 'A', title: '공개 화면 순서 + 자리 지도', C: VariantA },
  { id: 'b', label: 'B', title: '촘촘한 그리드 설정판', C: VariantB },
  { id: 'c', label: 'C', title: '미리보기 중심', C: VariantC },
];

export { SCREENS, type Screen } from './data';
