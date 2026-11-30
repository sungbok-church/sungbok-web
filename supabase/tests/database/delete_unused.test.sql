-- 한 번도 쓰이지 않은 그룹 · 사용자 · 분류 · 코드만 지운다(2026-11-30 사용자 결정). `pnpm db:test`.
--   · 쓰인 적 있으면(구성원 · 글 · 직분 · 변경 이력이 가리키면) 지우지 않고 끈다 — private.in_use 가 판정하고 guard_* 가 막는다.
--   · 시스템이 만든 것(reference.sql — 그룹 key · 만든 사람 없는 분류 · 코드, 잠긴 코드 묶음)도 쓰인 것으로 본다.
--   · 화면의 [삭제] 표시는 public.deletable — 권한 + 쓰인 적 없음.
-- 로그인은 request.jwt.claims 의 sub 로 흉내 낸다. 모든 변경은 끝에서 되돌린다.
begin;
select * from no_plan();

-- 준비(postgres = 사람 없는 변경)
-- 계정: a 전체 관리 · m 사용자 조회 · 수정 · 삭제(G 구성원, 전체 관리 아님) · n 사용자 조회 · 수정(삭제 권한 없음, G 구성원)
--       u1 그룹 없음 · 안 씀 · u2 G · 안 씀 · u3 그룹 없음 · 쓴 적 있음(자기 이름을 고침) · u4 H(m 이 속하지 않은 그룹) · 안 씀
insert into auth.users (id, email) values
  ('00000000-0000-7000-8000-00000000e001', 'da@test.local'),
  ('00000000-0000-7000-8000-00000000e002', 'dm@test.local'),
  ('00000000-0000-7000-8000-00000000e003', 'dn@test.local'),
  ('00000000-0000-7000-8000-00000000e011', 'du1@test.local'),
  ('00000000-0000-7000-8000-00000000e012', 'du2@test.local'),
  ('00000000-0000-7000-8000-00000000e013', 'du3@test.local'),
  ('00000000-0000-7000-8000-00000000e014', 'du4@test.local');

insert into public.groups (id, name) values
  ('00000000-0000-7000-8000-00000000f001', 'del-g'),
  ('00000000-0000-7000-8000-00000000f002', 'del-h'),
  ('00000000-0000-7000-8000-00000000f003', 'del-g2');
insert into public.group_permissions (group_id, menu_id, action)
select g, m.id, a::public.permission_action
  from (values
    ('00000000-0000-7000-8000-00000000f001'::uuid, 'users', 'READ'),
    ('00000000-0000-7000-8000-00000000f001'::uuid, 'users', 'UPDATE'),
    ('00000000-0000-7000-8000-00000000f001'::uuid, 'users', 'DELETE'),
    ('00000000-0000-7000-8000-00000000f001'::uuid, 'groups', 'READ'),
    ('00000000-0000-7000-8000-00000000f001'::uuid, 'groups', 'DELETE'),
    ('00000000-0000-7000-8000-00000000f001'::uuid, 'categories', 'READ'),
    ('00000000-0000-7000-8000-00000000f003'::uuid, 'users', 'READ'),
    ('00000000-0000-7000-8000-00000000f003'::uuid, 'users', 'UPDATE')
  ) as v (g, k, a)
  join public.menus m on m.area = 'ADMIN' and m.key = v.k;
insert into public.user_groups (user_id, group_id) values
  ('00000000-0000-7000-8000-00000000e001', (select id from public.groups where key = 'admin')),
  ('00000000-0000-7000-8000-00000000e002', '00000000-0000-7000-8000-00000000f001'),
  ('00000000-0000-7000-8000-00000000e003', '00000000-0000-7000-8000-00000000f003'),
  ('00000000-0000-7000-8000-00000000e012', '00000000-0000-7000-8000-00000000f001'),
  ('00000000-0000-7000-8000-00000000e014', '00000000-0000-7000-8000-00000000f002');

-- u3 이 무엇인가 바꾼 기록 — 이력의 «누가» 가 된다(쓴 적 있는 계정)
insert into public.audit_log (table_name, row_id, action, actor_id, changes)
values ('bulletins', '00000000-0000-7000-8000-00000000a999', 'UPDATE', '00000000-0000-7000-8000-00000000e013', '{}');

-- ----------------------------------------------------------------------------
-- 그룹 — «전체 관리»(a)
-- ----------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e001","role":"authenticated"}', true);

