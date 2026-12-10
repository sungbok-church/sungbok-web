import { describe, expect, it } from 'vitest';

import {
  announcementDate,
  bulletinPlan,
  dateNear,
  eventDateInTitle,
  gardenCategory,
  hasDateInTitle,
  listPosts,
  listTotal,
  planSync,
  postBody,
  postFiles,
  postTitle,
  postVideoId,
  sheetDate,
  sheetFields,
  sheetPassage,
} from '../../scripts/lib/oldSiteParse.mjs';

// 예전 홈페이지(sungbok.or.kr — 그누보드) 게시판을 운영 DB 와 맞추는 작업(scripts/sync-old-site.mjs)의 판단

const VIEW = (
  inner: string,
  extra = ''
) => `<html><head><title>11월 15일 주일 광고 &gt; 주일광고 | 성복교회</title></head>
<body>${extra}
<span class="sound_only">작성일</span><strong>26-11-13 16:00</strong>
<div style="text-align:center;" class="youtube_video">
  <iframe width="1160" height="650" src="//www.youtube.com/embed/Cm0wL9_z9uM?rel=0" frameborder="0"></iframe>
</div>
<div id="bo_v_con">${inner}</div>
<!-- } 본문 내용 끝 -->
<ul class="bo_v_nb"><li>다음글 <a href="https://youtu.be/AAAAAAAAAAA">x</a></li></ul>
</body></html>`;

