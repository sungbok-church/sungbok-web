-- 시트지의 설교 영상 연결(save_resource_videos, 2026-12-08 점검) — 목록 그대로 맞추되 그대로인 줄은 건드리지 않고(이력이 «넣음 · 뺌»
-- 만), 한 트랜잭션이라 빼기만 되고 넣기가 막혀 반쯤 맞춰진 채로 남지 않는다. 부르는 사람의 권한으로 돈다(행 권한).
-- `pnpm db:test`. 로그인은 request.jwt.claims 의 sub 로 흉내 낸다. 모든 변경은 끝에서 되돌린다.
begin;
select * from no_plan();

-- 준비(postgres = 사람 없는 변경): e 시트지 수정 · r 시트지 조회만
insert into auth.users (id, email) values
  ('00000000-0000-7000-8000-00000000c001', 'rv-e@test.local'),
  ('00000000-0000-7000-8000-00000000c002', 'rv-r@test.local');
insert into public.groups (id, name) values
  ('00000000-0000-7000-8000-00000000c101', 'rv-editor'),
  ('00000000-0000-7000-8000-00000000c102', 'rv-reader');
insert into public.group_permissions (group_id, menu_id, action)
select g, m.id, a::public.permission_action
  from (values
    ('00000000-0000-7000-8000-00000000c101'::uuid, 'READ'),
    ('00000000-0000-7000-8000-00000000c101'::uuid, 'UPDATE'),
    ('00000000-0000-7000-8000-00000000c102'::uuid, 'READ')
  ) as v (g, a)
  join public.menus m on m.area = 'ADMIN' and m.key = 'resources';
insert into public.user_groups (user_id, group_id) values
  ('00000000-0000-7000-8000-00000000c001', '00000000-0000-7000-8000-00000000c101'),
  ('00000000-0000-7000-8000-00000000c002', '00000000-0000-7000-8000-00000000c102');

insert into public.file_lists (id, menu_id)
select '00000000-0000-7000-8000-00000000c201', m.id from public.menus m where m.area = 'ADMIN' and m.key = 'resources';
insert into public.resources (id, section, series_id, title, pages_list_id, status)
select '00000000-0000-7000-8000-00000000c301', 'SUNDAY', c.id, '시험 시트지',
       '00000000-0000-7000-8000-00000000c201', 'PUBLISHED'
  from public.categories c where c.group_key = 'RESOURCE_SUNDAY' order by c.sort limit 1;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000c001","role":"authenticated"}', true);

select lives_ok(
  $$select public.save_resource_videos('00000000-0000-7000-8000-00000000c301', '{AAAAAAAAAAA,BBBBBBBBBBB}')$$,
  'save_resource_videos: 수정 권한이면 잇는다'
);
select public.save_resource_videos('00000000-0000-7000-8000-00000000c301', '{BBBBBBBBBBB,CCCCCCCCCCC}');
select results_eq(
  $$select video_id from public.resource_videos where resource_id = '00000000-0000-7000-8000-00000000c301' order by 1$$,
  $$values ('BBBBBBBBBBB'), ('CCCCCCCCCCC')$$,
  'save_resource_videos: 목록에 없는 영상은 빼고 새 영상은 넣는다'
);
reset role;
select is(
  (select count(*)::int from public.audit_log
    where table_name = 'resource_videos' and parent_id = '00000000-0000-7000-8000-00000000c301'
      and changes ->> 'video_id' = 'BBBBBBBBBBB'),
  1,
  'save_resource_videos: 그대로인 영상은 건드리지 않는다(이력은 처음 넣은 한 건뿐)'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000c001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_resource_videos('00000000-0000-7000-8000-00000000c301', '{BBBBBBBBBBB,bad}')$$,
  '23514',
  null,
  'save_resource_videos: 넣기가 막히면(형식이 틀린 영상 id) 오류'
);
select results_eq(
  $$select video_id from public.resource_videos where resource_id = '00000000-0000-7000-8000-00000000c301' order by 1$$,
  $$values ('BBBBBBBBBBB'), ('CCCCCCCCCCC')$$,
  'save_resource_videos: 넣기가 막히면 앞의 빼기도 되돌린다(반쯤 맞춰진 채로 남지 않는다)'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-7000-8000-00000000c002","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_resource_videos('00000000-0000-7000-8000-00000000c301', '{DDDDDDDDDDD}')$$,
  '42501',
  null,
  'save_resource_videos: 조회 권한만 있으면 막힌다(행 권한)'
);
reset role;
select results_eq(
  $$select video_id from public.resource_videos where resource_id = '00000000-0000-7000-8000-00000000c301' order by 1$$,
  $$values ('BBBBBBBBBBB'), ('CCCCCCCCCCC')$$,
  'save_resource_videos: 막힌 저장은 아무것도 바꾸지 않는다'
);

select * from finish();
rollback;