-- 화면에서 만든 그룹: E 는 권한만 고친 빈 그룹, F 는 구성원을 넣었다 뺀 그룹
insert into public.groups (id, name) values
  ('00000000-0000-7000-8000-00000000f011', 'del-empty'),
  ('00000000-0000-7000-8000-00000000f012', 'del-was-used');
insert into public.group_permissions (group_id, menu_id, action)
select '00000000-0000-7000-8000-00000000f011', m.id, 'READ' from public.menus m where m.area = 'ADMIN' and m.key = 'bulletin';
insert into public.user_groups (user_id, group_id) values
  ('00000000-0000-7000-8000-00000000e011', '00000000-0000-7000-8000-00000000f012');
delete from public.user_groups
 where user_id = '00000000-0000-7000-8000-00000000e011' and group_id = '00000000-0000-7000-8000-00000000f012';

select is(
  public.deletable('groups', array[
    '00000000-0000-7000-8000-00000000f011',
    '00000000-0000-7000-8000-00000000f012',
    '00000000-0000-7000-8000-00000000f001',
    (select id from public.groups where key = 'admin'),
    (select id from public.groups where key = 'content')
  ]::uuid[]),
  array['00000000-0000-7000-8000-00000000f011']::uuid[],
  '[삭제] 는 쓰이지 않은 그룹(권한만 고친 빈 그룹)만 — 구성원이 있었던 · 있는 · 시스템 · reference 그룹은 아니다'
);
select throws_ok(
  $$delete from public.groups where id = '00000000-0000-7000-8000-00000000f012'$$,
  '23503', '구성원이 있었던 그룹은 지울 수 없습니다 — 끄기만 됩니다',
  '구성원을 넣었다 뺀 그룹은 지우지 못한다(사람의 이력이 가리킨다)'
);
select throws_ok(
  $$delete from public.groups where id = '00000000-0000-7000-8000-00000000f001'$$,
  '23503', '구성원이 있었던 그룹은 지울 수 없습니다 — 끄기만 됩니다',
  '구성원이 있는 그룹은 지우지 못한다'
);
select throws_ok(
  $$delete from public.groups where key = 'content'$$,
  '23503', '구성원이 있었던 그룹은 지울 수 없습니다 — 끄기만 됩니다',
  'reference 가 만든 그룹(key)은 지우지 못한다'
);
select lives_ok(
  $$delete from public.groups where id = '00000000-0000-7000-8000-00000000f011'$$,
  '쓰이지 않은 그룹은 지운다 — 권한 표도 함께'
);
select is(
  (select count(*)::int from public.group_permissions where group_id = '00000000-0000-7000-8000-00000000f011'),
  0, '지운 그룹의 권한 표도 지워진다'
);
select ok(
  exists (
    select 1 from public.audit_log
     where table_name = 'groups' and row_id = '00000000-0000-7000-8000-00000000f011' and action = 'DELETE'
  ),
  '지운 기록은 이력에 남는다'
);

-- ----------------------------------------------------------------------------
-- 그룹 — 삭제 권한이 있어도 «전체 관리» 가 아니면(m)
-- ----------------------------------------------------------------------------
reset role;
insert into public.groups (id, name) values ('00000000-0000-7000-8000-00000000f013', 'del-empty2');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e002","role":"authenticated"}', true);
select is(
  public.deletable('groups', array['00000000-0000-7000-8000-00000000f013']::uuid[]),
  '{}'::uuid[], '«전체 관리» 가 아니면 [삭제] 가 없다'
);
select throws_ok(
  $$delete from public.groups where id = '00000000-0000-7000-8000-00000000f013'$$,
  '42501', '그룹은 «전체 관리» 만 지웁니다',
  '«전체 관리» 가 아니면 삭제 권한이 있어도 지우지 못한다'
);

