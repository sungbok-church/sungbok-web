-- 예배 시간표(worship_services, 2026-11-30) — 방문자는 읽기만, «예배 시간표» 메뉴 권한은 모든 무리, 부서 담당자(«다음세대 부서»
-- 수정)는 자기 부서 줄만. 부서 범위가 정해진 사람은 어느 권한으로든 장년 줄을 못 고친다. 무리 저장(save_worship ·
-- save_department 의 p_worship)은 화면을 연 뒤 바뀌었으면 아무것도 바꾸지 않는다. `pnpm db:test`. 모든 변경은 끝에서 되돌린다.
begin;
select * from no_plan();

-- 처음 줄(reference.sql 의 예배 시간표 17줄과 같은 값 — 한쪽을 바꾸면 다른 쪽도 · 장년 8 · 부서 9)
create temp table seed (department public.department_slug, sort int, day public.worship_day, name text,
                        starts_at time, place text, note text);
insert into seed values
  (null, 1, 'SUNDAY', '주일 1부', '07:00', '예루살렘성전 3F', null),
  (null, 2, 'SUNDAY', '주일 2부', '09:00', '예루살렘성전 3F', null),
  (null, 3, 'SUNDAY', '주일 3부', '11:30', '예루살렘성전 3F', null),
  (null, 4, 'SUNDAY', '주일 4부', '13:30', '예루살렘성전 3F', null),
  (null, 5, 'SUNDAY', '주일 5부', '15:30', '예루살렘성전 3F', null),
  (null, 6, 'DAWN', '새벽예배', '05:30', '임마누엘성전 3F', '월~금'),
  (null, 7, 'WEDNESDAY', '수요예배', '19:30', '임마누엘성전 3F', null),
  (null, 8, 'FRIDAY', '금요생수의강', '20:30', '예루살렘성전 3F', null),
  ('INFANT', 1, 'SUNDAY', '영아부', '11:30', '사랑성전 1F', null),
  ('KINDERGARTEN', 1, 'SUNDAY', '유치부', '11:30', '믿음성전 2F', null),
  ('LOWER_ELEMENTARY', 1, 'SUNDAY', '유년부', '11:30', '소망성전 2F', null),
  ('ELEMENTARY', 1, 'SUNDAY', '초등부', '11:30', '화평성전 4F', null),
  ('MIDDLE', 1, 'SUNDAY', '중등부', '11:30', '벧엘성전 4F', null),
  ('HIGH', 1, 'SUNDAY', '고등부', '09:00', '벧엘성전 4F', null),
  ('ENGLISH', 1, 'SUNDAY', '영어예배', '14:00', '벧엘성전 4F', null),
  ('YOUNG_ADULT', 1, 'SUNDAY', '청년부', '13:30', '예루살렘성전 3F', null),
  ('YOUNG_ADULT', 2, 'WEDNESDAY', '수요 청년예배', '20:30', '벧엘성전 4F', null);
-- reference.sql 이 넣은 줄 — 무리 · 이름으로 본다(로컬에서 화면으로 시각 · 장소를 고쳤어도 맞게. 이름을 바꾸거나
-- 같은 이름 줄을 더한 로컬 DB 는 `pnpm db:reset` 뒤에 돌린다 — 다른 DB 시험과 같다)
select is(
  (select count(*)::int from public.worship_services w
     join seed on seed.department is not distinct from w.department and seed.name = w.name),
  17,
  'reference.sql 의 처음 줄 17개(장년 8 · 부서 9)'
);
-- 아래 시험은 이 17줄에서 시작한다 — 로컬에서 더하거나 고친 줄이 있어도 같은 결과(끝에서 되돌린다)
delete from public.worship_services;
insert into public.worship_services (department, sort, day, name, starts_at, place, note) select * from seed;
select is((select count(*)::int from public.worship_services where department is null), 8, '부서가 빈 줄 = 장년 예배');

-- 이 시험 전에 쌓인 변경 이력(로컬에서 화면으로 고친 기록 등)은 세지 않는다 — 시험 안에서 늘어난 수만 본다
create temp table audit0 as
  select count(*)::int as n from public.audit_log where table_name = 'worship_services' and action = 'UPDATE';

