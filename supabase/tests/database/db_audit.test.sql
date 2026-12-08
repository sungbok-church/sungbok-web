-- 2026-12-08 DB 점검에서 고친 것 — 권한 목록을 한 쿼리로(my_permissions = user_has_permission), 홈페이지 대메뉴 이름 합계(28자)를
-- DB 가 차례로 본다, 섬기는 이들의 직분을 공통코드 id 로(직분 통일 · 쓰인 직분은 지우지 못한다), 변경 이력 2년(purge_expired),
-- 영상 분류마다 영상 수(youtube_video_counts). `pnpm db:test`. 로그인은 request.jwt.claims 의 sub 로 흉내 낸다. 끝에서 되돌린다.
begin;
select * from no_plan();

-- 준비(postgres = 사람 없는 변경)
-- 계정: a 전체 관리 · p «교역자» · m 그룹 둘(켜진 그룹 + 꺼진 그룹) · x 꺼진 계정
insert into auth.users (id, email) values
  ('00000000-0000-7000-8000-00000000d001', 'au-a@test.local'),
  ('00000000-0000-7000-8000-00000000d002', 'au-p@test.local'),
  ('00000000-0000-7000-8000-00000000d003', 'au-m@test.local'),
  ('00000000-0000-7000-8000-00000000d004', 'au-x@test.local');
insert into public.groups (id, name, is_active) values
  ('00000000-0000-7000-8000-00000000d101', 'au-on', true),
  ('00000000-0000-7000-8000-00000000d102', 'au-off', false);
insert into public.group_permissions (group_id, menu_id, action)
select g, m.id, a::public.permission_action
  from (values
    ('00000000-0000-7000-8000-00000000d101'::uuid, 'bulletin', 'READ'),
    ('00000000-0000-7000-8000-00000000d101'::uuid, 'bulletin', 'UPDATE'),
    ('00000000-0000-7000-8000-00000000d101'::uuid, 'album', 'READ'),
    ('00000000-0000-7000-8000-00000000d102'::uuid, 'resources', 'READ')
  ) as v (g, k, a)
  join public.menus m on m.area = 'ADMIN' and m.key = v.k;
insert into public.user_groups (user_id, group_id) values
  ('00000000-0000-7000-8000-00000000d001', (select id from public.groups where key = 'admin')),
  ('00000000-0000-7000-8000-00000000d002', (select id from public.groups where key = 'pastors')),
  ('00000000-0000-7000-8000-00000000d003', '00000000-0000-7000-8000-00000000d101'),
  ('00000000-0000-7000-8000-00000000d003', '00000000-0000-7000-8000-00000000d102'),
  ('00000000-0000-7000-8000-00000000d004', (select id from public.groups where key = 'pastors'));
update public.profiles set is_active = false where id = '00000000-0000-7000-8000-00000000d004';
-- 꺼진 메뉴의 권한은 잔다
update public.menus set is_active = false where area = 'ADMIN' and key = 'album';

-- ----------------------------------------------------------------------------
-- my_permissions — 한 쿼리로 바꿔도 판정 함수(user_has_permission)와 같다
-- ----------------------------------------------------------------------------
create temp table au_users (id uuid) on commit drop;
insert into au_users values
  ('00000000-0000-7000-8000-00000000d001'), ('00000000-0000-7000-8000-00000000d002'),
  ('00000000-0000-7000-8000-00000000d003'), ('00000000-0000-7000-8000-00000000d004');
create temp table au_diff (id uuid, menu_key text, action public.permission_action) on commit drop;
do $$
declare
  u uuid;
begin
  for u in select id from au_users loop
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
    insert into au_diff
    select u, x.* from (
      (select menu_key, action from public.my_permissions()
       except
       select m.key, a.action from public.menus m cross join lateral unnest(m.actions) as a (action)
        where m.area = 'ADMIN' and private.user_has_permission(u, m.key, a.action))
      union all
      (select m.key, a.action from public.menus m cross join lateral unnest(m.actions) as a (action)
        where m.area = 'ADMIN' and private.user_has_permission(u, m.key, a.action)
       except
       select menu_key, action from public.my_permissions())
    ) x;
  end loop;
  perform set_config('request.jwt.claims', '', true);
end
$$;
select is((select count(*)::int from au_diff), 0, 'my_permissions: 네 계정 모두 판정 함수와 같은 목록');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000d003","role":"authenticated"}', true);
select results_eq(
  $$select menu_key || ':' || action from public.my_permissions() order by 1$$,
  $$values ('bulletin:READ'), ('bulletin:UPDATE')$$,
  'my_permissions: 꺼진 그룹 · 꺼진 메뉴의 권한은 빠진다'
);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000d004","role":"authenticated"}', true);
select is((select count(*)::int from public.my_permissions()), 0, 'my_permissions: 꺼진 계정은 아무 권한도 없다');
select set_config('request.jwt.claims', '', true);

