-- 섬기는 이들(staff_page) · 양육·훈련(training_page), 2026-12-07 — 한 줄씩, 방문자는 읽기만, 그 메뉴의 수정 권한이 있어야 고친다.
-- 사진 묶음은 «섬기는 이들» 메뉴의 묶음만. «교역자» 는 둘 다 고친다(운영 첫 적용 경로 포함). `pnpm db:test`. 끝에서 되돌린다.
begin;
select * from no_plan();

select is((select jsonb_array_length(members) from public.staff_page), 17, '섬기는 이들 17명(코드에 있던 그대로)');
select is(
  (select members -> 0 ->> 'legacy' from public.staff_page),
  'lee-wonhyo',
  '처음 사진은 레포 사진 이름(legacy)'
);
select is((select jsonb_array_length(stages) from public.training_page), 3, '양육·훈련 코스 셋');
select throws_ok($$insert into public.staff_page (members) values ('[]')$$, '23505', null, '섬기는 이들은 한 줄');
select throws_ok($$update public.staff_page set members = '{}'$$, '23514', null, '명단은 줄 목록(배열)');
select throws_ok($$update public.training_page set stages = '[]'$$, '23514', null, '코스는 하나 이상');

insert into public.file_lists (id, menu_id)
select '00000000-0000-7000-8000-00000000a701', id from public.menus where area = 'ADMIN' and key = 'pastors';
select throws_ok(
  $$update public.staff_page set photos_list_id = '00000000-0000-7000-8000-00000000a701'$$,
  '23514', null, '다른 메뉴의 묶음은 사진 묶음에 붙일 수 없다'
);
insert into public.file_lists (id, menu_id)
select '00000000-0000-7000-8000-00000000a702', id from public.menus where area = 'ADMIN' and key = 'staff';
select lives_ok(
  $$update public.staff_page set photos_list_id = '00000000-0000-7000-8000-00000000a702'$$,
  '«섬기는 이들» 의 묶음은 붙인다'
);
select ok(
  exists (select 1 from private.file_list_owners where list_id = '00000000-0000-7000-8000-00000000a702'),
  '사진 묶음은 주인이 있다(예약 작업이 지우지 않는다)'
);

select ok(
  (select count(*) = 2 from public.group_permissions gp
     join public.groups g on g.id = gp.group_id and g.key = 'pastors'
     join public.menus m on m.id = gp.menu_id and m.area = 'ADMIN' and m.key in ('staff', 'training')
    where gp.action = 'UPDATE'),
  '«교역자» 는 섬기는 이들 · 양육·훈련을 고친다'
);

set local role anon;
select is((select count(*)::int from public.training_page), 1, '방문자도 읽는다');
select throws_ok($$update public.training_page set stages = stages$$, '42501', null, '방문자는 못 고친다');
reset role;

insert into auth.users (id, email) values ('00000000-0000-7000-8000-00000000a711', 'st@test.local');
insert into public.groups (id, name) values ('00000000-0000-7000-8000-00000000a721', 'staff-edit');
insert into public.group_permissions (group_id, menu_id, action)
select '00000000-0000-7000-8000-00000000a721', m.id, v.a::public.permission_action
  from (values ('READ'), ('UPDATE')) as v(a)
  join public.menus m on m.area = 'ADMIN' and m.key = 'staff';
insert into public.user_groups (user_id, group_id)
values ('00000000-0000-7000-8000-00000000a711', '00000000-0000-7000-8000-00000000a721');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000a711","role":"authenticated"}', true);
update public.staff_page set members = '[]';
update public.training_page set stages = '[{"title": "x", "courses": []}]';
reset role;
select is((select jsonb_array_length(members) from public.staff_page), 0, '«섬기는 이들» 수정 권한이면 명단을 고친다');
select is((select jsonb_array_length(stages) from public.training_page), 3, '양육·훈련 권한이 없으면 고쳐지지 않는다(RLS — 0줄)');
select ok(
  exists (select 1 from public.audit_log where table_name = 'staff_page' and action = 'UPDATE'),
  '고친 내용은 칸 단위 이력에 남는다'
);

-- 운영 첫 적용 — «교역자» 는 이미 있고 줄은 아직 없다. reference.sql 의 권한 문과 같은 문(문을 고치면 여기도)
select set_config('request.jwt.claims', '', true);
delete from public.group_permissions gp using public.menus m
 where m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'training';
delete from public.training_page;
prepare grant_training as
insert into public.group_permissions (group_id, menu_id, action)
select g.id, m.id, a.action
  from public.groups g
  join public.menus m on m.area = 'ADMIN' and m.key = 'training'
  cross join lateral unnest(m.actions) as a (action)
 where g.key = 'pastors'
   and not exists (select 1 from public.training_page)
on conflict do nothing;
execute grant_training;
select is(
  (select count(*)::int from public.group_permissions gp
     join public.groups g on g.id = gp.group_id and g.key = 'pastors'
     join public.menus m on m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'training'),
  3,
  '처음 적용 — «교역자» 가 양육·훈련 조회 · 수정 · 이력을 받는다'
);

select * from finish();
rollback;