-- ----------------------------------------------------------------------------
-- 사용자 — 삭제 권한이 있는 관리자(m)
-- ----------------------------------------------------------------------------
select is(
  public.deletable('profiles', array[
    '00000000-0000-7000-8000-00000000e011',
    '00000000-0000-7000-8000-00000000e012',
    '00000000-0000-7000-8000-00000000e013',
    '00000000-0000-7000-8000-00000000e014',
    '00000000-0000-7000-8000-00000000e002',
    '00000000-0000-7000-8000-00000000e001'
  ]::uuid[]),
  array['00000000-0000-7000-8000-00000000e011', '00000000-0000-7000-8000-00000000e012']::uuid[],
  '[삭제] 는 관리할 수 있고 쓴 적 없는 계정만 — 쓴 적 있는 · 남의 그룹 · 자기 · «전체 관리» 는 아니다'
);
select throws_ok(
  $$delete from public.profiles where id = '00000000-0000-7000-8000-00000000e013'$$,
  '23503', '쓴 적 있는 계정은 지울 수 없습니다 — 끄기만 됩니다',
  '무엇이든 바꾼 적 있는 계정은 지우지 못한다(이력의 «누가»)'
);
select throws_ok(
  $$delete from public.profiles where id = '00000000-0000-7000-8000-00000000e014'$$,
  '42501', '이 계정을 지울 권한이 없습니다',
  '남의 그룹 사람은 지우지 못한다'
);
select throws_ok(
  $$delete from public.profiles where id = '00000000-0000-7000-8000-00000000e002'$$,
  '42501', '자기 계정은 지울 수 없습니다',
  '자기 계정은 지우지 못한다'
);
select lives_ok(
  $$delete from public.profiles where id = '00000000-0000-7000-8000-00000000e012'$$,
  '내 그룹의 쓴 적 없는 계정은 지운다 — 그룹 소속도 함께'
);
select is(
  (select count(*)::int from public.user_groups where user_id = '00000000-0000-7000-8000-00000000e012'),
  0, '지운 계정의 그룹 소속도 지워진다'
);
select lives_ok(
  $$delete from public.profiles where id = '00000000-0000-7000-8000-00000000e011'$$,
  '그룹 없는 쓴 적 없는 계정도 지운다'
);

-- 삭제 권한이 없으면(n) — 행 권한이 막아 지워지는 줄이 없다
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e003","role":"authenticated"}', true);
select is(
  public.deletable('profiles', array['00000000-0000-7000-8000-00000000e014']::uuid[]),
  '{}'::uuid[], '삭제 권한이 없으면 [삭제] 가 없다'
);
select is_empty(
  $$delete from public.profiles where id = '00000000-0000-7000-8000-00000000e014' returning id$$,
  '삭제 권한이 없으면 지워지지 않는다(행 권한)'
);

-- ----------------------------------------------------------------------------
-- 분류 · 코드 — «전체 관리»(a)
-- ----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e001","role":"authenticated"}', true);
insert into public.categories (id, group_key, slug, label) values
  ('00000000-0000-7000-8000-00000000a001', 'ANNOUNCEMENTS_CATEGORY', 'del-unused', '안 쓴 분류'),
  ('00000000-0000-7000-8000-00000000a002', 'ANNOUNCEMENTS_CATEGORY', 'del-used', '쓰는 분류'),
  ('00000000-0000-7000-8000-00000000a003', 'ANNOUNCEMENTS_CATEGORY', 'del-was', '썼던 분류');
insert into public.codes (id, group_key, code, label) values
  ('00000000-0000-7000-8000-00000000b001', 'STAFF_ROLE', 'DEL_UNUSED', '안 쓴 직분'),
  ('00000000-0000-7000-8000-00000000b002', 'STAFF_ROLE', 'DEL_USED', '쓰는 직분');
reset role;
-- 글: a002 를 쓰고, a003 을 쓰다가 a002 로 바꿨다(이력에만 남음). 직분: b002 를 쓴다
insert into public.news_videos (id, feed, title, category_id, date) values
  ('00000000-0000-7000-8000-00000000a101', 'ANNOUNCEMENTS', '분류 시험 글', '00000000-0000-7000-8000-00000000a003', '2026-11-29');
update public.news_videos set category_id = '00000000-0000-7000-8000-00000000a002'
 where id = '00000000-0000-7000-8000-00000000a101';