describe('oldSiteParse — 목록 · 글', () => {
  it('목록: 글번호마다 가장 긴 링크 글(그림 링크의 빈 글 · 분류 링크는 버림), «-->» 같은 찌꺼기를 뗀다', () => {
    const html = `
      <a href="http://sungbok.or.kr/bbs/board.php?bo_table=0401&amp;wr_id=151"><img src="x.jpg"></a>
      <a href="http://sungbok.or.kr/bbs/board.php?bo_table=0401&amp;sca=2026">2026</a>
      <a href="http://sungbok.or.kr/bbs/board.php?bo_table=0401&amp;wr_id=151">
        12월 6일 주일 광고   <!-- --></a>
      <a href="http://sungbok.or.kr/bbs/board.php?bo_table=0408&wr_id=5">
        --> 중.고등부 연합수련회</a>
      <li><a href="http://sungbok.or.kr/bbs/board.php?bo_table=0401&wr_id=149"><span>11월 29일</span> 주일 광고</a>`;
    // 해는 그 글의 제목 링크 바로 앞 분류 링크(sca=2026) — 앞 글의 해를 물려받지 않는다
    expect(listPosts(html, '0401')).toEqual([
      { id: 151, title: '12월 6일 주일 광고', year: 2026 },
      { id: 149, title: '11월 29일 주일 광고', year: null },
    ]);
    expect(listPosts(html, '0408')).toEqual([{ id: 5, title: '중.고등부 연합수련회', year: null }]);
  });

  it('주보 목록의 실제 꼴 — 맨 위 분류 묶음(2026 · 2025)은 어느 글의 해도 아니다', () => {
    const li = (id: number, year: number | null, title: string) => `
      <li>${year ? `<a href="http://sungbok.or.kr/bbs/board.php?bo_table=0402&amp;sca=${year}" class="bo_cate_link">${year}</a>` : ''}
        <div class="bo_subject"><a href="http://sungbok.or.kr/bbs/board.php?bo_table=0402&amp;wr_id=${id}" class="bo_subject">
          ${title}</a></div>
        <div class="bo_info"><span class="bo_date"> <i class="fa fa-clock-o"></i> 12-05</span></div></li>`;
    const html = `<nav id="bo_cate"><ul>
        <li><a href="http://sungbok.or.kr/bbs/board.php?bo_table=0402" id="bo_cate_on">전체</a></li>
        <li><a href="http://sungbok.or.kr/bbs/board.php?bo_table=0402&amp;sca=2026">2026</a></li>
        <li><a href="http://sungbok.or.kr/bbs/board.php?bo_table=0402&amp;sca=2025">2025</a></li></ul></nav>
      <ul>${li(110, null, '12월 6일 주보')}${li(108, 2026, '11월 29일 주보')}${li(3, 2025, '3월 2일 주보')}</ul>`;
    expect(listPosts(html, '0402')).toEqual([
      { id: 110, title: '12월 6일 주보', year: null },
      { id: 108, title: '11월 29일 주보', year: 2026 },
      { id: 3, title: '3월 2일 주보', year: 2025 },
    ]);
  });

  it('전체 건수(«전체 93건» · «Total 91건») — 목록을 끝까지 받았는지 센다', () => {
    expect(listTotal('<div id="bo_list_total"><span>전체 93건</span> 1 페이지</div>')).toBe(93);
    expect(listTotal('<span>Total 1,091건</span>')).toBe(1091);
    expect(listTotal('<p>없음</p>')).toBeNull();
  });

  it('글 제목은 <title> 의 마지막 « > 게시판» 앞', () => {
    expect(postTitle(VIEW(''))).toBe('11월 15일 주일 광고');
    // 제목 안의 «>» 는 게시판 구분이 아니다(마지막 « > » 앞까지)
    expect(postTitle('<title>청년부 &gt; 수련회 안내 &gt; 성복의 뜰 | 성복교회</title>')).toBe(
      '청년부 > 수련회 안내'
    );
    // 실제 예전 홈페이지는 « > » 를 그대로 쓴다
    expect(postTitle('<title>2026 가을특별부흥집회 > 성복의 뜰 | 성복교회</title>')).toBe(
      '2026 가을특별부흥집회'
    );
  });

  it('영상: 글 위 유튜브 칸이 정본, 비어 있으면 본문의 첫 유튜브 링크(본문 밖 링크는 보지 않는다)', () => {
    expect(postVideoId(VIEW('<p><a href="https://youtu.be/BBBBBBBBBBB">x</a></p>'))).toBe(
      'Cm0wL9_z9uM'
    );
    const emptyEmbed = VIEW(
      '<p><a href="https://www.youtube.com/live/F_zeBi516JM?si=x">설교</a></p><p><a href="https://www.youtube.com/live/GrrcEOFRsPs">.</a></p>'
    ).replace('embed/Cm0wL9_z9uM', 'embed/');
    expect(postVideoId(emptyEmbed)).toBe('F_zeBi516JM');
    expect(postVideoId(VIEW('<p>영상 없음</p>').replace('embed/Cm0wL9_z9uM', 'embed/'))).toBeNull();
    // 유튜브 칸에 영상이 없으면 그 칸 밖(아래쪽 다른 영상)을 보지 않는다
    const noIframe = VIEW('<p>영상 없음</p>', '')
      .replace(/<iframe[^>]*><\/iframe>/, '')
      .replace('</body>', '<iframe src="//www.youtube.com/embed/ZZZZZZZZZZZ"></iframe></body>');
    expect(postVideoId(noIframe)).toBeNull();
    expect(
      postVideoId(
        VIEW('<a href="https://www.youtube.com/watch?v=QjnJy8ZT6b0&t=1">x</a>').replace(
          'embed/Cm0wL9_z9uM',
          'embed/'
        )
      )
    ).toBe('QjnJy8ZT6b0');
  });

  it('첨부: 받기 주소(&amp; 풀기)와 원래 이름', () => {
    const html = `<section id="bo_v_file"><ul><li>
      <a href="http://sungbok.or.kr/bbs/download.php?bo_table=0404&amp;wr_id=43&amp;no=0" class="view_file_download">
        <i class="fa fa-download"></i>
        <strong>261206 사도행전 강해 69 소그룹 은혜 나눔지.pdf</strong> (128.0K)</a>
      <span>DATE : 2026-12-06 13:16:55</span></li></ul></section>`;
    expect(postFiles(html)).toEqual([
      {
        name: '261206 사도행전 강해 69 소그룹 은혜 나눔지.pdf',
        url: 'http://sungbok.or.kr/bbs/download.php?bo_table=0404&wr_id=43&no=0',
      },
    ]);
    expect(postFiles('<p>첨부 없음</p>')).toEqual([]);
  });
});

