// '처음 오신 분께'(새신자) 섹션 · 등록·문의 창의 코드에 남는 글(설계 2026-12-07 3.6 — 단추 이름 · 등록 칸 · 개인정보 동의).
// 윗줄 · 제목 · 소개 글 · 배경 사진 · 등록 절차 · 새가족 과정은 관리자 «새가족 › 안내»(DB newcomer_guide — api/newcomerGuide).

import { CHURCH_LOCATION } from '@/shared/config/church';

export const SECTION = {
  ctaLabel: '새가족 등록·문의',
  directionsLabel: '오시는 길',
};

export type IntentKey = 'guide' | 'register' | 'inquiry';
export type Intent = { key: IntentKey; label: string; desc: string; kind: 'info' | 'form' };
export const INTENTS: Intent[] = [
  {
    key: 'guide',
    label: '새가족 과정 안내',
    desc: '등록 절차와 새가족 과정을 안내합니다',
    kind: 'info',
  },
  { key: 'register', label: '새가족 등록', desc: '새가족 등록을 신청합니다', kind: 'form' },
  { key: 'inquiry', label: '문의하기', desc: '궁금한 점을 남겨 주세요', kind: 'form' },
];

export type Field = {
  name: string;
  label: string;
  type: 'text' | 'tel' | 'date' | 'textarea';
  required?: boolean;
};
// 수집 항목(설계 6.11) — 서버가 같은 이름으로 받는다(api/newcomerInput). 문의는 방문 예정일을 받지 않는다.
export const FORM_FIELDS: Field[] = [
  { name: 'name', label: '이름', type: 'text', required: true },
  { name: 'phone', label: '연락처', type: 'tel', required: true },
  { name: 'visit', label: '방문 예정일', type: 'date' },
  { name: 'message', label: '남기실 말', type: 'textarea' },
];

/** 개인정보 수집 · 이용 동의 — 문구를 바꾸면 api/newcomerInput 의 CONSENT_VERSION 도 바꾼다 */
export const CONSENT = {
  label: '개인정보 수집·이용에 동의합니다',
  detail:
    '이름 · 연락처 · 방문 예정일 · 남기실 말은 새가족 안내 연락에만 쓰고, 접수한 날부터 1년이 지나면 지웁니다. 동의하지 않으실 수 있으며, 그 경우 이 폼으로는 접수되지 않습니다(전화로 문의하실 수 있습니다).',
};

export const DONE = {
  heading: '접수되었습니다',
  text: '남겨주신 내용을 담당자가 확인한 뒤 연락드립니다.',
};

export const CONTACT = {
  phone: CHURCH_LOCATION.phone,
  email: 'sungbok1979@naver.com',
};