-- ----------------------------------------------------------------------------
-- 홈페이지 대메뉴 이름 합계 — 켜진 것을 합쳐 28자(늘리는 저장만 막는다)
-- ----------------------------------------------------------------------------
update public.menus set label = null where area = 'SITE' and parent_id is null;
select ok(
  (select count(*) from public.menus where area = 'SITE' and parent_id is null and is_active) >= 4,
  '준비: 켜진 대메뉴가 넷 이상(여덟 자씩이면 28자를 넘는다)'
);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000d001","role":"authenticated"}', true);
select throws_ok(
  $$update public.menus set label = '가나다라마바사아' where area = 'SITE' and parent_id is null and is_active$$,
  '23514',
  null,
  '대메뉴 이름 합계가 28자를 넘게 늘리면 막는다'
);
reset role;
select set_config('request.jwt.claims', '', true);
-- 이미 넘은 상태(사람 없는 변경으로 만든다)
update public.menus set label = '가나다라마바사아' where area = 'SITE' and parent_id is null and is_active;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000d001","role":"authenticated"}', true);
select lives_ok(
  $$update public.menus set label = '가' where id = (
      select id from public.menus where area = 'SITE' and parent_id is null and is_active order by sort limit 1)$$,
  '이미 넘은 상태에서도 줄이는 저장은 된다'
);
reset role;
select set_config('request.jwt.claims', '', true);

-- ----------------------------------------------------------------------------
-- 직분 통일 — 섬기는 이들 명단은 공통코드 STAFF_ROLE 의 id(role_id)
-- ----------------------------------------------------------------------------
select ok(
  not exists (select 1 from public.staff_page s, jsonb_array_elements(s.members) m where not m ? 'role_id' or m ? 'role')
    and not exists (
      select 1 from public.staff_page s, jsonb_array_elements(s.members) m
       where not exists (select 1 from public.codes c where c.group_key = 'STAFF_ROLE' and c.id::text = m ->> 'role_id')
    )
    and (select jsonb_array_length(members) from public.staff_page) = 17,
  'reference.sql: 처음 명단 17명 모두 직분이 공통코드 id(role_id) 하나다(옛 글자 role 은 없다)'
);
select results_eq(
  $$select c.code, count(*)::int from public.staff_page s, jsonb_array_elements(s.members) m
      join public.codes c on c.id::text = m ->> 'role_id' group by c.code order by c.code$$,
  $$values ('COORDINATOR', 8), ('EVANGELIST', 2), ('PASTOR', 7)$$,
  'reference.sql: 옛 직분 글자가 같은 코드로 옮겨졌다'
);
-- 옛 글자(role)만 있는 줄 + role_id 가 있는 줄이 섞여도 — 옛 줄은 role_id 로 바꾸고, 있는 role_id 는 지키고, role 은 모두 지운다
update public.staff_page
   set members = jsonb_build_array(
     jsonb_build_object('role', 'EVANGELIST', 'name', '옛 줄'),
     jsonb_build_object('role', 'EVANGELIST',
                        'role_id', (select id from public.codes where group_key = 'STAFF_ROLE' and code = 'PASTOR'), 'name', '둘 다'));
update public.staff_page s
   set members = (
     select coalesce(jsonb_agg(
              (x.m - 'role') || jsonb_build_object('role_id', coalesce(x.m ->> 'role_id', c.id::text))
              order by x.o), '[]'::jsonb)
       from jsonb_array_elements(s.members) with ordinality as x (m, o)
       left join public.codes c on c.group_key = 'STAFF_ROLE' and c.code = x.m ->> 'role'
   )
 where exists (select 1 from jsonb_array_elements(s.members) m where m ? 'role')
   and not exists (
     select 1 from jsonb_array_elements(s.members) m
      where not m ? 'role_id'
        and not exists (select 1 from public.codes c where c.group_key = 'STAFF_ROLE' and c.code = m ->> 'role')
   );
select results_eq(
  $$select x.m ->> 'name', c.code, x.m ? 'role' from public.staff_page s, jsonb_array_elements(s.members) with ordinality as x (m, o)
      join public.codes c on c.id::text = x.m ->> 'role_id' order by x.o$$,
  $$values ('옛 줄', 'EVANGELIST', false), ('둘 다', 'PASTOR', false)$$,
  'reference.sql 의 옮기기: 옛 줄은 role_id 로, 있는 role_id 는 그대로, 옛 글자 role 은 지운다'
);

