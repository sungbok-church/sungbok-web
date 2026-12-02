// 청년 예배 영상(홈 LP 턴테이블)의 임베드 · 포스터 주소 — 영상은 관리자 «홈 히어로» 화면에서 고른다(home_hero.youth_video_id).
import { youtubeThumbUrl } from '@/shared/lib/youtube';

const BASE_PARAMS = {
  modestbranding: '1',
  rel: '0',
  showinfo: '0',
  iv_load_policy: '3',
  playsinline: '1',
};

const embed = (id: string, params: Record<string, string>) => {
  const u = new URL(`https://www.youtube.com/embed/${id}`);
  for (const [k, v] of Object.entries({ ...params, ...BASE_PARAMS })) u.searchParams.set(k, v);
  return u.toString();
};

/**
 * auto — 무음 자동재생 · 조작 막대 없음 · 반복(준비 신호를 끝내 못 받았을 때 화면 안에서 다시 붙이는 예전 방식).
 * cued — 같은 화면을 멈춘 채 붙인다(화면에 들어오면 playVideo 명령으로 재생).
 * manual — 동작 줄이기: 자동재생 없이 유튜브 기본 화면(썸네일 · 재생 단추 · 조작 막대), 누르면 소리와 함께 재생(DESIGN.md §3).
 */
export const youthEmbed = (id: string) => ({
  auto: embed(id, { autoplay: '1', mute: '1', controls: '0', loop: '1', playlist: id }),
  cued: embed(id, { autoplay: '0', mute: '1', controls: '0', loop: '1', playlist: id }),
  manual: embed(id, { autoplay: '0', mute: '0', controls: '1' }),
});

/** 영상이 뜨기 전 잠깐 보이는 포스터 — 어느 영상에나 있는 크기(maxres 는 없는 영상이 있다). 16:9 틀이라 4:3 의 위아래 띠는 잘린다 */
export const youthPoster = (id: string) => youtubeThumbUrl(id, 'hqdefault');
