-- 유튜브 동기화(묶음 E) — 받아 둔 영상은 누구나 읽고, 쓰기 · 동기화 함수는 서버 전용 키만. 한 페이지를 동시에 받지 않고(claim),
-- 받은 재생목록 전체로 줄을 바꾼다(replace — 빠진 영상은 지운다). `pnpm db:test`. 모든 변경은 끝에서 되돌린다.
begin;
select * from no_plan();

-- 권한
select ok(has_table_privilege('anon', 'public.youtube_videos', 'select'), '방문자는 받아 둔 영상을 읽는다');
select ok(not has_table_privilege('anon', 'public.youtube_videos', 'insert'), '방문자는 넣지 못한다');
select ok(not has_table_privilege('authenticated', 'public.youtube_videos', 'insert'), '로그인 사용자도 넣지 못한다');
select ok(not has_table_privilege('authenticated', 'public.youtube_videos', 'delete'), '로그인 사용자도 지우지 못한다');
select ok(not has_table_privilege('anon', 'public.youtube_sync', 'select'), '동기화 기록은 방문자가 읽지 못한다');
select ok(
  not has_function_privilege('anon', 'public.replace_youtube_videos(text, jsonb, jsonb)', 'execute')
    and not has_function_privilege('authenticated', 'public.replace_youtube_videos(text, jsonb, jsonb)', 'execute')
    and has_function_privilege('service_role', 'public.replace_youtube_videos(text, jsonb, jsonb)', 'execute'),
  '줄 바꾸기는 서버 전용 키만'
);
select ok(
  not has_function_privilege('anon', 'public.claim_youtube_sync(text, interval)', 'execute')
    and not has_function_privilege('authenticated', 'public.claim_youtube_sync(text, interval)', 'execute')
    and has_function_privilege('service_role', 'public.claim_youtube_sync(text, interval)', 'execute'),
  '받기 차례 잡기는 서버 전용 키만'
);

-- 차례 잡기 — 처음은 된다, 받는 중이면 안 된다
select ok(public.claim_youtube_sync('t-page', interval '10 minutes'), '처음 받는 페이지는 받는다');
select ok(not public.claim_youtube_sync('t-page', interval '10 minutes'), '다른 곳이 받는 중이면(2분) 받지 않는다');

-- 줄 바꾸기
select is(
  public.replace_youtube_videos('t-page', '[
    {"video_id": "aaaaaaaaaaa", "position": 0, "title": "첫 영상", "description": "설명", "published_at": "2026-11-22T01:00:00Z",
     "added_at": "2026-11-22T02:00:00Z", "thumbnail": "https://i.ytimg.com/a.jpg", "poster": "https://i.ytimg.com/a-max.jpg"},
    {"video_id": "bbbbbbbbbbb", "position": 1, "title": "둘째 영상", "thumbnail": "https://i.ytimg.com/b.jpg",
     "poster": "https://i.ytimg.com/b.jpg"}
  ]'::jsonb, '{"PL-a": 2}'::jsonb),
  2,
  '받은 재생목록을 넣는다'
);
select is(
  (select description from public.youtube_videos where page = 't-page' and video_id = 'bbbbbbbbbbb'),
  '',
  '설명이 없으면 빈 글자'
);
select is(
  (select item_counts from public.youtube_sync where page = 't-page'),
  '{"PL-a": 2}'::jsonb,
  '재생목록마다의 영상 수를 남긴다(다음 받기가 수가 그대로인 재생목록을 건너뛴다)'
);
select ok(not public.claim_youtube_sync('t-page', interval '10 minutes'), '방금 받았으면 10분 안에는 다시 받지 않는다');
select ok(public.claim_youtube_sync('t-page', interval '0'), '예약 작업(간격 0)은 바로 받는다');

select public.replace_youtube_videos('t-page', '[
  {"video_id": "bbbbbbbbbbb", "position": 0, "title": "둘째 영상(고침)", "thumbnail": "https://i.ytimg.com/b.jpg",
   "poster": "https://i.ytimg.com/b.jpg"}
]'::jsonb, '{}'::jsonb);
select is(
  (select array_agg(video_id || ':' || title || ':' || position order by position) from public.youtube_videos where page = 't-page'),
  array['bbbbbbbbbbb:둘째 영상(고침):0'],
  '재생목록에서 빠진 영상은 지우고, 남은 영상은 유튜브 값으로 고친다'
);

select throws_ok(
  $$select public.replace_youtube_videos('t-page', '[]'::jsonb, '{}'::jsonb)$$,
  'P0001', null, '빈 목록으로는 바꾸지 않는다(재생목록을 실수로 비웠거나 응답이 이상할 때 사이트 목록이 지워지지 않게)'
);
select throws_ok(
  $$select public.replace_youtube_videos('t-page', null, '{}'::jsonb)$$,
  'P0001', null, '목록이 없으면(null) 바꾸지 않는다'
);
select is((select count(*)::int from public.youtube_videos where page = 't-page'), 1, '거절된 바꾸기는 줄을 건드리지 않는다');

