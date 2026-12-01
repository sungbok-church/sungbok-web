-- 로고 · 파비콘(site_brand, 2026-12-01) — 한 줄뿐, 방문자는 읽기만, «로고 · 파비콘» 수정 권한이 있어야 고친다. 로고 · 파비콘
-- 묶음은 그 메뉴(brand)의 묶음만. `pnpm db:test`. 모든 변경은 끝에서 되돌린다.
begin;
select * from no_plan();

select is((select count(*)::int from public.site_brand), 1, 'reference.sql 이 한 줄을 만든다');
select throws_ok(
  $$insert into public.site_brand (singleton) values (true)$$,
  '23505',
  null,
  '두 번째 줄은 만들 수 없다(singleton)'
);
select throws_ok(
  $$update public.site_brand set favicon_from = 'OTHER'$$,
  '23514',
  null,
  '파비콘은 «로고와 같게»(LOGO) · «따로»(OWN) 둘 중 하나'
);

-- 다른 메뉴의 묶음은 붙일 수 없다
insert into public.file_lists (id, menu_id)
select '00000000-0000-7000-8000-00000000b001', id from public.menus where area = 'ADMIN' and key = 'home-hero';
select throws_ok(
  $$update public.site_brand set logo_list_id = '00000000-0000-7000-8000-00000000b001'$$,
  '23514',
  null,
  '홈 히어로의 묶음은 로고에 붙일 수 없다'
);
select throws_ok(
  $$update public.site_brand set favicon_list_id = '00000000-0000-7000-8000-00000000b001'$$,
  '23514',
  null,
  '홈 히어로의 묶음은 파비콘에도 붙일 수 없다'
);
insert into public.file_lists (id, menu_id)
select '00000000-0000-7000-8000-00000000b002', id from public.menus where area = 'ADMIN' and key = 'brand';
select lives_ok(
  $$update public.site_brand set logo_list_id = '00000000-0000-7000-8000-00000000b002'$$,
  '«로고 · 파비콘» 메뉴의 묶음은 붙인다'
);

-- 방문자: 읽기만
set local role anon;
select is((select count(*)::int from public.site_brand), 1, '방문자도 읽는다(공개 화면 · 파비콘)');
select throws_ok($$update public.site_brand set show_name = false$$, '42501', null, '방문자는 못 고친다');
reset role;

-- 계정: e 로고 · 파비콘 수정 · r 조회만
insert into auth.users (id, email) values
  ('00000000-0000-7000-8000-00000000b011', 'be@test.local'),
  ('00000000-0000-7000-8000-00000000b012', 'br@test.local');
insert into public.groups (id, name) values
  ('00000000-0000-7000-8000-00000000b101', 'brand-edit'),
  ('00000000-0000-7000-8000-00000000b102', 'brand-read');
insert into public.group_permissions (group_id, menu_id, action)
select v.g, m.id, v.a::public.permission_action
  from (values
    ('00000000-0000-7000-8000-00000000b101'::uuid, 'READ'),
    ('00000000-0000-7000-8000-00000000b101'::uuid, 'UPDATE'),
    ('00000000-0000-7000-8000-00000000b102'::uuid, 'READ')
  ) as v(g, a)
  join public.menus m on m.area = 'ADMIN' and m.key = 'brand';
insert into public.user_groups (user_id, group_id) values
  ('00000000-0000-7000-8000-00000000b011', '00000000-0000-7000-8000-00000000b101'),
  ('00000000-0000-7000-8000-00000000b012', '00000000-0000-7000-8000-00000000b102');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000b012","role":"authenticated"}', true);
update public.site_brand set show_name = false;
reset role;
select is((select show_name from public.site_brand), true, '조회만이면 고쳐지지 않는다(RLS — 0줄)');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000b011","role":"authenticated"}', true);
update public.site_brand set show_name = false, favicon_from = 'LOGO';
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000b011","role":"authenticated"}', true);
select throws_ok(
  $$update public.site_brand set created_by = null$$,
  '42501',
  null,
  '수정 권한이 있어도 정해 둔 네 칸 밖(등록한 사람 등)은 못 고친다'
);
reset role;
select is(
  (select show_name::text || favicon_from from public.site_brand),
  'falseLOGO',
  '수정 권한이면 고친다'
);
select ok(
  exists (select 1 from public.audit_log where table_name = 'site_brand' and action = 'UPDATE'),
  '고치면 변경 이력이 남는다'
);

select * from finish();
rollback;
