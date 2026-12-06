-- 메뉴 안의 분류(ADR 0034) — 예배 밑에 영상 분류를 더하고 · 고치고 · 지운다(메뉴 관리 — 이름 · 영문 주소). 분류의 카테고리 ·
-- 재생목록은 «예배 영상» 화면이 save_video_categories 로 한 번에 고친다. 코드로 만든 페이지 · 잠긴 분류는 지우지 못하고,
-- 영문 주소는 만든 뒤 바꾸지 못한다. 지우면 받아 둔 영상 · 카테고리도 지운다. `pnpm db:test`. 모든 변경은 끝에서 되돌린다.
begin;
select * from no_plan();

-- 처음 값
select is(
  (select array_agg(m.key || ':' || c.name || ':' || p.playlist_id order by m.sort, c.sort, p.sort)
     from public.video_categories c
     join public.menus m on m.id = c.menu_id
     join public.video_playlists p on p.category_id = c.id),
  array[
    'worship-sunday:주일예배:PLE3XUsm60vXSn-fvZtoUk-VrDlESt0jDJ',
    'worship-friday:금요 생수의 강:PLE3XUsm60vXReuAeLlqN54aIFNDyQl8yZ',
    'worship-friday:월삭예배:PLE3XUsm60vXQS7HcbZ2unTf-nZfjLWXsQ',
    'worship-special:특별집회·행사:PLE3XUsm60vXQIhfSvF57R--X8IP4EfWOh',
    'worship-weekday:새벽예배:PLE3XUsm60vXTx8rr94k4rogJT49esdsAy',
    'worship-weekday:수요·주일5부:PLE3XUsm60vXTP1fQoyGAlSCyGlHHQKnc7'
  ],
  '예배 분류 4개 · 카테고리 6개 · 재생목록 6개(지금 홈페이지와 같게 — 주일예배는 «주일 예배 설교» 하나)'
);
select is(
  (select child_kinds from public.menus where area = 'SITE' and key = 'worship'),
  '{VIDEO}'::public.site_page_kind[],
  '예배 밑에만 영상 분류를 더한다'
);

set local role anon;
select is((select count(*)::int from public.video_categories), 6, '방문자는 카테고리를 읽는다(공개 영상 목록)');
select is((select count(*)::int from public.video_playlists), 6, '방문자는 재생목록 연결을 읽는다');
select throws_ok(
  $$insert into public.video_categories (menu_id, name) select id, 'x' from public.menus where key = 'worship-friday'$$,
  '42501', null, '방문자는 카테고리를 고치지 못한다'
);
reset role;

-- «전체 관리»(메뉴 관리 · 예배 영상 수정 권한)
insert into auth.users (id, email) values ('00000000-0000-7000-8000-00000000c501', 'mc@test.local');
insert into public.user_groups (user_id, group_id)
select '00000000-0000-7000-8000-00000000c501', id from public.groups where key = 'admin';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000c501","role":"authenticated"}', true);

-- 분류 더하기(메뉴 관리 — 이름 · 영문 주소)
select isnt(public.save_video_menu(null, null, 'worship', 'youth', '청년 예배'), null, '예배 밑에 영상 분류를 더한다');
select is(
  (select path || ':' || kind || ':' || sort || ':' || is_active from public.menus where key = 'worship-youth'),
  '/worship/youth:VIDEO:50:true',
  '주소는 «예배 주소/영문 주소», 맨 뒤 순서, 켜진 채로'
);
select throws_ok(
  $$select public.save_video_menu(null, null, 'about', 'video', '영상')$$,
  '42501', null, '영상 분류를 허용하지 않은 메뉴(교회소개)에는 더하지 못한다'
);
select throws_ok(
  $$select public.save_video_menu(null, null, 'worship', 'friday', '또 금요')$$,
  '23505', null, '이미 쓰는 영문 주소는 쓰지 못한다'
);
select throws_ok(
  $$select public.save_video_menu(null, null, 'worship', 'garden', '뜰')$$,
  '23505', null, '교회소식 영상 메뉴 이름(garden)은 쓰지 못한다'
);
select throws_ok(
  $$select public.save_video_menu(null, null, 'worship', 'Bad_Slug', '잘못')$$,
  '22023', null, '영문 주소는 소문자 · 숫자 · - 만'
);
select throws_ok(
  $$insert into public.menus (area, key, parent_id, default_label, path, sort)
    select 'SITE', 'worship-raw', id, '코드 페이지', '/worship/raw', 90 from public.menus where key = 'worship'$$,
  '42501', null, '코드로 만든 페이지 종류(BUILTIN)는 화면에서 더하지 못한다'
);