describe('oldSiteParse — 본문 글', () => {
  it('문단은 줄로, 빈 문단은 빈 줄 하나로, 공백은 하나로', () => {
    const body = postBody(
      VIEW(
        '<p class="0"><span>■ </span><span>예배와 소식</span></p><p>&nbsp;</p><p>&nbsp;</p>' +
          '<p>1. 오늘은&nbsp;&nbsp;성찬식이<br>있습니다.</p>'
      )
    );
    expect(body).toBe('■ 예배와 소식\n\n1. 오늘은 성찬식이\n있습니다.');
  });

  it('표는 줄마다 칸을 « · » 로 잇고, 표 앞의 빈 줄은 없앤다(칸 안 태그 사이 줄바꿈은 붙인다)', () => {
    const body = postBody(
      VIEW(
        '<p>6. 전도 축제일입니다.</p><p>&nbsp;</p><table><tbody>' +
          '<tr><td><p><span>교 구</span></p></td>\n<td><p><span>1</span>\n<span>교구</span></p></td></tr>' +
          '<tr><td><p>일 시</p></td><td><p>11월 8일</p></td></tr><tr><td></td><td></td></tr></tbody></table><p>7. 다음</p>'
      )
    );
    expect(body).toBe('6. 전도 축제일입니다.\n교 구 · 1교구\n일 시 · 11월 8일\n\n7. 다음');
    // 칸이 «·» 로 시작하면(한글 표의 글머리) « · » 를 겹치지 않는다
    expect(
      postBody(VIEW('<table><tr><td>성탄 예배(5부)</td><td>· 12월 27일</td></tr></table>'))
    ).toBe('성탄 예배(5부) · 12월 27일');
  });

  it('한글 문서에서 붙인 숨은 자료(data-hwpjson — 닫히지 않은 것도) · 주석 · 보이지 않는 글자를 뺀다', () => {
    const body = postBody(
      VIEW('<!--[data-hwpjson]{\n"documentPr": {}\n<p>보이는 글​</p>').replace(
        '<!-- } 본문 내용 끝 -->',
        '<!-- } 본문 내용 끝 -->'
      )
    );
    expect(body).toBe('');
    expect(postBody(VIEW('<p>앞<!-- 숨김 -->뒤﻿</p>'))).toBe('앞뒤');
  });

  it('공백으로 들여 맞춘 줄은 앞 줄에 잇는다(한글 문서의 줄 넘김)', () => {
    const body = postBody(
      VIEW(
        '<p>성회를 전남 광주 </p><p>&nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp;여수 교회에서</p>'
      )
    );
    expect(body).toBe('성회를 전남 광주 여수 교회에서');
  });

  it('끝 표시가 없는 게시판은 첨부 · 이전글 칸에서 끊는다, 글자가 없으면 빈 글', () => {
    const html = `<div id="bo_v_con"><p>클릭하시면 설교를 보실 수 있습니다.</p></div>
      <section id="bo_v_file"><h2>첨부파일</h2></section><ul class="bo_v_nb"><li>이전글</li></ul>`;
    expect(postBody(html)).toBe('클릭하시면 설교를 보실 수 있습니다.');
    expect(postBody(VIEW('<p>.</p>'))).toBe('');
  });
});

