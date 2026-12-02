// 홈 LP 턴테이블(TurntableStage)의 청년 예배 기본 문구.
// 청년 예배 영상은 관리자 «홈 히어로» 화면에서 고른다(home_hero.youth_video_id → TurntableStage videoId). 주소는 youthEmbed.ts.

/** 청년부 유튜브 채널 (외부 링크) — AllLive 올리브워십 */
export const YOUTH_CHANNEL_HREF = 'https://www.youtube.com/@allliveworship';

export const YOUTH = {
  team: '청년부 예배팀',
  date: '2026.05.03',
  schedule: '매주 토요일 오후 7시',
  place: '비전홀',
};

/**
 * 홈 LP 무대(TurntableStage)의 끝 모양 · 어둠 — 홈과 관리자 미리보기(PreviewFrame)가 같은 값을 쓴다.
 * 어둠은 다음 섹션(다음세대 밤하늘)으로 이어지는 색이라 토큰이 아닌 고유값이다.
 */
export const HOME_LP_STAGE = {
  endW: 80,
  endH: 45,
  endRadiusPx: 16,
  darkHex:
    '#0b0b0d' /* design-lint-ignore: 홈 LP 무대의 어둠 — 다음세대 밤하늘로 이어지는 고유값 */,
} as const;
