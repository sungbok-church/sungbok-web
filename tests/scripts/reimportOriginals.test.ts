import { describe, expect, it } from 'vitest';

import {
  dateForTitle,
  fitLongEdge,
  originalImages,
  originalUrl,
  pairPosts,
  sameShape,
  worthReplacing,
} from '../../scripts/lib/reimportOriginals.mjs';

// 예전 홈페이지(sungbok.or.kr) 원본으로 이미 올라간 주보 · 교회앨범 그림을 다시 받는 일회 작업의 판단
// (.md/specs/2026-12-03-image-quality-plan.md B)
describe('reimportOriginals', () => {
  it('글 제목 «M월 D일 주보» → 운영의 호(날짜) — 주일이라 해가 달라도 같은 월 · 일이 없다', () => {
    const dates = ['2025-03-02', '2025-11-16', '2026-03-01', '2026-11-15'];
    expect(dateForTitle('11월 16일 주보', dates)).toBe('2025-11-16');
    expect(dateForTitle('3월 1일 주보', dates)).toBe('2026-03-01');
    // 운영에 없는 호(예전 홈페이지에만 있는 11/22 등) · 주보가 아닌 글
    expect(dateForTitle('11월 22일 주보', dates)).toBeNull();
    expect(dateForTitle('공지사항', dates)).toBeNull();
  });

  it('같은 월 · 일이 두 호에 있으면(가정이 깨짐) 고르지 않는다', () => {
    expect(dateForTitle('3월 2일 주보', ['2025-03-02', '2031-03-02'])).toBeNull();
  });

  it('게시판의 줄인 그림 주소 → 원본 주소(«thumb-» 와 «_가로x세로» 를 뗀다)', () => {
    expect(
      originalUrl(
        'http://sungbok.or.kr/data/editor/2611/thumb-22eb4500d64dbf9e332f1c817f190ba3_1795760309_4684_1200x854.png'
      )
    ).toBe(
      'http://sungbok.or.kr/data/editor/2611/22eb4500d64dbf9e332f1c817f190ba3_1795760309_4684.png'
    );
    // 줄인 그림이 아니면 그대로
    expect(originalUrl('http://sungbok.or.kr/data/editor/2611/a.jpg')).toBe(
      'http://sungbok.or.kr/data/editor/2611/a.jpg'
    );
  });

  it('본문의 원본 주소는 그림을 감싼 «크게 보기» 링크(view_image.php?fn=)에서 — 줄인 그림과 확장자가 다를 수 있다(.jpg ↔ .jpeg)', () => {
    const html = `
      <div id="bo_v_con"><p>
        <a href="http://sungbok.or.kr/bbs/view_image.php?fn=%2Fdata%2Feditor%2F2608%2Fa_1.jpeg" class="view_image"><img src="http://sungbok.or.kr/data/editor/2608/thumb-a_1_700x990.jpg"/></a>
        <img src="http://sungbok.or.kr/data/editor/2608/thumb-b_2_1200x854.png"/>
      </p></div>`;
    expect(originalImages(html)).toEqual([
      'http://sungbok.or.kr/data/editor/2608/a_1.jpeg',
      // 링크가 없는 그림은 줄인 그림 주소에서
      'http://sungbok.or.kr/data/editor/2608/b_2.png',
    ]);
  });

  it('예전 글의 링크는 fn 에 주소 전체가 들어 있기도 하다 — 다른 주소(www · 예전 제작사 sbch.barunagency.com — 지금은 응답 없음)여도 같은 /data/ 경로를 이 사이트에서 받는다', () => {
    const link = (fn: string) =>
      `<a href="http://sungbok.or.kr/bbs/view_image.php?fn=${encodeURIComponent(fn)}" class="view_image"><img src="x"/></a>`;
    const html = `<div id="bo_v_con">${link('http://www.sungbok.or.kr/data/editor/2507/c_3.jpg')}${link('http://sbch.barunagency.com/data/editor/2503/d_4.jpg')}</div>`;
    expect(originalImages(html)).toEqual([
      'http://sungbok.or.kr/data/editor/2507/c_3.jpg',
      'http://sungbok.or.kr/data/editor/2503/d_4.jpg',
    ]);
  });

  it('원본이 지금보다 15% 넘게 클 때만 바꾼다 — 1228px 원본(지금 1200)은 이득이 없어 건너뛴다', () => {
    expect(worthReplacing({ width: 1200, height: 888 }, { width: 1969, height: 1457 })).toBe(true);
    expect(worthReplacing({ width: 1200, height: 854 }, { width: 1228, height: 874 })).toBe(false);
    expect(worthReplacing({ width: 700, height: 990 }, { width: 1587, height: 2245 })).toBe(true);
  });

  it('긴 변이 한도(3000)를 넘으면 비율대로 줄인다', () => {
    expect(fitLongEdge(3144, 2236, 3000)).toEqual({ width: 3000, height: 2134 });
    expect(fitLongEdge(1969, 1457, 3000)).toEqual({ width: 1969, height: 1457 });
  });

  it('바꿀지는 줄인 뒤(3000 이하) 크기로 본다 — 다시 돌려도 이미 바꾼 그림을 또 바꾸지 않게', () => {
    const shrunk = fitLongEdge(4032, 3024, 3000);
    expect(worthReplacing({ width: 700, height: 525 }, shrunk)).toBe(true);
    expect(worthReplacing({ width: 3000, height: 2250 }, shrunk)).toBe(false);
  });

  it('같은 그림인지 — 가로세로 비율이 2% 안이어야(관리자에서 앨범 사진 순서를 바꿨으면 다른 사진이 들어가지 않게)', () => {
    expect(sameShape({ width: 1200, height: 888 }, { width: 1969, height: 1457 })).toBe(true);
    expect(sameShape({ width: 700, height: 990 }, { width: 1587, height: 2245 })).toBe(true);
    expect(sameShape({ width: 700, height: 990 }, { width: 1200, height: 854 })).toBe(false);
  });

  it('예전 글 → 운영 글 잇기 — 두 글이 같은 운영 글로 이어지면(다른 해의 같은 날 · 다시 올린 글) 둘 다 빼고 겹침으로 알린다', () => {
    const posts = [
      { id: 3, title: '3월 1일 주보', images: [] },
      { id: 9, title: '3월 1일 주보', images: [] },
      { id: 10, title: '11월 15일 주보', images: [] },
      { id: 11, title: '11월 22일 주보', images: [] },
    ];
    const keyOf = (p: { title: string }) => dateForTitle(p.title, ['2026-03-01', '2026-11-15']);
    expect(pairPosts(posts, keyOf)).toEqual({
      pairs: [{ key: '2026-11-15', post: posts[2] }],
      overlaps: ['2026-03-01 ← #3 «3월 1일 주보» · #9 «3월 1일 주보»'],
      unmatched: ['#11 «11월 22일 주보»'],
    });
  });
});