describe('oldSiteParse — 날짜 · 분류', () => {
  it('월 · 일만 있으면 기준 날짜에 가장 가까운 해', () => {
    expect(dateNear(12, 6, '2026-12-04')).toBe('2026-12-06');
    expect(dateNear(1, 3, '2026-12-30')).toBe('2027-01-03');
    expect(dateNear(12, 28, '2027-01-02')).toBe('2026-12-28');
  });

  it('주일광고 날짜: 제목 «M월 D일 주일 광고», 해는 실행일에 가까운 쪽 — 60일 넘게 떨어지면 null(관리자에서)', () => {
    // 작성일은 쓰지 않는다(옛 글을 고쳐 올리면 작성일이 옛날 그대로다 — 0404-43 은 25-04-17)
    expect(announcementDate('12월 6일 주일 광고', '2026-12-10')).toBe('2026-12-06');
    expect(announcementDate('1월 3일 주일 광고', '2026-12-30')).toBe('2027-01-03');
    expect(announcementDate('3월 1일 주일 광고', '2026-12-10')).toBeNull();
    expect(announcementDate('공지', '2026-12-10')).toBeNull();
  });

  it('성복의 뜰 행사 날짜: «(1월23일)» · «11월 7일» · «10.16» — 제목에 해가 있으면 그 해, 없으면 null(유튜브 올린 날로)', () => {
    expect(eventDateInTitle('2025가을특별부흥집회(11월28일)', '2026-12-10')).toBe('2025-11-28');
    // 해가 없으면 실행일에 가까운 쪽, 60일 넘게 떨어지면 null
    expect(eventDateInTitle('가을 집회 10.16', '2026-10-14')).toBe('2026-10-16');
    expect(eventDateInTitle('가을 집회 10.16', '2026-12-30')).toBeNull();
    // 해처럼 보이는 다른 숫자(2000명)는 해가 아니다 — 실행 해 ±1 만 제목의 해로
    expect(eventDateInTitle('전도축제 2000명 11월 8일', '2026-11-05')).toBe('2026-11-08');
    // 제목에 날짜가 있는지(있는데 null 이면 유튜브 올린 날로 넘기지 않고 관리자에서)
    expect(hasDateInTitle('가을 집회 10.16')).toBe(true);
    expect(hasDateInTitle('2026 가을특별부흥집회')).toBe(false);
    expect(eventDateInTitle('2026신년특별부흥집회(1월23일)', '2026-01-20')).toBe('2026-01-23');
    expect(eventDateInTitle('2026 가을특별부흥집회 10.16 원로목사님', '2026-10-14')).toBe(
      '2026-10-16'
    );
    expect(eventDateInTitle('2025년 6월 13일 김신 집사 간증집회', '2025-06-10')).toBe('2025-06-13');
    expect(eventDateInTitle('2026 가을특별부흥집회', '2026-10-07')).toBeNull();
    expect(eventDateInTitle('초등부, 4층복도, 1교구실 리모델링', '2026-09-30')).toBeNull();
  });

  it('성복의 뜰 분류: 부흥집회 · REVIVAL 이면 부흥집회, 그 밖은 교회소식', () => {
    expect(gardenCategory('2026 가을특별부흥집회')).toBe('부흥집회');
    expect(gardenCategory('2025 DREAM REVIVAL')).toBe('부흥집회');
    expect(gardenCategory('성복워터파크 홍보영상')).toBe('교회소식');
  });

  it('시트지 제목: 주일 강해 · 시리즈는 «묶음 회차 | 제목», 절기는 [대괄호]로 분류', () => {
    expect(
      sheetFields('SUNDAY', '사도행전 강해 69 | 우연이라는 이름의 필연, 하나님이 끌어모으신 자리')
    ).toEqual({
      series: '사도행전 강해',
      episode: 69,
      title: '우연이라는 이름의 필연, 하나님이 끌어모으신 자리',
    });
    expect(
      sheetFields('SERIES', '죽음, 그리고 천국과 지옥 7 | 내세에 관련된 남은 질문들!')
    ).toEqual({
      series: '죽음, 그리고 천국과 지옥',
      episode: 7,
      title: '내세에 관련된 남은 질문들!',
    });
    expect(sheetFields('SEASONAL', '[추수감사절] 추수! 성과가 아닌 은혜로 감사하리라!')).toEqual({
      series: '절기',
      episode: null,
      title: '[추수감사절]추수! 성과가 아닌 은혜로 감사하리라!',
    });
    expect(sheetFields('SEASONAL', '[추석] 감사의 식탁')?.series).toBe('명절');
    expect(sheetFields('SEASONAL', '[가정예배] 함께 드리는 예배')?.series).toBe('가정예배');
    // 모르는 꼴 — 관리자에서 고르게
    expect(sheetFields('SEASONAL', '[수련회] 새 출발')).toEqual({
      series: null,
      episode: null,
      title: '[수련회]새 출발',
    });
    expect(sheetFields('SUNDAY', '회차 없는 제목')).toEqual({
      series: null,
      episode: null,
      title: '회차 없는 제목',
    });
  });

  it('시트지 날짜: 파일 이름 앞 YYYYMMDD · YYMMDD, 없으면 첫 쪽 글의 YYYY.MM.DD', () => {
    expect(sheetDate('261206 사도행전 강해 69 소그룹 은혜 나눔지.pdf', '')).toBe('2026-12-06');
    // 절기 게시판(0406)은 여덟 자리
    expect(sheetDate('20261115 추수감사절.pdf', '')).toBe('2026-11-15');
    expect(sheetDate('죽음, 그리고 천국과 지옥 7.pdf', '2026.07.19 소그룹 시트지|')).toBe(
      '2026-07-19'
    );
    expect(sheetDate('이름.pdf', '날짜 없음')).toBeNull();
    expect(sheetDate('261399 틀린 날.pdf', '')).toBeNull();
  });

  it('시트지 본문 구절: 첫 쪽 글의 첫 «(책 장:절)»', () => {
    expect(sheetPassage('이번 주 말씀|(사도행전 13:14-16)||서론 (로마서 1:1)')).toBe(
      '사도행전 13:14-16'
    );
    expect(sheetPassage('(고린도전서 10:31)')).toBe('고린도전서 10:31');
    expect(sheetPassage('구절 없음')).toBeNull();
  });
});