-- 준비(postgres = 사람 없는 변경)
-- 계정: s 예배 시간표 담당(범위 없음) · sl 예배 시간표 담당(영아부 범위) · i 영아부 담당(부서 수정) · r 예배 시간표 조회만
insert into auth.users (id, email) values
  ('00000000-0000-7000-8000-00000000f001', 'ws@test.local'),
  ('00000000-0000-7000-8000-00000000f002', 'wsl@test.local'),
  ('00000000-0000-7000-8000-00000000f003', 'wi@test.local'),
  ('00000000-0000-7000-8000-00000000f004', 'wr@test.local');
update public.profiles set department = 'INFANT'
 where id in ('00000000-0000-7000-8000-00000000f002', '00000000-0000-7000-8000-00000000f003');

insert into public.groups (id, name) values
  ('00000000-0000-7000-8000-00000000f101', 'worship-edit'),
  ('00000000-0000-7000-8000-00000000f102', 'dept-edit'),
  ('00000000-0000-7000-8000-00000000f103', 'worship-read');
insert into public.group_permissions (group_id, menu_id, action)
select v.g, m.id, v.a::public.permission_action
  from (values
    ('00000000-0000-7000-8000-00000000f101'::uuid, 'worship', 'READ'),
    ('00000000-0000-7000-8000-00000000f101'::uuid, 'worship', 'UPDATE'),
    ('00000000-0000-7000-8000-00000000f102'::uuid, 'departments', 'READ'),
    ('00000000-0000-7000-8000-00000000f102'::uuid, 'departments', 'UPDATE'),
    ('00000000-0000-7000-8000-00000000f103'::uuid, 'worship', 'READ')
  ) as v (g, k, a)
  join public.menus m on m.area = 'ADMIN' and m.key = v.k;
insert into public.user_groups (user_id, group_id) values
  ('00000000-0000-7000-8000-00000000f001', '00000000-0000-7000-8000-00000000f101'),
  ('00000000-0000-7000-8000-00000000f002', '00000000-0000-7000-8000-00000000f101'),
  ('00000000-0000-7000-8000-00000000f003', '00000000-0000-7000-8000-00000000f102'),
  ('00000000-0000-7000-8000-00000000f004', '00000000-0000-7000-8000-00000000f103');

-- 화면이 연 때의 무리 — [{id, updated_at}]
create function pg_temp.seen(p public.department_slug) returns jsonb language sql as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'updated_at', updated_at)), '[]')
    from public.worship_services where department is not distinct from p
$$;
-- 화면의 목록 — 지금 줄 그대로(고칠 값은 jsonb_set 으로)
create function pg_temp.rows(p public.department_slug) returns jsonb language sql as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'day', day, 'name', name, 'starts_at', starts_at::text,
                                               'place', place, 'note', note) order by sort), '[]')
    from public.worship_services where department is not distinct from p
$$;
grant execute on function pg_temp.seen(public.department_slug), pg_temp.rows(public.department_slug) to authenticated;

-- ----------------------------------------------------------------------------
-- 방문자
-- ----------------------------------------------------------------------------
set local role anon;
select is((select count(*)::int from public.worship_services), 17, '방문자는 읽는다');
select throws_ok(
  $$insert into public.worship_services (sort, day, name, starts_at, place) values (9, 'SUNDAY', 'x', '10:00', 'x')$$,
  '42501', null, '방문자는 넣지 못한다'
);
reset role;

