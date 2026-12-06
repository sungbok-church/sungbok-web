import { describe, expect, it } from 'vitest';

import {
  fitWidth,
  paperRatio,
  scrollToRatio,
  stepZoom,
  ZOOM_FIT,
  ZOOM_MAX,
  zoomLabel,
} from './zoomSteps';

describe('zoomSteps — 문서·그림 열람기의 확대 단계', () => {
  it('50% 단위로 100%~300%', () => {
    expect(stepZoom(ZOOM_FIT, 1)).toBe(1.5);
    expect(stepZoom(1.5, 1)).toBe(2);
    expect(stepZoom(ZOOM_MAX, 1)).toBe(ZOOM_MAX);
    expect(stepZoom(1.5, -1)).toBe(ZOOM_FIT);
    expect(stepZoom(ZOOM_FIT, -1)).toBe(ZOOM_FIT);
    expect(ZOOM_MAX).toBe(3);
  });

  it('배율 표시는 «150%»', () => {
    expect(zoomLabel(ZOOM_FIT)).toBe('100%');
    expect(zoomLabel(1.5)).toBe('150%');
  });

  it('«맞춤»(100%) 은 종이 전체가 칸에 들어가는 가장 큰 폭 — 가로가 긴 종이는 높이에, 세로가 긴 종이는 폭에 막힌다', () => {
    // 1440×900 노트북의 칸(1424×832)에 펼친 주보(1200×888)
    expect(fitWidth({ width: 1424, height: 832 }, 1200 / 888)).toBe(1124);
    // 같은 칸에 세로 화보(700×990) — 높이가 막는다
    expect(fitWidth({ width: 1424, height: 832 }, 700 / 990)).toBe(588);
    // 좁은 폰 칸에 펼친 주보 — 폭이 막는다
    expect(fitWidth({ width: 370, height: 600 }, 1200 / 888)).toBe(370);
    // 아직 재지 못한 칸(0) — 0 을 돌려 부르는 쪽이 폭 100% 로 둔다
    expect(fitWidth({ width: 0, height: 0 }, 1.35)).toBe(0);
  });

  it('배율을 바꿔도 보던 곳이 그대로 — 기준점(칸 가운데 · 두 번 누른 곳)이 종이의 어디인지(비율)를 재고, 바뀐 종이에서 그 자리를 기준점에 둔다', () => {
    // 칸 1440 의 가운데(720)가 가운데 놓인 종이(165~1275, 폭 1110)의 한가운데
    expect(paperRatio(720, 0, 165, 1110)).toBe(0.5);
    // 200%: 종이가 8~2228 에 놓이면 한가운데(1118)를 칸 가운데(720)로 — 스크롤 398
    expect(scrollToRatio(0.5, 8, 2220, 720)).toBe(398);
    // 종이 밖을 가리키면 끝으로 · 스크롤은 음수가 되지 않는다
    expect(paperRatio(10, 0, 165, 1110)).toBe(0);
    expect(scrollToRatio(0, 8, 2220, 720)).toBe(0);
  });
});
