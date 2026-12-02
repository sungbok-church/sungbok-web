-- 홈 히어로 여러 모습(2026-12-01, 시안 B) — «기본» 은 늘 하나(지울 수 없고, 새로 만들 때 «기본» 으로 만들 수 없다), 기간은 둘 다
-- 있거나 둘 다 없고 «기본» 에는 없다, «기본» 바꾸기(set_home_hero_default)는 «홈 히어로» 수정 권한. `pnpm db:test`. 끝에서 되돌린다.
begin;
select * from no_plan();

-- 준비 — 사진 묶음 셋(홈 히어로 메뉴)과 «기본» 한 줄(옮기기 스크립트가 만드는 줄을 흉내)
delete from public.home_hero;
insert into public.file_lists (id, menu_id)
select v.id, m.id from (values
  ('00000000-0000-7000-8000-00000000c001'::uuid),
  ('00000000-0000-7000-8000-00000000c002'::uuid),
  ('00000000-0000-7000-8000-00000000c003'::uuid)
) as v(id) join public.menus m on m.area = 'ADMIN' and m.key = 'home-hero';
insert into public.home_hero (id, name, is_default, photo_list_id, youth_title) values
  ('00000000-0000-7000-8000-00000000c101', '기본', true, '00000000-0000-7000-8000-00000000c001', '지금 LP');

select throws_ok(
  $$insert into public.home_hero (name, is_default, photo_list_id) values ('둘째 기본', true, '00000000-0000-7000-8000-00000000c002')$$,
  '23505', null, '«기본» 은 하나뿐'
);
select throws_ok(
  $$insert into public.home_hero (name, photo_list_id, show_from) values ('반쪽 기간', '00000000-0000-7000-8000-00000000c002', '2026-12-20')$$,
  '23514', null, '기간은 시작 · 끝이 함께'
);
select throws_ok(
  $$insert into public.home_hero (name, photo_list_id, show_from, show_until) values ('거꾸로', '00000000-0000-7000-8000-00000000c002', '2026-12-26', '2026-12-20')$$,
  '23514', null, '시작이 끝보다 늦을 수 없다'
);
select throws_ok(
  $$update public.home_hero set show_from = '2026-12-20', show_until = '2026-12-26' where is_default$$,
  '23514', null, '«기본» 에는 기간이 없다'
);

-- 방문자는 «기본» · 기간을 정한 모습만 본다(«준비 중» 은 관리자만)
insert into public.home_hero (id, name, photo_list_id) values
  ('00000000-0000-7000-8000-00000000c103', '준비 중', '00000000-0000-7000-8000-00000000c003');
set local role anon;
select is((select count(*)::int from public.home_hero), 1, '방문자는 «준비 중» 모습을 못 본다(«기본» 만)');
reset role;
delete from public.home_hero where id = '00000000-0000-7000-8000-00000000c103';

-- 계정: e 홈 히어로 등록 · 수정 · 삭제 · r 조회만
insert into auth.users (id, email) values
  ('00000000-0000-7000-8000-00000000c011', 'he@test.local'),
  ('00000000-0000-7000-8000-00000000c012', 'hr@test.local');
insert into public.groups (id, name) values
  ('00000000-0000-7000-8000-00000000c201', 'hero-edit'),
  ('00000000-0000-7000-8000-00000000c202', 'hero-read');
insert into public.group_permissions (group_id, menu_id, action)
select v.g, m.id, v.a::public.permission_action
  from (values
    ('00000000-0000-7000-8000-00000000c201'::uuid, 'READ'),
    ('00000000-0000-7000-8000-00000000c201'::uuid, 'CREATE'),
    ('00000000-0000-7000-8000-00000000c201'::uuid, 'UPDATE'),
    ('00000000-0000-7000-8000-00000000c201'::uuid, 'DELETE'),
    ('00000000-0000-7000-8000-00000000c202'::uuid, 'READ')
  ) as v(g, a)
  join public.menus m on m.area = 'ADMIN' and m.key = 'home-hero';
insert into public.user_groups (user_id, group_id) values
  ('00000000-0000-7000-8000-00000000c011', '00000000-0000-7000-8000-00000000c201'),
  ('00000000-0000-7000-8000-00000000c012', '00000000-0000-7000-8000-00000000c202');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000c012","role":"authenticated"}', true);
select throws_ok(
  $$insert into public.home_hero (name, photo_list_id) values ('조회만', '00000000-0000-7000-8000-00000000c002')$$,
  '42501', null, '조회만이면 새 모습을 만들 수 없다'
);
select throws_ok($$select public.set_home_hero_default('00000000-0000-7000-8000-00000000c101')$$, '42501', null, '조회만이면 «기본» 을 바꿀 수 없다');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000c011","role":"authenticated"}', true);
select throws_ok(
  $$insert into public.home_hero (name, is_default, photo_list_id) values ('몰래 기본', true, '00000000-0000-7000-8000-00000000c002')$$,
  '42501', null, '새로 만들 때 «기본» 으로 만들 수 없다'
);
select throws_ok(
  $$update public.home_hero set is_default = false where is_default$$,
  '42501', null, '«기본» 칸은 직접 고칠 수 없다(함수로만 — 늘 하나)'
);
select lives_ok(
  $$insert into public.home_hero (id, name, photo_list_id, show_from, show_until)
    values ('00000000-0000-7000-8000-00000000c102', '성탄', '00000000-0000-7000-8000-00000000c002', '2026-12-20', '2026-12-26')$$,
  '등록 권한이면 기간이 있는 모습을 만든다'
);
delete from public.home_hero where id = '00000000-0000-7000-8000-00000000c101';
select is(public.set_home_hero_default('00000000-0000-7000-8000-00000000c102'), true, '«기본» 을 바꾼다');
reset role;
select is((select count(*)::int from public.home_hero), 2, '«기본» 은 지워지지 않았다(RLS — 0줄)');
select is(
  (select name || ':' || coalesce(show_from::text, '없음') from public.home_hero where is_default),
  '성탄:없음',
  '새 «기본» 은 하나뿐이고 기간이 지워진다'
);
select is(
  (select youth_title from public.home_hero where is_default),
  '지금 LP',
  '새 «기본» 이 앞 «기본» 의 LP 를 이어받는다(LP 는 사이트에 하나)'
);
-- 이어받기와 «기본» 올리기가 한 건 — 이력 화면이 이어받은 LP 를 «LP 바뀜» 으로 보이지 않게 뺄 수 있다(historyRows)
select is(
  (select count(*)::int from public.audit_log
    where table_name = 'home_hero' and row_id = '00000000-0000-7000-8000-00000000c102' and action = 'UPDATE'),
  1,
  '«기본으로 정하기» 는 새 «기본» 의 이력을 한 건만 남긴다'
);
select ok(
  (select changes ? 'is_default' and changes ? 'youth_title' from public.audit_log
    where table_name = 'home_hero' and row_id = '00000000-0000-7000-8000-00000000c102' and action = 'UPDATE'),
  '그 한 건에 «기본» 과 이어받은 LP 가 함께 있다'
);

select * from finish();
rollback;
