import { describe, expect, it } from 'vitest';

import { youthEmbed, youthPoster } from './youthEmbed';

const params = (u: string) => Object.fromEntries(new URL(u).searchParams);

describe('youthEmbed — 청년 예배 영상(관리자 홈 히어로에서 고름) 임베드 주소', () => {
  it('자동재생 — 무음 · 조작 막대 없음 · 반복(같은 영상 재생목록)', () => {
    const u = youthEmbed('abcDEF12345').auto;
    expect(u.startsWith('https://www.youtube.com/embed/abcDEF12345?')).toBe(true);
    expect(params(u)).toMatchObject({
      autoplay: '1',
      mute: '1',
      controls: '0',
      loop: '1',
      playlist: 'abcDEF12345',
      playsinline: '1',
    });
  });
  it('기본 영상이면 예전에 코드에 박혀 있던 주소와 글자 하나까지 같다 — iframe 이 다시 붙지 않게', () => {
    expect(youthEmbed('HYruCseVKZo').auto).toBe(
      'https://www.youtube.com/embed/HYruCseVKZo?autoplay=1&mute=1&controls=0&loop=1&playlist=HYruCseVKZo&modestbranding=1&rel=0&showinfo=0&iv_load_policy=3&playsinline=1'
    );
  });
  it('멈춘 채 붙이기 — 자동재생만 끈다(화면에 들어오면 playVideo 명령)', () => {
    expect(params(youthEmbed('abcDEF12345').cued)).toMatchObject({ autoplay: '0', mute: '1' });
  });
  it('동작 줄이기 — 자동재생 없이 유튜브 기본 화면(조작 막대 · 소리), 반복 없음', () => {
    const p = params(youthEmbed('abcDEF12345').manual);
    expect(p).toMatchObject({ autoplay: '0', mute: '0', controls: '1' });
    expect(p.loop).toBeUndefined();
    expect(p.playlist).toBeUndefined();
  });
  it('포스터 — 어느 영상에나 있는 hqdefault 썸네일', () => {
    expect(youthPoster('abcDEF12345')).toBe('https://i.ytimg.com/vi/abcDEF12345/hqdefault.jpg');
  });
});