-- 분류 이름 고치기
select is(
  public.save_video_menu(
    (select id from public.menus where key = 'worship-youth'),
    (select updated_at from public.menus where key = 'worship-youth'),
    'worship', 'youth', '청년부 예배'),
  (select id from public.menus where key = 'worship-youth'),
  '이름을 고친다'
);
select is(
  (select coalesce(label, default_label) from public.menus where key = 'worship-youth'),
  '청년부 예배',
  '바꾼 이름'
);
select is(
  public.save_video_menu(
    (select id from public.menus where key = 'worship-youth'), now() - interval '1 day',
    'worship', 'youth', '옛 화면'),
  null,
  '화면을 연 뒤 다른 사람이 고쳤으면 저장하지 않는다(충돌)'
);
select throws_ok(
  $$update public.menus set path = '/worship/young' where key = 'worship-youth'$$,
  '42501', null, '영문 주소는 만든 뒤 바꾸지 못한다'
);

-- 카테고리 저장(예배 영상)
select is(
  public.save_video_categories(
    (select id from public.menus where key = 'worship-youth'), '[]'::jsonb,
    '[{"id": null, "name": "청년 예배", "playlists": ["PLyouth000001", "PLyouth000002"]},
      {"id": null, "name": "수련회", "playlists": []}]'::jsonb),
  true,
  '카테고리와 재생목록을 한 번에 저장한다(재생목록 없는 카테고리도)'
);
select is(
  (select jsonb_agg(x - 'id') from jsonb_array_elements(
     private.video_categories_state((select id from public.menus where key = 'worship-youth'))) x),
  '[{"name": "청년 예배", "playlists": ["PLyouth000001", "PLyouth000002"]}, {"name": "수련회", "playlists": []}]'::jsonb,
  '순서대로 · 재생목록도 순서대로'
);
select is(
  public.save_video_categories(
    (select id from public.menus where key = 'worship-youth'), '[]'::jsonb,
    '[{"id": null, "name": "옛 화면", "playlists": []}]'::jsonb),
  false,
  '화면을 연 때의 모양과 지금이 다르면 저장하지 않는다(충돌)'
);
-- 맞바꾸기 · 이름 바꾸기 · 재생목록 빼고 더하기 · 새 카테고리 · 지우기를 한 번에
select is(
  public.save_video_categories(
    (select id from public.menus where key = 'worship-youth'),
    private.video_categories_state((select id from public.menus where key = 'worship-youth')),
    jsonb_build_array(
      jsonb_build_object('id', (select id from public.video_categories where name = '수련회'
                                   and menu_id = (select id from public.menus where key = 'worship-youth')),
                         'name', '청년 예배', 'playlists', '["PLyouth000003"]'::jsonb),
      jsonb_build_object('id', (select id from public.video_categories where name = '청년 예배'
                                   and menu_id = (select id from public.menus where key = 'worship-youth')),
                         'name', '수련회', 'playlists', '["PLyouth000002", "PLyouth000001"]'::jsonb),
      jsonb_build_object('id', null, 'name', '찬양', 'playlists', '["PLyouth000001"]'::jsonb)
    )),
  true,
  '두 카테고리 이름을 맞바꾸고 · 순서 · 재생목록을 바꾸고 · 새 카테고리를 더한다(같은 재생목록을 두 카테고리에)'
);
select is(
  (select jsonb_agg(x - 'id') from jsonb_array_elements(
     private.video_categories_state((select id from public.menus where key = 'worship-youth'))) x),
  '[{"name": "청년 예배", "playlists": ["PLyouth000003"]},
    {"name": "수련회", "playlists": ["PLyouth000002", "PLyouth000001"]},
    {"name": "찬양", "playlists": ["PLyouth000001"]}]'::jsonb,
  '저장한 모양 그대로'
);
select throws_ok(
  $$select public.save_video_categories(
      (select id from public.menus where key = 'worship-youth'),
      private.video_categories_state((select id from public.menus where key = 'worship-youth')),
      '[{"id": null, "name": "겹침", "playlists": ["PLyouth000001", "PLyouth000001"]}]'::jsonb)$$,
  '23514', null, '한 카테고리에 같은 재생목록은 한 번만'
);
select throws_ok(
  $$select public.save_video_categories(
      (select id from public.menus where key = 'worship-youth'),
      private.video_categories_state((select id from public.menus where key = 'worship-youth')),
      '[{"id": null, "name": "가", "playlists": []}, {"id": null, "name": "가", "playlists": []}]'::jsonb)$$,
  '23505', null, '한 분류 안에서 카테고리 이름은 겹치지 않는다'
);
select throws_ok(
  format($$select public.save_video_categories(
      (select id from public.menus where key = 'worship-youth'),
      private.video_categories_state((select id from public.menus where key = 'worship-youth')),
      '[{"id": "%s", "name": "남의 것", "playlists": []}]'::jsonb)$$,
    (select c.id from public.video_categories c join public.menus m on m.id = c.menu_id
      where m.key = 'worship-friday' and c.name = '월삭예배')),
  '22023', null, '다른 분류의 카테고리는 끌어오지 못한다(그 재생목록 연결을 지우지 못하게)'
);
select is(
  (select count(*)::int from public.video_playlists p join public.menus m on m.id = p.menu_id where m.key = 'worship-friday'),
  2,
  '다른 분류의 재생목록 연결은 그대로'
);
select is(
  public.save_video_categories(
    (select id from public.menus where key = 'worship-youth'),
    private.video_categories_state((select id from public.menus where key = 'worship-youth')),
    '[]'::jsonb),
  true,
  '카테고리를 모두 지운다'
);
select is(
  (select count(*)::int from public.video_playlists p join public.menus m on m.id = p.menu_id where m.key = 'worship-youth'),
  0,
  '카테고리를 지우면 재생목록 연결도 지운다'
);
select is(
  (select count(*)::int from public.audit_log
    where parent_table = 'menus' and parent_id = (select id from public.menus where key = 'worship-youth')
      and table_name in ('video_categories', 'video_playlists')) > 0,
  true,
  '카테고리 · 재생목록 변경은 분류의 변경 이력에 묶인다'
);

