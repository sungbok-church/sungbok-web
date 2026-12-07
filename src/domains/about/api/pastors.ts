// 원로 · 담임목사의 값(2026-12-07 — 관리자 «교회소개 › 원로 · 담임목사», DB pastors 두 줄): 사진 · 첫 줄(«할렐루야!») · 큰 글 ·
// 인사말 · 이름 · 서명. 담임목사 값은 홈 «담임목사 인사» · 섬기는 이들 · 꼬리말도 쓴다. 사진 · 서명을 올리지 않았으면 레포의
// 그림(처음 홈페이지에서 옮긴 것). 인사말은 빈 줄 = 문단, 줄바꿈 = 줄. 순수 함수 · 데이터.
import pastorEmeritusSign from '@/assets/images/pastor-emeritus-sign.png';
import pastorSign from '@/assets/images/pastor-sign.png';
import pastorEmeritusPhoto from '@/assets/images/main/pastor-emeritus.webp';
import pastorPhoto from '@/assets/images/main/pastor.webp';
import type { UploadedPhoto } from '@/shared/lib/photoVariant';
import { bySort, toUploadedPhoto } from '@/shared/lib/uploadedPhoto';
import type { StaticImageData } from 'next/image';

export type PastorRole = 'LEAD' | 'EMERITUS';
export const PASTOR_ROLE_LABEL: Record<PastorRole, string> = {
  LEAD: '담임목사',
  EMERITUS: '원로목사',
};

export type PastorData = {
  role: PastorRole;
  roleLabel: string;
  church: string;
  name: string;
  photo: StaticImageData | UploadedPhoto;
  sign: StaticImageData | UploadedPhoto;
  salutation: string;
  headline: string;
  /** 문단 › 줄 */
  paragraphs: string[][];
};

const CHURCH = '성복교회';
const REPO_IMAGES: Record<PastorRole, { photo: StaticImageData; sign: StaticImageData }> = {
  LEAD: { photo: pastorPhoto, sign: pastorSign },
  EMERITUS: { photo: pastorEmeritusPhoto, sign: pastorEmeritusSign },
};

/** 인사말 → 문단(빈 줄로 나눔) › 줄(줄바꿈). 앞뒤 빈칸 · 빈 줄 없이 */
export const greetingParagraphs = (text: string): string[][] =>
  text
    .split(/\n\s*\n/)
    .map(p =>
      p
        .split('\n')
        .map(l => l.trim())
        .filter(Boolean)
    )
    .filter(p => p.length > 0);

type FileRow = {
  path: string;
  kind: string;
  width: number | null;
  height: number | null;
  sort: number;
  variants: unknown;
};

export type PastorRow = {
  role: PastorRole;
  name: string;
  salutation: string;
  headline: string;
  greeting: string;
  photo: { files: FileRow[] } | null;
  sign: { files: FileRow[] } | null;
};

/** 묶음의 첫 그림 — 없으면 null */
const firstImage = (baseUrl: string, list: { files: FileRow[] } | null) => {
  const f = bySort(list?.files ?? []).find(x => x.kind === 'IMAGE');
  return f ? toUploadedPhoto(baseUrl, f) : null;
};

/** 글 · 올린 그림(없으면 null) → 화면 값 — 레포의 그림으로 채운다. 관리자 미리보기도 쓴다 */
export const toPastor = (v: {
  role: PastorRole;
  name: string;
  salutation: string;
  headline: string;
  greeting: string;
  photo: UploadedPhoto | null;
  sign: UploadedPhoto | null;
}): PastorData => ({
  role: v.role,
  roleLabel: PASTOR_ROLE_LABEL[v.role],
  church: CHURCH,
  name: v.name,
  photo: v.photo ?? REPO_IMAGES[v.role].photo,
  sign: v.sign ?? REPO_IMAGES[v.role].sign,
  salutation: v.salutation,
  headline: v.headline,
  paragraphs: greetingParagraphs(v.greeting),
});

/** DB 행 → 화면 값(올린 그림이 없으면 레포의 그림) */
export const rowToPastor = (baseUrl: string, row: PastorRow): PastorData =>
  toPastor({
    ...row,
    photo: firstImage(baseUrl, row.photo),
    sign: firstImage(baseUrl, row.sign),
  });

/** DB 의 처음 값(reference.sql)과 같다 — DB 를 한 번도 읽지 못했을 때(장애 대비 · 빌드) */
export const PASTOR_DEFAULTS: Record<PastorRole, PastorData> = {
  LEAD: rowToPastor('', {
    role: 'LEAD',
    name: '이요셉',
    salutation: '할렐루야!',
    headline: '예수님의 이름으로 환영합니다.',
    greeting: [
      '성복교회의 모든 가족들은\n예배를 통해 예수님의 은혜를 전 인격적으로 경험하고\n말씀 교제를 통해 성령 안에서 삶의 소망을 회복하여\n진정한 자유를 누립니다.',
      '전도와 선교를 통해 하늘의 기쁨과 행복을 세상에 나누고\n다음 세대를 거룩하게 세워 세상을 변화시켜 나갑니다.\n이러한 아름다운 공동체에 여러분들을 초대합니다.',
      '언제나 하나님의 축복과 예수님의 은혜와 성령님의 평강이\n여러분들의 인생 가운데 온전히 임하시길 진심으로 기원합니다.',
    ].join('\n\n'),
    photo: null,
    sign: null,
  }),
  EMERITUS: rowToPastor('', {
    role: 'EMERITUS',
    name: '이태희',
    salutation: '할렐루야!',
    headline: '성복교회 홈페이지에 방문하여 주신 여러분들을 주님의 이름으로 환영합니다.',
    greeting: [
      '지금까지 하나님의 인도하심으로 부흥 성장해 온 저희 성복교회는\n지친 인생 속에서 잠시 쉬어갈 수 있는 쉼터가 되어드릴 것이며\n예수 그리스도로 말미암아 천국에 이르는 구원의 방주가 될 것입니다.',
      '성복교회는 언제나 열려있습니다.\n성복교회는 여러분을 기다리고 있습니다.\n여러분을 환영합니다.\n여러분들의 심령과 가정과 일터 위에\n하나님의 크신 은혜와 축복이 충만하기를 축원합니다.',
    ].join('\n\n'),
    photo: null,
    sign: null,
  }),
};
