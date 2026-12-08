-- 글 한 건의 등록 · 수정한 사람 이름(row_actor_names, 2026-12-08) — 상세 화면이 본문과 동시에 부른다. 이름은 actor_names 와 같은
-- 기준(어느 메뉴든 «이력조회»)에 그 글 메뉴의 «조회» 권한이 있을 때만. `pnpm db:test`. 끝에서 되돌린다.
begin;
select * from no_plan();

-- 준비(postgres = 사람 없는 변경): w 주보 조회 + 이력조회 · r 주보 조회만 · o 다른 메뉴 조회 + 이력조회
insert into auth.users (id, email) values
  ('00000000-0000-7000-8000-00000000e001', 'ran-w@test.local'),
  ('00000000-0000-7000-8000-00000000e002', 'ran-r@test.local'),
  ('00000000-0000-7000-8000-00000000e003', 'ran-o@test.local');
update public.profiles set name = '작성자' where id = '00000000-0000-7000-8000-00000000e001';
insert into public.groups (id, name) values
  ('00000000-0000-7000-8000-00000000e101', 'ran-w'),
  ('00000000-0000-7000-8000-00000000e102', 'ran-r'),
  ('00000000-0000-7000-8000-00000000e103', 'ran-o');
insert into public.group_permissions (group_id, menu_id, action)
select g, m.id, a::public.permission_action
  from (values
    ('00000000-0000-7000-8000-00000000e101'::uuid, 'bulletin', 'READ'),
    ('00000000-0000-7000-8000-00000000e101'::uuid, 'bulletin', 'HISTORY'),
    ('00000000-0000-7000-8000-00000000e101'::uuid, 'location', 'READ'),
    ('00000000-0000-7000-8000-00000000e101'::uuid, 'departments', 'READ'),
    ('00000000-0000-7000-8000-00000000e101'::uuid, 'pastors', 'READ'),
    ('00000000-0000-7000-8000-00000000e101'::uuid, 'newcomers', 'READ'),
    ('00000000-0000-7000-8000-00000000e101'::uuid, 'announcements', 'READ'),
    ('00000000-0000-7000-8000-00000000e102'::uuid, 'bulletin', 'READ'),
    ('00000000-0000-7000-8000-00000000e103'::uuid, 'album', 'READ'),
    ('00000000-0000-7000-8000-00000000e103'::uuid, 'album', 'HISTORY')
  ) as v (g, k, a)
  join public.menus m on m.area = 'ADMIN' and m.key = v.k;
insert into public.user_groups (user_id, group_id) values
  ('00000000-0000-7000-8000-00000000e001', '00000000-0000-7000-8000-00000000e101'),
  ('00000000-0000-7000-8000-00000000e002', '00000000-0000-7000-8000-00000000e102'),
  ('00000000-0000-7000-8000-00000000e003', '00000000-0000-7000-8000-00000000e103');

-- w 가 주보를 만들고 찾아오시는 길을 고친다(stamp 트리거가 created_by · updated_by 를 채운다)
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e001","role":"authenticated"}', true);
insert into public.file_lists (id, menu_id)
select '00000000-0000-7000-8000-00000000e201', m.id from public.menus m where m.area = 'ADMIN' and m.key = 'bulletin';
insert into public.bulletins (id, date, pages_list_id) values
  ('00000000-0000-7000-8000-00000000e301', '2026-12-06', '00000000-0000-7000-8000-00000000e201');
update public.church_location set phone = '02-0000-0000';
update public.pastors set headline = '고침' where role = 'LEAD';
-- 부서 · 주일광고 · 성복의 뜰도 w 가 만든다(작성자 칸은 stamp 트리거가 로그인한 사람으로 채운다), 새가족은 처리한 사람 칸을 직접
insert into public.file_lists (id, menu_id)
select '00000000-0000-7000-8000-00000000e202', m.id from public.menus m where m.area = 'ADMIN' and m.key = 'departments';
insert into public.departments (slug, ages, tagline, intro, photos_list_id, created_by)
values ('INFANT', '0~2세', '한 줄', '소개', '00000000-0000-7000-8000-00000000e202', '00000000-0000-7000-8000-00000000e001')
on conflict (slug) do nothing;
update public.departments set tagline = '한 줄 고침' where slug = 'INFANT';
insert into public.newcomers (id, intent, name, phone, consent_at, consent_version, handled_by)
values ('00000000-0000-7000-8000-00000000e401', 'REGISTER', '방문', '010-0000-0000', now(), 'v1',
        '00000000-0000-7000-8000-00000000e001');
insert into public.news_videos (id, feed, title, category_id, date, created_by)
select '00000000-0000-7000-8000-00000000e501', 'ANNOUNCEMENTS', '광고', c.id, '2026-12-06', '00000000-0000-7000-8000-00000000e001'
  from public.categories c where c.group_key = 'ANNOUNCEMENTS_CATEGORY' order by c.sort limit 1;
