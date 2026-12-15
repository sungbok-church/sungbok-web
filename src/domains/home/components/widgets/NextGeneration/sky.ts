// 결정론적 별밭/성운 생성기 (Math.random 미사용 → SSR 하이드레이션 불일치 없음).

export interface Star {
  x: number; // %
  y: number; // %
  s: number; // px
  d: number; // twinkle delay (s)
  o: number; // base opacity
  dur: number; // twinkle duration (s) — 별마다 다른 반짝임 속도
}

/** sine 해시 기반 결정론적 의사난수 0~1 */
const rnd = (i: number, seed: number) => {
  const v = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * 인라인 style용 숫자 양자화(소수 4자리). 풀 더블 정밀도 값을 그대로 직렬화하면
 * 브라우저가 인라인 style을 파싱하며 ~6 유효숫자로 반올림 → SSR 하이드레이션 불일치가 난다.
 * 미리 짧게 끊어 서버 출력과 브라우저 파싱 결과를 일치시킨다(서브픽셀이라 시각 차이 없음).
 */
export const q = (n: number) => Math.round(n * 1e4) / 1e4;

/** 한 깊이 층의 별밭 */
export function starField(count: number, seed: number, sizeMin: number, sizeMax: number): Star[] {
  return Array.from({ length: count }, (_, i) => ({
    x: q(rnd(i, seed) * 100),
    y: q(rnd(i, seed + 1) * 100),
    s: q(sizeMin + rnd(i, seed + 2) * (sizeMax - sizeMin)),
    d: q(rnd(i, seed + 3) * 4),
    o: q(0.4 + rnd(i, seed + 4) * 0.6),
    dur: q(2.6 + rnd(i, seed + 5) * 4.2),
  }));
}

/** 은하수 띠 — 대각선(base + x*slope)을 따라 별이 밀집한 군집. "진짜 밤하늘" 시그니처. */
export function bandField(
  count: number,
  seed: number,
  slope = 0.42,
  base = 16,
  thickness = 22
): Star[] {
  return Array.from({ length: count }, (_, i) => {
    const x = rnd(i, seed) * 100;
    const y = base + x * slope + (rnd(i, seed + 1) - 0.5) * thickness;
    return {
      x: q(x),
      y: q(Math.max(0, Math.min(100, y))),
      s: q(0.4 + rnd(i, seed + 2) * 1.1),
      d: q(rnd(i, seed + 3) * 4),
      o: q(0.25 + rnd(i, seed + 4) * 0.5),
      dur: q(2.6 + rnd(i, seed + 5) * 4.2),
    };
  });
}

export interface Blob {
  x: number;
  y: number;
  size: number; // vw
  color: string;
}

/** 성운 구름 — 색 배열을 순환 배치 */
export function nebula(seed: number, colors: string[], count = colors.length): Blob[] {
  return Array.from({ length: count }, (_, i) => ({
    x: q(rnd(i, seed) * 100),
    y: q(14 + rnd(i, seed + 1) * 64),
    size: q(30 + rnd(i, seed + 2) * 26),
    color: colors[i % colors.length],
  }));
}

/** 반짝임을 묶는 위상 — 먼 별(티끌 · 은하수 · 먼 별 · 여명 잔별)은 별마다 따로 반짝이는 대신 층마다 이 6묶음으로 나눠 반짝인다.
 * 애니메이션이 별마다 합성 레이어를 만들어 수백 개가 되던 것을 줄인다(2026-11-29). 별은 공간에 고루 흩어져 있어 여전히 제각각처럼 보인다. */
export const TWINKLE_PHASES = [
  { dur: 3.2, delay: 0 },
  { dur: 3.9, delay: -1.3 },
  { dur: 4.6, delay: -2.6 },
  { dur: 5.3, delay: -0.8 },
  { dur: 3.6, delay: -2.0 },
  { dur: 4.3, delay: -3.4 },
] as const;

/** 별을 i % 묶음 수 로 나눈다(같은 시드면 늘 같은 묶음) */
export const phaseGroups = <T>(
  items: readonly T[],
  n: number = TWINKLE_PHASES.length
): [T, number][][] =>
  Array.from({ length: n }, (_, k) =>
    items.flatMap((it, i) => (i % n === k ? [[it, i] as [T, number]] : []))
  );

// 해 질 녘 — 위 광고 영상의 흰 바탕(#f6fafe = --color-b1-bg)에서 밤(#0b0b0d)으로 저문다. 아래 여명(SKY_BG)의 색을 거꾸로 밟아
// 들어올 때와 나갈 때가 한 하늘로 읽히게. 별 무대 위에 따로 놓는 띠라 무대는 처음부터 어둡다(2026-12-15 — 홈 LP 를 빼며).
const DUSK_BG =
  'linear-gradient(180deg,var(--color-b1-bg) 0%,#e7c2a6 14%,#b07e84 30%,#6b4763 46%,#33233f 64%,#171225 82%,#0b0b0d 100%)';
/** 해 질 녘 띠의 높이 — 섹션 맨 위에 이만큼 빈 자리를 두면 SKY_WITH_DUSK 가 그 자리를 칠한다 */
export const DUSK_H = 'max(50vh, 360px)';

// 단일 하늘 — 위 밤(해 질 녘 띠의 끝 #0b0b0d 연속) → 무대 아래에서 여명으로 풀려 흰(#f6fafe)까지 한 그라데이션으로 완결.
// E 오로라 시안의 검증된 여명 아크(보라→로즈→복숭아→흰, 청록 없음)를 채용해 이음새를 한 호흡으로.
// 끝색 #f6fafe = globals --color-b1-bg 와 동일 → 다음 교회소식(흰)과 경계 없이 이어진다.
const SKY_BG =
  'linear-gradient(180deg,#0b0b0d 0%,#0c0b11 26%,#171225 46%,#33233f 62%,#6b4763 74%,#b07e84 84%,#e7c2a6 92%,#f6fafe 100%)';

/** 섹션 배경 — 위 DUSK_H 는 해 질 녘, 그 아래 전부는 SKY_BG 한 장(무대 · 여명의 색 자리가 띠를 더하기 전과 같다).
 * 섹션과, 넓은 화면에서 섹션을 받기 전에 그리는 빈 자리(HomeDesktopStages)가 같이 쓴다. 바탕은 밤색 — 50vh 가 소수로 떨어져
 * 두 장 사이가 반 픽셀 벌어져도 뒤의 흰 바탕이 실선으로 비치지 않게. */
export const SKY_WITH_DUSK = `${DUSK_BG} top / 100% ${DUSK_H} no-repeat, ${SKY_BG} 0 ${DUSK_H} / 100% calc(100% - ${DUSK_H}) no-repeat #0b0b0d`;
