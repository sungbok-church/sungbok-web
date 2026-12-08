-- 원로 · 담임목사(pastors, 2026-12-07) — 두 줄 고정, 방문자는 읽기만, «원로 · 담임목사» 수정 권한이 있어야 고친다. 사진 · 서명 묶음은
-- 그 메뉴(pastors)의 묶음만. 처음 그룹 «교역자»(그룹 key 도 pastors — 메뉴 key 와 다른 표)는 고친다. `pnpm db:test`. 끝에서 되돌린다.
begin;
select * from no_plan();

select results_eq(
  $$select role::text, name from public.pastors order by role::text$$,
  $$values ('EMERITUS', '이태희'), ('LEAD', '이요셉')$$,
  'reference.sql 이 두 줄을 만든다(코드에 있던 이름)'
);
select ok(
  (select greeting like E'%진정한 자유를 누립니다.\n\n전도와 선교를%' from public.pastors where role = 'LEAD'),
  '인사말은 빈 줄이 문단'
);
select throws_ok(
  $$insert into public.pastors (role, name, salutation, headline, greeting) values ('LEAD', 'x', 'x', 'x', 'x')$$,
  '23505', null, '같은 직분은 하나뿐'
);
select throws_ok(
  $$insert into public.pastors (role, name, salutation, headline, greeting) values ('ASSOCIATE', 'x', 'x', 'x', 'x')$$,
  '22P02', null, '직분은 담임 · 원로만'
);
select throws_ok($$update public.pastors set greeting = ' '$$, '23514', null, '인사말은 비울 수 없다');

insert into public.file_lists (id, menu_id)
select '00000000-0000-7000-8000-00000000f001', id from public.menus where area = 'ADMIN' and key = 'home';
select throws_ok(
  $$update public.pastors set photo_list_id = '00000000-0000-7000-8000-00000000f001' where role = 'LEAD'$$,
  '23514', null, '다른 메뉴의 묶음은 사진에 붙일 수 없다'
);
insert into public.file_lists (id, menu_id)
select '00000000-0000-7000-8000-00000000f002', id from public.menus where area = 'ADMIN' and key = 'pastors';
select lives_ok(
  $$update public.pastors set sign_list_id = '00000000-0000-7000-8000-00000000f002' where role = 'LEAD'$$,
  '«원로 · 담임목사» 의 묶음은 서명에 붙인다'
);
select ok(
  exists (select 1 from private.file_list_owners where list_id = '00000000-0000-7000-8000-00000000f002'),
  '서명 묶음은 주인이 있다(예약 작업이 지우지 않는다)'
);
select ok(
  exists (
    select 1 from public.group_permissions gp
      join public.groups g on g.id = gp.group_id and g.key = 'pastors'
      join public.menus m on m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'pastors'
     where gp.action = 'UPDATE'
  ),
  '«교역자» 는 원로 · 담임목사를 고친다'
);

set local role anon;
select is((select count(*)::int from public.pastors), 2, '방문자도 읽는다');
select throws_ok($$update public.pastors set name = 'x'$$, '42501', null, '방문자는 못 고친다');
reset role;

insert into auth.users (id, email) values ('00000000-0000-7000-8000-00000000f011', 'pe@test.local');
insert into public.groups (id, name) values ('00000000-0000-7000-8000-00000000f101', 'pastor-edit');
insert into public.group_permissions (group_id, menu_id, action)
select '00000000-0000-7000-8000-00000000f101', m.id, v.a::public.permission_action
  from (values ('READ'), ('UPDATE')) as v(a)
  join public.menus m on m.area = 'ADMIN' and m.key = 'pastors';
insert into public.user_groups (user_id, group_id)
values ('00000000-0000-7000-8000-00000000f011', '00000000-0000-7000-8000-00000000f101');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000f011","role":"authenticated"}', true);
update public.pastors set headline = '환영합니다.' where role = 'LEAD';
select throws_ok($$update public.pastors set role = 'EMERITUS'$$, '42501', null, '직분은 바꾸지 못한다(칸 단위 GRANT)');
reset role;
select is((select headline from public.pastors where role = 'LEAD'), '환영합니다.', '수정 권한이면 고친다');
select ok(
  exists (select 1 from public.audit_log where table_name = 'pastors' and action = 'UPDATE'),
  '고친 내용은 칸 단위 이력에 남는다'
);

-- 운영 첫 적용 — «교역자» 는 이미 있고 줄은 아직 없다. reference.sql 의 권한 문과 같은 문(문을 고치면 여기도)
select set_config('request.jwt.claims', '', true);
delete from public.group_permissions gp using public.menus m
 where m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'pastors';
delete from public.pastors;
prepare grant_pastors as
insert into public.group_permissions (group_id, menu_id, action)
select g.id, m.id, a.action
  from public.groups g
  join public.menus m on m.area = 'ADMIN' and m.key = 'pastors'
  cross join lateral unnest(m.actions) as a (action)
 where g.key = 'pastors'
   and not exists (select 1 from public.pastors)
on conflict do nothing;
execute grant_pastors;
select is(
  (select count(*)::int from public.group_permissions gp
     join public.groups g on g.id = gp.group_id and g.key = 'pastors'
     join public.menus m on m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'pastors'),
  3,
  '처음 적용 — «교역자» 가 조회 · 수정 · 이력을 받는다'
);
insert into public.pastors (role, name, salutation, headline, greeting) values ('LEAD', 'x', 'x', 'x', 'x');
delete from public.group_permissions gp using public.menus m
 where m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'pastors';
execute grant_pastors;
select is(
  (select count(*)::int from public.group_permissions gp
     join public.menus m on m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'pastors'),
  0,
  '줄이 있으면 다시 돌려도 주지 않는다'
);

select * from finish();
rollback;
