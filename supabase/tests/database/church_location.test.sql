-- 찾아오시는 길(church_location, 2026-12-07) — 한 줄뿐, 방문자는 읽기만, «찾아오시는 길» 수정 권한이 있어야 고친다.
-- 처음 그룹 «교역자» 는 고친다. 운영 첫 적용(그룹은 이미 있고 줄은 아직 없음)의 권한 문도 흉내 낸다. `pnpm db:test`. 끝에서 되돌린다.
begin;
select * from no_plan();

select is((select count(*)::int from public.church_location), 1, 'reference.sql 이 한 줄을 만든다');
select is(
  (select phone_hours from public.church_location),
  E'평일 09:00 – 18:00\n주일 종일 응대',
  '처음 값은 코드에 있던 그대로(여러 줄은 줄바꿈)'
);
select throws_ok(
  $$insert into public.church_location (singleton) values (true)$$,
  '23505', null, '두 번째 줄은 만들 수 없다(singleton)'
);
select throws_ok($$update public.church_location set address = ' '$$, '23514', null, '주소는 비울 수 없다');
select throws_ok($$update public.church_location set phone = '전화 없음'$$, '23514', null, '전화는 숫자 · 기호만');
select throws_ok($$update public.church_location set email = 'mail'$$, '23514', null, '이메일 모양');
select is((select fax from public.church_location), '02-2246-7780', '팩스 처음 값(예전 홈페이지 «찾아오시는 길»)');
select throws_ok($$update public.church_location set fax = '팩스 없음'$$, '23514', null, '팩스는 숫자 · 기호만');
select lives_ok(
  $$update public.church_location set email = null, parking = null, fax = null$$,
  '이메일 · 주차 · 팩스는 비울 수 있다'
);

select ok(
  exists (
    select 1 from public.group_permissions gp
      join public.groups g on g.id = gp.group_id and g.key = 'pastors'
      join public.menus m on m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'location'
     where gp.action = 'UPDATE'
  ),
  '«교역자» 는 찾아오시는 길을 고친다'
);

-- 방문자: 읽기만
set local role anon;
select is((select count(*)::int from public.church_location), 1, '방문자도 읽는다(공개 페이지 · 꼬리말)');
select throws_ok($$update public.church_location set phone = '02-000-0000'$$, '42501', null, '방문자는 못 고친다');
reset role;

-- 계정: e 수정 · r 조회만
insert into auth.users (id, email) values
  ('00000000-0000-7000-8000-00000000e011', 'le@test.local'),
  ('00000000-0000-7000-8000-00000000e012', 'lr@test.local');
insert into public.groups (id, name) values
  ('00000000-0000-7000-8000-00000000e101', 'location-edit'),
  ('00000000-0000-7000-8000-00000000e102', 'location-read');
insert into public.group_permissions (group_id, menu_id, action)
select v.g, m.id, v.a::public.permission_action
  from (values
    ('00000000-0000-7000-8000-00000000e101'::uuid, 'READ'),
    ('00000000-0000-7000-8000-00000000e101'::uuid, 'UPDATE'),
    ('00000000-0000-7000-8000-00000000e102'::uuid, 'READ')
  ) as v(g, a)
  join public.menus m on m.area = 'ADMIN' and m.key = 'location';
insert into public.user_groups (user_id, group_id) values
  ('00000000-0000-7000-8000-00000000e011', '00000000-0000-7000-8000-00000000e101'),
  ('00000000-0000-7000-8000-00000000e012', '00000000-0000-7000-8000-00000000e102');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e012","role":"authenticated"}', true);
update public.church_location set phone = '02-000-0000';
reset role;
select is((select phone from public.church_location), '02-2245-5840', '조회만이면 고쳐지지 않는다(RLS — 0줄)');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e011","role":"authenticated"}', true);
update public.church_location set phone = '02-000-0000';
-- 저장은 늘 모든 칸을 함께 보낸다(saveChurchLocation) — 칸 하나라도 GRANT 에서 빠지면 저장 전체가 42501 로 막힌다
select lives_ok(
  $$update public.church_location set address = address, address_detail = address_detail, phone = phone,
      phone_hours = phone_hours, fax = '02-000-0001', email = email, parking = parking, transit = transit$$,
  '수정 권한이면 저장하는 칸을 모두 고칠 수 있다(팩스 포함)'
);
select is((select fax from public.church_location), '02-000-0001', '관리자 화면이 팩스를 읽는다(로그인한 사람)');
select throws_ok($$update public.church_location set created_by = null$$, '42501', null, '기록 칸은 고칠 수 없다(칸 단위 GRANT)');
reset role;
select is((select phone from public.church_location), '02-000-0000', '«찾아오시는 길» 수정 권한이면 고친다');
select ok(
  exists (select 1 from public.audit_log where table_name = 'church_location' and action = 'UPDATE'),
  '고친 내용은 칸 단위 이력에 남는다'
);

-- 운영 첫 적용 — «교역자» 는 이미 있고 줄은 아직 없다. reference.sql 의 권한 문과 같은 문(문을 고치면 여기도)
select set_config('request.jwt.claims', '', true);
delete from public.group_permissions gp using public.menus m
 where m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'location';
delete from public.church_location;
prepare grant_location as
insert into public.group_permissions (group_id, menu_id, action)
select g.id, m.id, a.action
  from public.groups g
  join public.menus m on m.area = 'ADMIN' and m.key = 'location'
  cross join lateral unnest(m.actions) as a (action)
 where g.key = 'pastors'
   and not exists (select 1 from public.church_location)
on conflict do nothing;
execute grant_location;
select is(
  (select count(*)::int from public.group_permissions gp
     join public.groups g on g.id = gp.group_id and g.key = 'pastors'
     join public.menus m on m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'location'),
  3,
  '처음 적용 — «교역자» 가 조회 · 수정 · 이력을 받는다'
);
insert into public.church_location (singleton) values (true);
delete from public.group_permissions gp using public.menus m
 where m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'location';
execute grant_location;
select is(
  (select count(*)::int from public.group_permissions gp
     join public.menus m on m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'location'),
  0,
  '줄이 있으면 다시 돌려도 주지 않는다(화면에서 뺀 권한을 되살리지 않는다)'
);

select * from finish();
rollback;
