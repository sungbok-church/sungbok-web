-- 연혁(history_page), 2026-12-17 — 한 줄, 방문자는 읽기만, «연혁» 수정 권한이 있어야 고친다. 사진 묶음은 «연혁» 메뉴의 묶음만.
-- «교역자» 는 고친다(운영 첫 적용 경로 포함). `pnpm db:test`. 끝에서 되돌린다.
begin;
select * from no_plan();

select is((select jsonb_array_length(pages) from public.history_page), 7, '연혁 쪽 일곱(벽 사진 여섯 장 + 2024 · 2025)');
select is((select pages -> 0 ->> 'legacy' from public.history_page), 'wall-1', '처음 사진은 레포 사진 이름(legacy)');
select is((select pages -> 3 ->> 'era' from public.history_page), '2001 — 2025', '쪽마다 시대(벽 사진 위의 구분)');
select is((select pages -> 0 -> 'years' -> 0 ->> 'year' from public.history_page), '1979', '첫 해는 1979(창립)');
select throws_ok($$insert into public.history_page (pages) values ('[{}]')$$, '23505', null, '연혁은 한 줄');
select throws_ok($$update public.history_page set pages = '{}'$$, '23514', null, '쪽은 줄 목록(배열)');
select throws_ok($$update public.history_page set pages = '[]'$$, '23514', null, '쪽은 하나 이상');

insert into public.file_lists (id, menu_id)
select '00000000-0000-7000-8000-00000000b701', id from public.menus where area = 'ADMIN' and key = 'staff';
select throws_ok(
  $$update public.history_page set photos_list_id = '00000000-0000-7000-8000-00000000b701'$$,
  '23514', null, '다른 메뉴의 묶음은 사진 묶음에 붙일 수 없다'
);
insert into public.file_lists (id, menu_id)
select '00000000-0000-7000-8000-00000000b702', id from public.menus where area = 'ADMIN' and key = 'history';
select lives_ok(
  $$update public.history_page set photos_list_id = '00000000-0000-7000-8000-00000000b702'$$,
  '«연혁» 의 묶음은 붙인다'
);
select ok(
  exists (select 1 from private.file_list_owners where list_id = '00000000-0000-7000-8000-00000000b702'),
  '사진 묶음은 주인이 있다(예약 작업이 지우지 않는다)'
);

select ok(
  (select count(*) = 1 from public.group_permissions gp
     join public.groups g on g.id = gp.group_id and g.key = 'pastors'
     join public.menus m on m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'history'
    where gp.action = 'UPDATE'),
  '«교역자» 는 연혁을 고친다'
);

set local role anon;
select is((select count(*)::int from public.history_page), 1, '방문자도 읽는다');
select throws_ok($$update public.history_page set pages = pages$$, '42501', null, '방문자는 못 고친다');
reset role;

insert into auth.users (id, email) values ('00000000-0000-7000-8000-00000000b711', 'hi@test.local');
insert into public.groups (id, name) values ('00000000-0000-7000-8000-00000000b721', 'history-edit');
insert into public.group_permissions (group_id, menu_id, action)
select '00000000-0000-7000-8000-00000000b721', m.id, v.a::public.permission_action
  from (values ('READ'), ('UPDATE')) as v(a)
  join public.menus m on m.area = 'ADMIN' and m.key = 'staff';
insert into public.user_groups (user_id, group_id)
values ('00000000-0000-7000-8000-00000000b711', '00000000-0000-7000-8000-00000000b721');

-- 다른 메뉴(섬기는 이들) 권한만으로는 연혁이 고쳐지지 않는다
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000b711","role":"authenticated"}', true);
update public.history_page set pages = '[{"photo": null, "legacy": null, "alt": "", "years": []}]';
reset role;
select is((select jsonb_array_length(pages) from public.history_page), 7, '연혁 권한이 없으면 고쳐지지 않는다(RLS — 0줄)');

select set_config('request.jwt.claims', '', true);
insert into public.group_permissions (group_id, menu_id, action)
select '00000000-0000-7000-8000-00000000b721', m.id, 'UPDATE'
  from public.menus m where m.area = 'ADMIN' and m.key = 'history';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000b711","role":"authenticated"}', true);
update public.history_page set pages = '[{"photo": null, "legacy": null, "alt": "", "years": []}]';
reset role;
select is((select jsonb_array_length(pages) from public.history_page), 1, '«연혁» 수정 권한이면 고친다');
select ok(
  exists (select 1 from public.audit_log where table_name = 'history_page' and action = 'UPDATE'),
  '고친 내용은 칸 단위 이력에 남는다'
);

-- 운영 첫 적용 — «교역자» 는 이미 있고 줄은 아직 없다. reference.sql 의 권한 문과 같은 문(문을 고치면 여기도)
select set_config('request.jwt.claims', '', true);
delete from public.group_permissions gp using public.menus m
 where m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'history';
delete from public.history_page;
prepare grant_history as
insert into public.group_permissions (group_id, menu_id, action)
select g.id, m.id, a.action
  from public.groups g
  join public.menus m on m.area = 'ADMIN' and m.key = 'history'
  cross join lateral unnest(m.actions) as a (action)
 where g.key = 'pastors'
   and not exists (select 1 from public.history_page)
on conflict do nothing;
execute grant_history;
select is(
  (select count(*)::int from public.group_permissions gp
     join public.groups g on g.id = gp.group_id and g.key = 'pastors'
     join public.menus m on m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'history'),
  3,
  '처음 적용 — «교역자» 가 연혁 조회 · 수정 · 이력을 받는다'
);

select * from finish();
rollback;