-- ----------------------------------------------------------------------------
-- 예배 시간표 담당(범위 없음) — 장년 무리를 고치고 · 빼고 · 더하고 · 순서를 바꾼다
-- ----------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000f001","role":"authenticated"}', true);
select ok(
  public.save_worship(pg_temp.seen(null),
    -- 1부를 맨 뒤로 · 2부 시간을 바꾸고 · 3~5부와 새벽 · 수요 · 금요는 그대로 · 새 줄 하나 · (빠진 줄 없음)
    (select jsonb_agg(e order by case when e ->> 'name' = '주일 1부' then 99 else o end)
       from jsonb_array_elements(pg_temp.rows(null)) with ordinality as x (e, o))
    || jsonb_build_array(jsonb_build_object('id', null, 'day', 'SUNDAY', 'name', '  특별예배 ', 'starts_at', '17:00',
                                            'place', '예루살렘성전 3F', 'note', ''))),
  '장년 무리를 저장한다'
);
select is(
  (select array_agg(name order by sort) from public.worship_services where department is null),
  array['주일 2부', '주일 3부', '주일 4부', '주일 5부', '새벽예배', '수요예배', '금요생수의강', '주일 1부', '특별예배'],
  '목록 순서대로 1, 2, … · 새 줄은 앞뒤 빈칸을 지운다'
);
select is(
  (select note from public.worship_services where name = '특별예배'), null, '빈 안내는 null'
);
reset role; -- 변경 이력은 이력 권한이 있어야 읽는다 — 사람 없는 자리에서 센다
select is(
  (select count(*)::int - (select n from audit0) from public.audit_log
    where table_name = 'worship_services' and action = 'UPDATE'),
  8,
  '순서가 바뀐 줄만 고친다(1~8부 중 자리가 그대로인 줄은 없다 — 8줄)'
);
set local role authenticated;
select ok(
  public.save_worship(pg_temp.seen(null),
    (select jsonb_agg(e) from jsonb_array_elements(pg_temp.rows(null)) e where e ->> 'name' <> '특별예배')),
  '줄을 뺀다'
);
select is((select count(*)::int from public.worship_services where department is null), 8, '목록에 없는 줄은 지운다');
reset role;
select is(
  (select count(*)::int - (select n from audit0) from public.audit_log
    where table_name = 'worship_services' and action = 'UPDATE'),
  8,
  '값이 그대로인 줄은 고치지 않는다(변경 이력이 늘지 않는다)'
);
set local role authenticated;
select is(
  public.save_worship(pg_temp.seen(null) || jsonb_build_array(jsonb_build_object('id', private.uuid_v7(), 'updated_at', now())),
    '[]'::jsonb),
  false,
  '화면을 연 뒤 무리가 바뀌었으면 저장하지 않는다'
);
select is((select count(*)::int from public.worship_services where department is null), 8, '저장하지 않았으면 그대로');
select ok(
  public.save_worship(pg_temp.seen('YOUNG_ADULT'),
                      jsonb_set(pg_temp.rows('YOUNG_ADULT'), '{1,place}', '"비전홀"'), 'YOUNG_ADULT'),
  '부서 무리도 고친다'
);
select is(
  (select place from public.worship_services where name = '수요 청년예배'), '비전홀', '부서 줄을 고쳤다'
);
select throws_ok(
  $$select public.save_worship(pg_temp.seen(null),
      pg_temp.rows(null) || jsonb_build_array(jsonb_build_object('id', null, 'day', 'SUNDAY', 'name', '',
                                                                 'starts_at', '10:00', 'place', 'x')))$$,
  '23514', null, '하나라도 막히면(빈 이름) 전부 되돌린다'
);
reset role;

-- ----------------------------------------------------------------------------
-- 예배 시간표 담당(영아부 범위) — 자기 부서 줄만
-- ----------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000f002","role":"authenticated"}', true);
select ok(
  public.save_worship(pg_temp.seen('INFANT'), jsonb_set(pg_temp.rows('INFANT'), '{0,starts_at}', '"11:00"'), 'INFANT'),
  '범위 안의 부서는 저장한다'
);
select is_empty(
  $$update public.worship_services set place = 'x' where department is null returning id$$,
  '범위가 정해져 있으면 장년 줄은 고치지 못한다'
);
select throws_ok(
  $$insert into public.worship_services (department, sort, day, name, starts_at, place)
    values ('MIDDLE', 9, 'SUNDAY', 'x', '10:00', 'x')$$,
  '42501', null, '범위 밖 부서 줄은 넣지 못한다'
);
reset role;
select is(
  (select starts_at from public.worship_services where department = 'INFANT'), '11:00'::time, '영아부 시간을 바꿨다'
);

