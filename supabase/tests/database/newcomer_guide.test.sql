-- 새가족 안내(newcomer_guide, 2026-12-07) — 한 줄뿐, 방문자는 읽기만, «새가족 › 안내» 수정 권한이 있어야 고친다. 배경 사진 묶음은
-- 그 메뉴(newcomer-guide)의 묶음만. 처음 그룹 «새가족 담당» · «교역자» 는 안내 권한을 갖는다(reference.sql). `pnpm db:test`. 끝에서 되돌린다.
begin;
select * from no_plan();

select is((select count(*)::int from public.newcomer_guide), 1, 'reference.sql 이 한 줄을 만든다');
select is((select jsonb_array_length(steps) from public.newcomer_guide), 6, '등록 절차 6단계(코드에 있던 그대로)');
select is((select jsonb_array_length(weeks) from public.newcomer_guide), 5, '새가족 과정 5주');
select throws_ok(
  $$insert into public.newcomer_guide (lead, steps, weeks) values ('a', '[{}]', '[{}]')$$,
  '23505',
  null,
  '두 번째 줄은 만들 수 없다(singleton)'
);
select throws_ok(
  $$update public.newcomer_guide set steps = '[]'$$,
  '23514',
  null,
  '등록 절차는 한 단계 이상'
);
select throws_ok(
  $$update public.newcomer_guide set weeks = '{"wk": "1주"}'$$,
  '23514',
  null,
  '새가족 과정은 줄 목록(배열)'
);
select throws_ok(
  $$update public.newcomer_guide set heading = '  '$$,
  '23514',
  null,
  '제목은 비울 수 없다'
);

-- 다른 메뉴의 묶음은 배경 사진에 붙일 수 없다
insert into public.file_lists (id, menu_id)
select '00000000-0000-7000-8000-00000000d001', id from public.menus where area = 'ADMIN' and key = 'home';
select throws_ok(
  $$update public.newcomer_guide set bg_list_id = '00000000-0000-7000-8000-00000000d001'$$,
  '23514',
  null,
  '홈 화면의 묶음은 배경 사진에 붙일 수 없다'
);
insert into public.file_lists (id, menu_id)
select '00000000-0000-7000-8000-00000000d002', id from public.menus where area = 'ADMIN' and key = 'newcomer-guide';
select lives_ok(
  $$update public.newcomer_guide set bg_list_id = '00000000-0000-7000-8000-00000000d002'$$,
  '«새가족 › 안내» 메뉴의 묶음은 붙인다'
);
select ok(
  exists (select 1 from private.file_list_owners where list_id = '00000000-0000-7000-8000-00000000d002'),
  '배경 사진 묶음은 주인이 있다(예약 작업이 지우지 않는다)'
);

-- 처음 그룹
select ok(
  exists (
    select 1 from public.group_permissions gp
      join public.groups g on g.id = gp.group_id and g.key = 'newcomer'
      join public.menus m on m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'newcomer-guide'
     where gp.action = 'UPDATE'
  ),
  '«새가족 담당» 은 안내를 고친다'
);
select ok(
  exists (
    select 1 from public.group_permissions gp
      join public.groups g on g.id = gp.group_id and g.key = 'pastors'
      join public.menus m on m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'newcomer-guide'
     where gp.action = 'UPDATE'
  ),
  '«교역자» 도 안내를 고친다'
);

-- 방문자: 읽기만
set local role anon;
select is((select count(*)::int from public.newcomer_guide), 1, '방문자도 읽는다(공개 홈)');
select throws_ok($$update public.newcomer_guide set heading = '어서 오세요'$$, '42501', null, '방문자는 못 고친다');
reset role;

-- 계정: e 안내 수정 · r 접수 수정만(안내 권한 없음)
insert into auth.users (id, email) values
  ('00000000-0000-7000-8000-00000000d011', 'ge@test.local'),
  ('00000000-0000-7000-8000-00000000d012', 'gr@test.local');
insert into public.groups (id, name) values
  ('00000000-0000-7000-8000-00000000d101', 'guide-edit'),
  ('00000000-0000-7000-8000-00000000d102', 'intake-only');