-- 못 찾는 옛 직분이 하나라도 있으면 명단을 바꾸지 않는다(사람이 빠지지 않게)
update public.staff_page
   set members = jsonb_build_array(
     jsonb_build_object('role', 'ELDER', 'name', '모르는 직분'),
     jsonb_build_object('role', 'PASTOR', 'name', '아는 직분'));
update public.staff_page s
   set members = (
     select coalesce(jsonb_agg(
              (x.m - 'role') || jsonb_build_object('role_id', coalesce(x.m ->> 'role_id', c.id::text))
              order by x.o), '[]'::jsonb)
       from jsonb_array_elements(s.members) with ordinality as x (m, o)
       left join public.codes c on c.group_key = 'STAFF_ROLE' and c.code = x.m ->> 'role'
   )
 where exists (select 1 from jsonb_array_elements(s.members) m where m ? 'role')
   and not exists (
     select 1 from jsonb_array_elements(s.members) m
      where not m ? 'role_id'
        and not exists (select 1 from public.codes c where c.group_key = 'STAFF_ROLE' and c.code = m ->> 'role')
   );
select is(
  (select members from public.staff_page),
  jsonb_build_array(jsonb_build_object('role', 'ELDER', 'name', '모르는 직분'), jsonb_build_object('role', 'PASTOR', 'name', '아는 직분')),
  'reference.sql 의 옮기기: 못 찾는 옛 직분이 있으면 명단을 그대로 둔다(사람이 빠지지 않게)'
);

-- 사람이 만든 직분(쓰인 적 없으면 지울 수 있다)
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000d001","role":"authenticated"}', true);
insert into public.codes (id, group_key, code, label, sort)
values ('00000000-0000-7000-8000-00000000d201', 'STAFF_ROLE', 'ELDER', '장로', 40);
select set_config('request.jwt.claims', '', true);
select ok(not private.in_use('codes', '00000000-0000-7000-8000-00000000d201'), '쓰인 적 없는 직분은 지울 수 있다');
update public.staff_page
   set members = members || jsonb_build_array(jsonb_build_object(
     'role_id', '00000000-0000-7000-8000-00000000d201', 'name', '홍길동', 'duties', '[]'::jsonb, 'photo', null, 'legacy', null));
select ok(private.in_use('codes', '00000000-0000-7000-8000-00000000d201'), '섬기는 이들 명단이 쓰는 직분은 지우지 못한다');
update public.staff_page set members = members - (jsonb_array_length(members) - 1);
select ok(private.in_use('codes', '00000000-0000-7000-8000-00000000d201'), '명단에서 빠져도 쓴 적이 있으면(이력) 지우지 못한다');

-- ----------------------------------------------------------------------------
-- 변경 이력 2년(ADR 0036)
-- ----------------------------------------------------------------------------
insert into public.audit_log (table_name, row_id, action, actor_id, at, changes) values
  ('bulletins', '00000000-0000-7000-8000-00000000d301', 'UPDATE', null, now() - interval '2 years 1 day', '{"au": "old"}'),
  ('bulletins', '00000000-0000-7000-8000-00000000d302', 'UPDATE', null, now() - interval '1 year', '{"au": "keep"}');
select ok((public.purge_expired() ->> 'audit_log')::int >= 1, 'purge_expired: 지운 이력 수를 알린다');
select results_eq(
  $$select changes ->> 'au' from public.audit_log where changes ? 'au'$$,
  $$values ('keep')$$,
  'purge_expired: 2년이 지난 이력만 지운다'
);

-- ----------------------------------------------------------------------------
-- 영상 분류마다 받아 둔 영상 수
-- ----------------------------------------------------------------------------
insert into public.youtube_videos (page, video_id, position, title, thumbnail, poster) values
  ('au-one', 'aaaaaaaaaaa', 0, 'a', 't', 'p'),
  ('au-one', 'bbbbbbbbbbb', 1, 'b', 't', 'p'),
  ('au-two', 'ccccccccccc', 0, 'c', 't', 'p');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000d001","role":"authenticated"}', true);
select results_eq(
  $$select page, videos::int from public.youtube_video_counts('{au-one,au-two,au-none}') order by page$$,
  $$values ('au-one', 2), ('au-two', 1)$$,
  'youtube_video_counts: 분류마다 영상 수(없는 분류는 줄이 없다)'
);
reset role;

select * from finish();
rollback;