describe('oldSiteParse — 주보', () => {
  it('예전 글(제목 «M월 D일 주보» + 목록의 해)을 운영의 호와 날짜 전체로 맞춘다 — 휴지통 · 영구 삭제한 호도 «있음»', () => {
    const plan = bulletinPlan(
      [
        { id: 110, title: '12월 6일 주보', year: 2026 },
        { id: 108, title: '11월 29일 주보', year: 2026 },
        { id: 3, title: '3월 2일 주보', year: 2025 },
        // 관리자가 휴지통에 보낸 호 · 영구 삭제한 호(변경 이력의 지운 기록)는 다시 넣지 않는다
        { id: 107, title: '11월 22일 주보', year: 2026 },
        { id: 106, title: '11월 15일 주보', year: 2026 },
        // 해를 모르거나 주일이 아니면(분류를 잘못 골랐을 때) 넣지 않고 알린다
        { id: 50, title: '1월 5일 주보', year: null },
        { id: 51, title: '12월 25일 주보', year: 2026 },
        { id: 52, title: '알림', year: 2026 },
      ],
      [
        { date: '2025-03-02', deleted_at: null },
        // 월 · 일만 같은 다른 해의 호 — 같은 호가 아니다
        { date: '2025-12-06', deleted_at: null },
        { date: '2026-11-29', deleted_at: null },
        { date: '2026-11-22', deleted_at: '2026-12-01' },
        { date: '2026-10-04', deleted_at: null },
      ],
      ['2026-11-15']
    );
    expect(plan.add).toEqual([{ date: '2026-12-06', id: 110 }]);
    expect(plan.unsure).toEqual(['1월 5일 주보', '12월 25일 주보']);
    // 운영에만 있는 공개 호(관리자에서 올렸거나 예전 홈페이지에서 지움) — 알리기만
    expect(plan.onlyProd).toEqual(['2025-12-06', '2026-10-04']);
  });
});