insert into public.news_videos (id, feed, title, category_id, date, created_by)
select '00000000-0000-7000-8000-00000000e502', 'GARDEN', '뜰', c.id, '2026-12-06', '00000000-0000-7000-8000-00000000e001'
  from public.categories c where c.group_key = 'GARDEN_CATEGORY' order by c.sort limit 1;
select set_config('request.jwt.claims', '', true);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e001","role":"authenticated"}', true);
select results_eq(
  $$select name from public.row_actor_names('bulletins', '00000000-0000-7000-8000-00000000e301')$$,
  $$values ('작성자')$$,
  'row_actor_names: 조회 + 이력조회 권한이면 그 글의 사람 이름(등록 = 수정 한 사람이면 한 줄)'
);
select results_eq(
  $$select name from public.row_actor_names('church_location')$$,
  $$values ('작성자')$$,
  'row_actor_names: 한 줄뿐인 설정은 키 없이'
);
select results_eq(
  $$select name from public.row_actor_names('pastors', 'LEAD')$$,
  $$values ('작성자')$$,
  'row_actor_names: 목사는 role 로 찾는다'
);
select results_eq(
  $$select name from public.row_actor_names('departments', 'INFANT')$$,
  $$values ('작성자')$$,
  'row_actor_names: 부서는 slug(대문자 enum 값)로 찾는다'
);
select results_eq(
  $$select name from public.row_actor_names('newcomers', '00000000-0000-7000-8000-00000000e401')$$,
  $$values ('작성자')$$,
  'row_actor_names: 새가족은 처리한 사람(handled_by)'
);
select results_eq(
  $$select name from public.row_actor_names('news_videos', '00000000-0000-7000-8000-00000000e501')$$,
  $$values ('작성자')$$,
  'row_actor_names: 주일광고는 그 글의 feed 메뉴(«주일광고») 조회 권한으로'
);
select is(
  (select count(*)::int from public.row_actor_names('news_videos', '00000000-0000-7000-8000-00000000e502')),
  0,
  'row_actor_names: 성복의 뜰 조회 권한이 없으면 그 feed 의 글은 빈 결과(주일광고 권한만으로는 못 묻는다)'
);
select is(
  (select count(*)::int from public.row_actor_names('bulletins', 'not-a-uuid')),
  0,
  'row_actor_names: id 모양이 아니면 빈 결과(오류를 내지 않는다)'
);
select is(
  (select count(*)::int from public.row_actor_names('audit_log', null)),
  0,
  'row_actor_names: 목록에 없는 표는 빈 결과'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e002","role":"authenticated"}', true);
select is(
  (select count(*)::int from public.row_actor_names('bulletins', '00000000-0000-7000-8000-00000000e301')),
  0,
  'row_actor_names: 어느 메뉴에도 이력조회가 없으면 이름을 주지 않는다(actor_names 와 같은 기준)'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e003","role":"authenticated"}', true);
select is(
  (select count(*)::int from public.row_actor_names('bulletins', '00000000-0000-7000-8000-00000000e301')),
  0,
  'row_actor_names: 그 글 메뉴의 조회 권한이 없으면 빈 결과(읽을 수 없는 글의 사람을 묻지 못한다)'
);
reset role;

select ok(
  not has_function_privilege('anon', 'public.row_actor_names(text, text)', 'execute'),
  'row_actor_names: 방문자는 부를 수 없다'
);

-- 목록의 모든 표를 한 번씩 — 칸 이름이 바뀌면 동적 SQL 이 오류를 내고 화면은 이름만 조용히 잃는다(여기서 잡는다)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e001","role":"authenticated"}', true);
select lives_ok(format($$select * from public.row_actor_names(%L, %L)$$, t, k), 'row_actor_names: ' || t || ' 표를 읽는다')
  from (values
    ('bulletins', '00000000-0000-7000-8000-00000000e301'), ('albums', '00000000-0000-7000-8000-00000000e301'),
    ('resources', '00000000-0000-7000-8000-00000000e301'), ('news_videos', '00000000-0000-7000-8000-00000000e501'),
    ('home_hero', '00000000-0000-7000-8000-00000000e301'), ('groups', '00000000-0000-7000-8000-00000000e301'),
    ('profiles', '00000000-0000-7000-8000-00000000e001'), ('newcomers', '00000000-0000-7000-8000-00000000e401'),
    ('departments', 'INFANT'), ('pastors', 'LEAD'), ('site_brand', null), ('home_page', null),
    ('newcomer_guide', null), ('church_location', null), ('staff_page', null), ('training_page', null)
  ) as v (t, k);
select results_eq(
  $$select name from public.row_actor_names('bulletins', upper('00000000-0000-7000-8000-00000000e301'))$$,
  $$values ('작성자')$$,
  'row_actor_names: 대문자 id 도 같은 글'
);
reset role;

select * from finish();
rollback;
