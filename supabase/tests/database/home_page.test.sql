-- 홈 화면(home_page, 2026-12-07) — 한 줄뿐, 방문자는 읽기만, «홈» 수정 권한이 있어야 고친다. 사진 띠 묶음은 그 메뉴(home)의 묶음만.
-- «홈» 메뉴가 처음 생길 때 첫 화면(home-hero) 권한을 가진 그룹에 홈 권한을 한 번 복사한다(reference.sql). `pnpm db:test`. 끝에서 되돌린다.
begin;
select * from no_plan();

select is((select count(*)::int from public.home_page), 1, 'reference.sql 이 한 줄을 만든다');
select throws_ok(
  $$insert into public.home_page (singleton) values (true)$$,
  '23505',
  null,
  '두 번째 줄은 만들 수 없다(singleton)'
);
select ok(
  not exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'home_page' and column_name like 'youth%'),
  '청년 예배 LP 칸은 없다(2026-12-15 홈에서 뺌)'
);
select throws_ok(
  $$update public.home_page set motto_text = '   '$$,
  '23514',
  null,
  '표어는 비울 수 없다'
);

-- 다른 메뉴의 묶음은 사진 띠에 붙일 수 없다
insert into public.file_lists (id, menu_id)
select '00000000-0000-7000-8000-00000000c001', id from public.menus where area = 'ADMIN' and key = 'brand';
select throws_ok(
  $$update public.home_page set strip_list_id = '00000000-0000-7000-8000-00000000c001'$$,
  '23514',
  null,
  '로고 · 파비콘의 묶음은 사진 띠에 붙일 수 없다'
);
insert into public.file_lists (id, menu_id)
select '00000000-0000-7000-8000-00000000c002', id from public.menus where area = 'ADMIN' and key = 'home';
select lives_ok(
  $$update public.home_page set strip_list_id = '00000000-0000-7000-8000-00000000c002'$$,
  '«홈» 메뉴의 묶음은 붙인다'
);

-- 방문자: 읽기만
set local role anon;
select is((select count(*)::int from public.home_page), 1, '방문자도 읽는다(공개 홈)');
select throws_ok($$update public.home_page set motto_eyebrow = '2027년 표어'$$, '42501', null, '방문자는 못 고친다');
reset role;

-- 계정: e 홈 수정 · r 조회만
insert into auth.users (id, email) values
  ('00000000-0000-7000-8000-00000000c011', 'he@test.local'),
  ('00000000-0000-7000-8000-00000000c012', 'hr@test.local');
insert into public.groups (id, name) values
  ('00000000-0000-7000-8000-00000000c101', 'home-edit'),
  ('00000000-0000-7000-8000-00000000c102', 'home-read');
insert into public.group_permissions (group_id, menu_id, action)
select v.g, m.id, v.a::public.permission_action
  from (values
    ('00000000-0000-7000-8000-00000000c101'::uuid, 'READ'),
    ('00000000-0000-7000-8000-00000000c101'::uuid, 'UPDATE'),
    ('00000000-0000-7000-8000-00000000c102'::uuid, 'READ')
  ) as v(g, a)
  join public.menus m on m.area = 'ADMIN' and m.key = 'home';
insert into public.user_groups (user_id, group_id) values
  ('00000000-0000-7000-8000-00000000c011', '00000000-0000-7000-8000-00000000c101'),
  ('00000000-0000-7000-8000-00000000c012', '00000000-0000-7000-8000-00000000c102');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000c012","role":"authenticated"}', true);
update public.home_page set motto_eyebrow = '2027년 표어';
reset role;
select is((select motto_eyebrow from public.home_page), '2026년 표어', '조회만이면 고쳐지지 않는다(RLS — 0줄)');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000c011","role":"authenticated"}', true);
update public.home_page set motto_eyebrow = '2027년 표어';
reset role;
select is((select motto_eyebrow from public.home_page), '2027년 표어', '«홈» 수정 권한이면 고친다');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000c011","role":"authenticated"}', true);
select throws_ok($$update public.home_page set created_by = null$$, '42501', null, '기록 칸은 고칠 수 없다(칸 단위 GRANT)');
reset role;

select ok(
  exists (select 1 from public.audit_log where table_name = 'home_page' and action = 'UPDATE'),
  '고친 내용은 칸 단위 이력에 남는다'
);

select * from finish();
rollback;