insert into public.file_lists (id, menu_id)
select '00000000-0000-7000-8000-00000000a201', m.id from public.menus m where m.area = 'ADMIN' and m.key = 'departments';
insert into public.departments (id, slug, ages, tagline, intro, photos_list_id)
values ('00000000-0000-7000-8000-00000000a202', 'KINDERGARTEN', '5~7세', '시험', '시험', '00000000-0000-7000-8000-00000000a201')
on conflict (slug) do nothing;
insert into public.department_staff (department_id, sort, name, role_id)
select d.id, 999, '시험 담당자', '00000000-0000-7000-8000-00000000b002' from public.departments d where d.slug = 'KINDERGARTEN';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e001","role":"authenticated"}', true);
select is(
  public.deletable('categories', array[
    '00000000-0000-7000-8000-00000000a001',
    '00000000-0000-7000-8000-00000000a002',
    '00000000-0000-7000-8000-00000000a003',
    (select id from public.categories where group_key = 'ANNOUNCEMENTS_CATEGORY' and slug = 'notice')
  ]::uuid[]),
  array['00000000-0000-7000-8000-00000000a001']::uuid[],
  '[삭제] 는 쓰이지 않은 분류만 — 글이 쓰는 · 썼던 · reference 분류는 아니다'
);
select throws_ok(
  $$delete from public.categories where id = '00000000-0000-7000-8000-00000000a003'$$,
  '23503', '글이 쓴 적 있는 분류는 지울 수 없습니다 — 끄기만 됩니다',
  '글이 썼던 분류(이력에만 남음)는 지우지 못한다'
);
select throws_ok(
  $$delete from public.categories where id = '00000000-0000-7000-8000-00000000a002'$$,
  '23503', '글이 쓴 적 있는 분류는 지울 수 없습니다 — 끄기만 됩니다',
  '글이 쓰는 분류는 지우지 못한다'
);
select throws_ok(
  $$delete from public.categories where group_key = 'ANNOUNCEMENTS_CATEGORY' and slug = 'notice'$$,
  '23503', '글이 쓴 적 있는 분류는 지울 수 없습니다 — 끄기만 됩니다',
  'reference 분류(만든 사람 없음)는 지우지 못한다 — 다시 적용하면 되살아난다'
);
select lives_ok(
  $$delete from public.categories where id = '00000000-0000-7000-8000-00000000a001'$$,
  '쓰이지 않은 분류는 지운다'
);

select is(
  public.deletable('codes', array[
    '00000000-0000-7000-8000-00000000b001',
    '00000000-0000-7000-8000-00000000b002',
    (select id from public.codes where group_key = 'STAFF_ROLE' and code = 'PASTOR')
  ]::uuid[]),
  array['00000000-0000-7000-8000-00000000b001']::uuid[],
  '[삭제] 는 쓰이지 않은 코드만 — 직분이 쓰는 · reference 코드는 아니다'
);
select throws_ok(
  $$delete from public.codes where id = '00000000-0000-7000-8000-00000000b002'$$,
  '23503', '쓴 적 있는 코드는 지울 수 없습니다 — 끄기만 됩니다',
  '직분이 쓰는 코드는 지우지 못한다'
);
select throws_ok(
  $$delete from public.codes where group_key = 'CONTENT_STATUS' and code = 'DRAFT'$$,
  '23503', '쓴 적 있는 코드는 지울 수 없습니다 — 끄기만 됩니다',
  '잠긴 묶음의 코드는 지우지 못한다'
);
select lives_ok(
  $$delete from public.codes where id = '00000000-0000-7000-8000-00000000b001'$$,
  '쓰이지 않은 코드는 지운다'
);

-- 분류 삭제 권한이 없으면(m — 분류 조회만)
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e002","role":"authenticated"}', true);
select is(
  public.deletable('categories', array['00000000-0000-7000-8000-00000000a003']::uuid[]),
  '{}'::uuid[], '분류 삭제 권한이 없으면 [삭제] 가 없다'
);

-- ----------------------------------------------------------------------------
-- 리뷰로 더한 경우(2026-11-30)
-- ----------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '', true);
-- 부서가 정해진 관리자(k — 유치부, 그룹 K: 사용자 조회 · 수정 · 삭제)와 그 그룹 · 부서의 쓴 적 없는 계정 u5
-- 값만 남은 계정 u6(updated_by — 이력 없음) · 파일 묶음만 만든 계정 u7 · 다른 «전체 관리» 구성원 a2
insert into auth.users (id, email) values
  ('00000000-0000-7000-8000-00000000e021', 'dk@test.local'),
  ('00000000-0000-7000-8000-00000000e015', 'du5@test.local'),
  ('00000000-0000-7000-8000-00000000e016', 'du6@test.local'),
  ('00000000-0000-7000-8000-00000000e017', 'du7@test.local'),
  ('00000000-0000-7000-8000-00000000e022', 'da2@test.local');
update public.profiles set department = 'KINDERGARTEN'
 where id in ('00000000-0000-7000-8000-00000000e021', '00000000-0000-7000-8000-00000000e015');
insert into public.groups (id, name) values ('00000000-0000-7000-8000-00000000f021', 'del-k');
insert into public.group_permissions (group_id, menu_id, action)
select '00000000-0000-7000-8000-00000000f021', m.id, a::public.permission_action
  from (values ('READ'), ('UPDATE'), ('DELETE')) as v (a)
  join public.menus m on m.area = 'ADMIN' and m.key = 'users';