describe('oldSiteParse — 계획', () => {
  const old = {
    '0401': [
      { id: 151, title: '12월 6일 주일 광고' },
      { id: 147, title: '11월 15일 주일 광고' },
      { id: 78, title: '11월 9일 주일광고' },
    ],
    '0407': [{ id: 36, title: '2026 가을특별부흥집회' }],
    '0404': [
      { id: 43, title: '사도행전 강해 69 | …' },
      { id: 40, title: '사도행전 강해 66 | …' },
    ],
    '0409': [{ id: 1, title: '우리를 살리는 소그룹1' }],
    '0406': [{ id: 25, title: '[추수감사절] …' }],
    '0408': [{ id: 2, title: '앨범' }],
  };
  const prod = {
    news: [
      { legacy_id: '0401-147', feed: 'ANNOUNCEMENTS', title: '11월 15일', deleted_at: null },
      { legacy_id: '0407-36', feed: 'GARDEN', title: '가을', deleted_at: null },
      { legacy_id: '0407-37', feed: 'GARDEN', title: '10.16', deleted_at: null },
      // 이미 휴지통 — 다시 넣지도 · 다시 지우지도 않는다
      { legacy_id: '0407-38', feed: 'GARDEN', title: '10.23', deleted_at: '2026-12-10' },
      // 관리자에서 새로 올린 글(글번호 없음)은 건드리지 않는다
      { legacy_id: null, feed: 'ANNOUNCEMENTS', title: '새 글', deleted_at: null },
    ],
    resources: [
      { slug: '0404-40', title: '66', deleted_at: null },
      { slug: '0409-1', title: '소그룹1', deleted_at: null },
      { slug: '0406-25', title: '추수', deleted_at: null },
      { slug: '12', title: '새 시트지', deleted_at: null },
    ],
    albums: [
      { slug: '2', title: '앨범', deleted_at: null },
      { slug: '4', title: '지운 앨범', deleted_at: null },
      { slug: '1000', title: '새 앨범', deleted_at: null },
    ],
  };

  it('새 글은 넣을 것, 예전에서 지운 글은 휴지통으로, 일부러 뺀 글(KEEP_OUT)은 따로', () => {
    const plan = planSync(old, prod);
    expect(plan.add.map(a => a.key)).toEqual(['0401-151', '0404-43']);
    expect(plan.trash).toEqual([
      { table: 'news_videos', key: '0407-37', title: '10.16' },
      { table: 'albums', key: '0408-4', title: '지운 앨범' },
    ]);
    expect(plan.keptOut.map(k => k.key)).toEqual(['0401-78']);
    expect(plan.untrusted).toEqual([]);
  });

  it('관리자가 영구 삭제한 글(변경 이력의 지운 기록)은 예전에 남아 있어도 다시 넣지 않는다', () => {
    const plan = planSync(old, prod, [], ['0401-151']);
    expect(plan.add.map(a => a.key)).toEqual(['0404-43']);
    expect(plan.keptOut.map(k => k.key)).toEqual(['0401-151', '0401-78']);
  });

  it('목록을 다 받지 못한 게시판(전체 건수와 다름)은 넣기만 하고 휴지통 판단을 하지 않는다', () => {
    const plan = planSync(old, prod, ['0408']);
    expect(plan.trash.map(t => t.key)).toEqual(['0407-37']);
    expect(plan.untrusted).toEqual(['0408']);
  });

  it('한 번에 많이 사라지면(5편 넘고 공개 글의 20% 넘게) 받기 실패로 보고 휴지통 판단을 하지 않는다', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      legacy_id: `0401-${i + 1}`,
      feed: 'ANNOUNCEMENTS',
      title: `${i + 1}`,
      deleted_at: null,
    }));
    const keep = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ id: i + 1, title: `${i + 1}` }));
    const big = { ...prod, news: many };
    // 6편 사라짐(30%) — 건너뜀
    expect(planSync({ '0401': keep(14) }, big).untrusted).toEqual(['0401']);
    // 4편(20%) — 휴지통으로
    expect(planSync({ '0401': keep(16) }, big).trash).toHaveLength(4);
    // 운영 글이 적어도 5편까지는 그대로 판단
    expect(planSync({ '0407': [] }, prod).trash.map(t => t.key)).toEqual(['0407-36', '0407-37']);
  });
});