insert into public.group_permissions (group_id, menu_id, action)
select v.g, m.id, v.a::public.permission_action
  from (values
    ('00000000-0000-7000-8000-00000000d101'::uuid, 'newcomer-guide', 'READ'),
    ('00000000-0000-7000-8000-00000000d101'::uuid, 'newcomer-guide', 'UPDATE'),
    ('00000000-0000-7000-8000-00000000d102'::uuid, 'newcomers', 'UPDATE')
  ) as v(g, k, a)
  join public.menus m on m.area = 'ADMIN' and m.key = v.k;
insert into public.user_groups (user_id, group_id) values
  ('00000000-0000-7000-8000-00000000d011', '00000000-0000-7000-8000-00000000d101'),
  ('00000000-0000-7000-8000-00000000d012', '00000000-0000-7000-8000-00000000d102');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000d012","role":"authenticated"}', true);
update public.newcomer_guide set heading = '어서 오세요';
reset role;
select is((select heading from public.newcomer_guide), '처음 오신 분께', '접수 권한만이면 안내는 고쳐지지 않는다(RLS — 0줄)');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000d011","role":"authenticated"}', true);
update public.newcomer_guide set heading = '어서 오세요';
reset role;
select is((select heading from public.newcomer_guide), '어서 오세요', '«새가족 › 안내» 수정 권한이면 고친다');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000d011","role":"authenticated"}', true);
select throws_ok($$update public.newcomer_guide set created_by = null$$, '42501', null, '기록 칸은 고칠 수 없다(칸 단위 GRANT)');
reset role;

select ok(
  exists (select 1 from public.audit_log where table_name = 'newcomer_guide' and action = 'UPDATE'),
  '고친 내용은 칸 단위 이력에 남는다'
);

-- 운영 DB 에서 처음 적용할 때의 길 — 그룹은 이미 있고 안내 줄은 아직 없다. reference.sql 의 복사 문과 같은 문을 돌린다
-- (문을 고치면 여기도). 접수 권한(조회 · 수정 · 엑셀)만 있던 그룹에 안내의 조회 · 수정이 생기고(엑셀 · 완전 삭제는 안내에 없다),
-- 줄이 생긴 뒤 다시 돌리면 아무것도 더하지 않는다.
-- 마이그레이션처럼 로그인한 사람 없이(위에서 쓴 계정의 토큰을 비운다 — 그룹 권한 지킴이가 로그인한 사람만 막는다)
select set_config('request.jwt.claims', '', true);
delete from public.group_permissions gp using public.menus m
 where m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'newcomer-guide';
delete from public.newcomer_guide;
insert into public.groups (id, name) values ('00000000-0000-7000-8000-00000000d103', 'intake-old');
insert into public.group_permissions (group_id, menu_id, action)
select '00000000-0000-7000-8000-00000000d103', m.id, v.a::public.permission_action
  from (values ('READ'), ('UPDATE'), ('EXPORT')) as v(a)
  join public.menus m on m.area = 'ADMIN' and m.key = 'newcomers';

prepare copy_guide_permissions as
insert into public.group_permissions (group_id, menu_id, action)
select gp.group_id, guide.id, gp.action
  from public.group_permissions gp
  join public.menus intake on intake.id = gp.menu_id and intake.area = 'ADMIN' and intake.key = 'newcomers'
  join public.menus guide on guide.area = 'ADMIN' and guide.key = 'newcomer-guide'
 where gp.action in ('READ', 'UPDATE', 'HISTORY')
   and not exists (select 1 from public.newcomer_guide)
on conflict do nothing;

execute copy_guide_permissions;
select results_eq(
  $$select gp.action::text from public.group_permissions gp
      join public.menus m on m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'newcomer-guide'
     where gp.group_id = '00000000-0000-7000-8000-00000000d103' order by 1$$,
  $$values ('READ'), ('UPDATE')$$,
  '처음 적용 — 접수를 보던 그룹이 안내도 보고 고친다(엑셀은 옮기지 않는다)'
);
insert into public.newcomer_guide (lead, steps, weeks) values ('안내', '[{"title": "등록"}]', '[{"title": "1주"}]');
delete from public.group_permissions gp using public.menus m
 where m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'newcomer-guide';
execute copy_guide_permissions;
select is(
  (select count(*)::int from public.group_permissions gp
     join public.menus m on m.id = gp.menu_id and m.area = 'ADMIN' and m.key = 'newcomer-guide'),
  0,
  '안내 줄이 있으면 다시 돌려도 복사하지 않는다(화면에서 뺀 권한을 되살리지 않는다)'
);

select * from finish();
rollback;