-- 받다가 죽은 경우 — 받는 중 표시가 2분 지나면 다시 잡힌다
update public.youtube_sync set synced_at = now() - interval '1 hour', claimed_at = now() - interval '1 minute' where page = 't-page';
select ok(not public.claim_youtube_sync('t-page', interval '10 minutes'), '받는 중 표시가 2분 안이면 잡지 않는다');
update public.youtube_sync set claimed_at = now() - interval '3 minutes' where page = 't-page';
select ok(public.claim_youtube_sync('t-page', interval '10 minutes'), '2분이 지나면(받다가 죽음) 다시 잡는다');

select throws_ok(
  $$select public.replace_youtube_videos('t-page', '[{"video_id": "짧음", "position": 0, "title": "x", "thumbnail": "t", "poster": "p"}]'::jsonb, '{}'::jsonb)$$,
  '23514', null, '영상 id 모양이 아니면 넣지 않는다'
);

-- 재생목록 칸 · 두 재생목록에 같은 영상
select public.replace_youtube_videos('t-page', '[
  {"video_id": "ccccccccccc", "playlist_id": "PL-a", "position": 0, "title": "앞 목록", "thumbnail": "t", "poster": "p"},
  {"video_id": "ddddddddddd", "playlist_id": "PL-b", "position": 0, "title": "뒤 목록", "thumbnail": "t", "poster": "p"},
  {"video_id": "ccccccccccc", "playlist_id": "PL-b", "position": 1, "title": "앞 목록", "thumbnail": "t", "poster": "p"}
]'::jsonb, '{}'::jsonb);
select is(
  (select array_agg(video_id || ':' || array_to_string(playlist_ids, ',') || ':' || position order by video_id)
     from public.youtube_videos where page = 't-page'),
  array['ccccccccccc:PL-a,PL-b:0', 'ddddddddddd:PL-b:0'],
  '두 재생목록에 있는 영상은 한 줄(값은 앞 목록) — 든 재생목록은 모두 남긴다(카테고리를 가른다)'
);

-- 재생목록 없는 줄로 받으면 받아 둔 재생목록을 그대로 둔다(카테고리가 비지 않게). 옛 두 인자 함수는 2026-12-08 지웠다
select public.replace_youtube_videos('t-page', '[
  {"video_id": "ccccccccccc", "position": 0, "title": "앞 목록(새 제목)", "thumbnail": "t", "poster": "p"},
  {"video_id": "ddddddddddd", "position": 1, "title": "뒤 목록", "thumbnail": "t", "poster": "p"}
]'::jsonb, '{}'::jsonb);
select is(
  (select array_agg(video_id || ':' || array_to_string(playlist_ids, ',') || ':' || title order by video_id)
     from public.youtube_videos where page = 't-page'),
  array['ccccccccccc:PL-a,PL-b:앞 목록(새 제목)', 'ddddddddddd:PL-b:뒤 목록'],
  '재생목록이 없는 줄은 값만 고치고 재생목록은 그대로'
);

-- 채널 재생목록(관리자 «예배 영상» 의 고르기 목록) — 서버 전용 키만 바꾸고, «예배 영상» 을 볼 수 있는 사람만 읽는다
select ok(
  not has_function_privilege('anon', 'public.replace_channel_playlists(jsonb)', 'execute')
    and not has_function_privilege('authenticated', 'public.replace_channel_playlists(jsonb)', 'execute')
    and has_function_privilege('service_role', 'public.replace_channel_playlists(jsonb)', 'execute'),
  '채널 재생목록 바꾸기는 서버 전용 키만'
);
select is(
  public.replace_channel_playlists('[
    {"playlist_id": "PLchannel0001", "title": "에스라 강해", "item_count": 6, "thumbnail": "t"},
    {"playlist_id": "PLchannel0002", "title": "월삭예배", "item_count": 16}
  ]'::jsonb),
  2,
  '채널 재생목록을 채널 순서대로 넣는다'
);
select public.replace_channel_playlists('[{"playlist_id": "PLchannel0002", "title": "월삭예배(새 이름)", "item_count": 17}]'::jsonb);
select is(
  (select array_agg(playlist_id || ':' || title || ':' || item_count || ':' || position order by position)
     from public.youtube_channel_playlists),
  array['PLchannel0002:월삭예배(새 이름):17:0'],
  '다시 받으면 통째로 바꾼다(없어진 재생목록은 지우고 이름 · 수 · 순서는 새로)'
);
select throws_ok(
  $$select public.replace_channel_playlists('[]'::jsonb)$$,
  'P0001', null, '받은 재생목록이 없으면 바꾸지 않는다'
);
set local role anon;
select throws_ok($$select count(*) from public.youtube_channel_playlists$$, '42501', null, '방문자는 채널 재생목록을 읽지 못한다');
reset role;

-- 방문자로 읽기
set local role anon;
select is((select count(*)::int from public.youtube_videos where page = 't-page'), 2, '방문자가 받아 둔 영상을 읽는다');
reset role;

select * from finish();
rollback;
