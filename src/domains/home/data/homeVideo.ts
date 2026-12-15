// 홈 영상 섹션(라이브 · 최신 설교 · 주일 광고) — 공유 상수·화면 어휘.
// 유튜브 연동 규칙 정본: .md/specs/2026-10-11-home-video-sections-analysis.md

export const CHANNEL_ID = process.env.NEXT_PUBLIC_YOUTUBE_CHANNEL_ID ?? 'UClz4pOT6Kmuy8MvR3cyHPjA';
/** 채널 업로드 재생목록 (UC… → UU…) */
export const UPLOADS_PLAYLIST_ID = 'UU' + CHANNEL_ID.slice(2);
/** 최신 설교 판별 기준 설교자(제목 마지막 분절 / 설명 `*설교:`) */
export const SERMON_PREACHER = '이요셉 목사';

/**
 * 화면 어휘 — 사실 진술 톤. «재생 중» · «다음» 같은 설명 라벨은 두지 않는다(사용자 결정).
 * 섹션 머리(«● SERMON 최신 설교» · «● NOTICE 주일 광고»)는 둔다 — 다른 홈 섹션과 같은 문법이라야 두 영상 구역이 이어 붙은 한 덩어리로
 * 보이지 않는다(2026-12-15 사용자, 시안 R2).
 */
export const LABELS = {
  liveSection: '라이브',
  onAir: 'LIVE', // 라이브 중 표시(알림 띠 · 헤더 단추 · 영상 위) — 한글 «라이브 중» 보다 낫다(2026-11-29 사용자)
  latestSermon: '최신 설교',
  preacher: '이요셉 담임목사',
  channel: '성복교회 유튜브',
  watchOnYoutube: '유튜브에서 보기',
  unmute: '소리 켜기',
  mute: '소리 끄기',
  pause: '일시정지',
  play: '재생',
  watchNow: '지금 보기',
  sermonEyebrow: '● SERMON',
  noticeEyebrow: '● NOTICE',
  noticeSection: '주일 광고',
  toSermon: '설교 페이지로',
  toNotice: '광고 페이지로',
  allNotices: '지난 광고 모두 보기',
} as const;