-- ----------------------------------------------------------------------------
-- 영아부 담당(«다음세대 부서» 수정) — 예배 시간표 메뉴 권한 없이도 자기 부서 줄
-- ----------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000f003","role":"authenticated"}', true);
select ok(
  public.save_worship(pg_temp.seen('INFANT'),
                      pg_temp.rows('INFANT') || jsonb_build_array(jsonb_build_object(
                        'id', null, 'day', 'WEDNESDAY', 'name', '영아부 부모기도회', 'starts_at', '10:30',
                        'place', '사랑성전 1F', 'note', null)), 'INFANT'),
  '자기 부서에 줄을 더한다'
);
select is((select count(*)::int from public.worship_services where department = 'INFANT'), 2, '영아부 줄 2개');
select is_empty(
  $$delete from public.worship_services where department = 'MIDDLE' returning id$$,
  '다른 부서 줄은 지우지 못한다'
);
select throws_ok(
  $$insert into public.worship_services (sort, day, name, starts_at, place) values (9, 'SUNDAY', 'x', '10:00', 'x')$$,
  '42501', null, '장년 줄은 넣지 못한다'
);
reset role;

-- ----------------------------------------------------------------------------
-- 조회만
-- ----------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000f004","role":"authenticated"}', true);
select is_empty(
  $$update public.worship_services set place = 'x' returning id$$,
  '조회 권한만 있으면 고치지 못한다'
);
reset role;

-- ----------------------------------------------------------------------------
-- 다음세대 부서 저장(save_department)에 예배 줄을 함께
-- ----------------------------------------------------------------------------
insert into public.file_lists (id, menu_id)
select '00000000-0000-7000-8000-0000000ff001', m.id from public.menus m where m.area = 'ADMIN' and m.key = 'departments';
insert into public.departments (slug, ages, tagline, intro, photos_list_id)
values ('INFANT', '1~4세', '한 줄', '소개', '00000000-0000-7000-8000-0000000ff001');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000f003","role":"authenticated"}', true);
select is(
  public.save_department(
    'INFANT', (select updated_at from public.departments where slug = 'INFANT'), '0~4세', '한 줄', '소개', null,
    '00000000-0000-7000-8000-0000000ff001', '[]'::jsonb,
    '[]'::jsonb, pg_temp.seen('INFANT') || jsonb_build_array(jsonb_build_object('id', private.uuid_v7(), 'updated_at', now()))
  ),
  null,
  '예배 줄이 화면을 연 뒤 바뀌었으면 부서도 저장하지 않는다'
);
select is((select ages from public.departments where slug = 'INFANT'), '1~4세', '부서 칸 그대로');
select isnt(
  public.save_department(
    'INFANT', (select updated_at from public.departments where slug = 'INFANT'), '0~4세', '한 줄', '소개', null,
    '00000000-0000-7000-8000-0000000ff001', '[]'::jsonb,
    (select jsonb_agg(e) from jsonb_array_elements(pg_temp.rows('INFANT')) e where e ->> 'name' = '영아부'),
    pg_temp.seen('INFANT')
  ),
  null,
  '부서와 예배 줄을 함께 저장한다'
);
select is(
  (select array_agg(name) from public.worship_services where department = 'INFANT'), array['영아부'], '예배 줄을 바꿨다'
);
select isnt(
  public.save_department(
    'INFANT', (select updated_at from public.departments where slug = 'INFANT'), '0~5세', '한 줄', '소개', null,
    '00000000-0000-7000-8000-0000000ff001', '[]'::jsonb
  ),
  null,
  '예배 줄을 넘기지 않으면 부서만 저장한다'
);
reset role;
select is((select count(*)::int from public.worship_services where department = 'INFANT'), 1, '예배 줄은 그대로');

-- ----------------------------------------------------------------------------
-- 변경 이력 — «예배 시간표» 메뉴의 이력 권한
-- ----------------------------------------------------------------------------
select is(
  (select m.key from public.menus m where m.area = 'ADMIN' and m.key = 'worship'), 'worship', '«예배 시간표» 메뉴가 있다'
);

select * from finish();
rollback;