insert into public.user_groups (user_id, group_id) values
  ('00000000-0000-7000-8000-00000000e021', '00000000-0000-7000-8000-00000000f021'),
  ('00000000-0000-7000-8000-00000000e015', '00000000-0000-7000-8000-00000000f021'),
  ('00000000-0000-7000-8000-00000000e022', (select id from public.groups where key = 'admin'));
-- u6 은 무엇인가 저장했지만 값이 바뀌지 않아 이력이 없다 — updated_by 만 남았다(사람 없는 변경으로 흉내)
alter table public.categories disable trigger stamp;
update public.categories set updated_by = '00000000-0000-7000-8000-00000000e016'
 where group_key = 'ANNOUNCEMENTS_CATEGORY' and slug = 'notice';
alter table public.categories enable trigger stamp;
-- u7 은 파일을 올리다 말았다 — 파일 묶음만 남았다(만든 사람을 그 사람으로 흉내)
alter table public.file_lists disable trigger stamp;
insert into public.file_lists (menu_id, created_by)
select m.id, '00000000-0000-7000-8000-00000000e017' from public.menus m where m.area = 'ADMIN' and m.key = 'bulletin';
alter table public.file_lists enable trigger stamp;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e021","role":"authenticated"}', true);
select is(
  public.deletable('profiles', array['00000000-0000-7000-8000-00000000e015']::uuid[]),
  array['00000000-0000-7000-8000-00000000e015']::uuid[],
  '부서가 정해진 관리자: 내 그룹 · 내 부서의 쓴 적 없는 계정은 [삭제] 가 있다'
);
select lives_ok(
  $$delete from public.profiles where id = '00000000-0000-7000-8000-00000000e015'$$,
  '부서가 정해진 관리자도 그 계정을 지운다 — 함께 지워지는 그룹 소속이 막히지 않는다'
);
select is(
  (select count(*)::int from public.user_groups where user_id = '00000000-0000-7000-8000-00000000e015'),
  0, '그 계정의 그룹 소속도 지워진다'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e001","role":"authenticated"}', true);
select is(
  public.deletable('profiles', array[
    '00000000-0000-7000-8000-00000000e022',
    '00000000-0000-7000-8000-00000000e016',
    '00000000-0000-7000-8000-00000000e017'
  ]::uuid[]),
  '{}'::uuid[],
  '다른 «전체 관리» 구성원 · 값만 남은 계정(updated_by) · 파일 묶음을 만든 계정은 [삭제] 가 없다'
);
select throws_ok(
  $$delete from public.profiles where id = '00000000-0000-7000-8000-00000000e022'$$,
  '42501', '«전체 관리» 구성원은 지울 수 없습니다',
  '«전체 관리» 구성원은 지우지 못한다'
);
select throws_ok(
  $$delete from public.profiles where id = '00000000-0000-7000-8000-00000000e016'$$,
  '23503', '쓴 적 있는 계정은 지울 수 없습니다 — 끄기만 됩니다',
  '이력 없이 updated_by 만 남은 계정도 지우지 못한다'
);

-- 이력에만 남은 직분 코드(담당자의 직분을 b003 에서 b004 로 바꿨다)
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e001","role":"authenticated"}', true);
insert into public.codes (id, group_key, code, label) values
  ('00000000-0000-7000-8000-00000000b003', 'STAFF_ROLE', 'DEL_WAS', '썼던 직분'),
  ('00000000-0000-7000-8000-00000000b004', 'STAFF_ROLE', 'DEL_NOW', '지금 직분');
reset role;
select set_config('request.jwt.claims', '', true);
update public.department_staff set role_id = '00000000-0000-7000-8000-00000000b003' where name = '시험 담당자';
update public.department_staff set role_id = '00000000-0000-7000-8000-00000000b004' where name = '시험 담당자';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e001","role":"authenticated"}', true);
select is(
  public.deletable('codes', array['00000000-0000-7000-8000-00000000b003']::uuid[]),
  '{}'::uuid[], '직분이 썼던 코드(이력에만 남음)는 [삭제] 가 없다'
);

-- 권한이 없으면 판정하지 않고 빈 목록(무거운 검사를 하지 않는다)
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000e003","role":"authenticated"}', true);
select is(
  public.deletable('codes', array['00000000-0000-7000-8000-00000000b003']::uuid[]),
  '{}'::uuid[], '코드 삭제 권한이 없으면 빈 목록'
);

reset role;
select * from finish();
rollback;