-- 분류 지우기
reset role;
insert into public.youtube_sync (page) values ('youth');
insert into public.youtube_videos (page, video_id, position, title, thumbnail, poster)
values ('youth', 'yyyyyyyyyyy', 0, '받아 둔 영상', 't', 'p');
set local role authenticated;
select public.save_video_categories(
  (select id from public.menus where key = 'worship-youth'), '[]'::jsonb,
  '[{"id": null, "name": "남은 것", "playlists": ["PLyouth000001"]}]'::jsonb);
delete from public.menus where key = 'worship-youth';
select is((select count(*)::int from public.menus where key = 'worship-youth'), 0, '화면에서 만든 분류는 지운다');
reset role;
select is(
  (select count(*)::int from public.youtube_videos where page = 'youth')
    + (select count(*)::int from public.youtube_sync where page = 'youth')
    + (select count(*)::int from public.video_categories where name = '남은 것'),
  0,
  '지우면 받아 둔 영상 · 받기 기록 · 카테고리도 지운다'
);
set local role authenticated;
delete from public.menus where key = 'worship-sunday';
select is((select count(*)::int from public.menus where key = 'worship-sunday'), 1, '잠긴 분류(주일예배)는 지워지지 않는다');
delete from public.menus where key = 'about-history';
select is((select count(*)::int from public.menus where key = 'about-history'), 1, '코드로 만든 페이지는 지워지지 않는다');
reset role;

-- 권한 없는 사람
insert into auth.users (id, email) values ('00000000-0000-7000-8000-00000000c502', 'mc2@test.local');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000c502","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_video_menu(null, null, 'worship', 'nope', '권한 없음')$$,
  '42501', null, '메뉴 수정 권한이 없으면 분류를 더하지 못한다'
);
select throws_ok(
  $$select public.save_video_categories((select id from public.menus where key = 'worship-friday'), '[]'::jsonb, '[]'::jsonb)$$,
  '42501', null, '«예배 영상» 수정 권한이 없으면 카테고리를 고치지 못한다'
);
select is((select count(*)::int from public.youtube_channel_playlists), 0, '«예배 영상» 조회 권한이 없으면 채널 재생목록을 읽지 못한다');
delete from public.menus where key = 'worship-friday';
reset role;
select is((select count(*)::int from public.menus where key = 'worship-friday'), 1, '권한이 없으면 지우지 못한다');

select * from finish();
rollback;
