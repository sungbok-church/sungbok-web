-- 자동 생성 — `pnpm db:sync` 가 supabase/reference.sql 을 그대로 옮겼다. 손으로 고치지 않는다.

-- ============================================================================
-- 성복교회 웹 DB 초기 행 — 정본(SSOT)
-- ============================================================================
-- 구조는 supabase/schemas/schema.sql, 이 파일은 «처음부터 있어야 하는 행» 이다: 분류 묶음과 처음 분류 ·
-- 공통코드 묶음과 코드 · 관리자 메뉴 · 처음 그룹과 그 권한 · Storage 버킷 · 첫 관리자.
-- 이 파일을 고치면 `pnpm db:sync` 가 내용을 그대로 담은 변경 파일(<시각>_reference.sql)을 하나 더 만든다.
-- 그래서 **여러 번 돌려도 같은 결과**여야 하고, **화면에서 바꾼 값을 덮어쓰면 안 된다**:
--   · 메뉴: 구조(상위 · 기본 이름 · 주소 · 기능 · 잠김)만 맞추고 이름(label) · 사용 여부 · 순서는 처음 넣을 때만 정한다.
--   · 그룹: 없을 때만 만든다. 처음 권한도 그룹을 새로 만들 때만 준다(화면에서 뺀 권한이 되살아나지 않게).
--   · 분류 · 공통코드 묶음: 이름 · 순서(· 설명 · 잠김)를 맞춘다.
--   · 처음 분류 · 코드: 없을 때만 넣는다(화면에서 이름을 바꿨거나 같은 이름이 있으면 건너뛴다).
--     잠긴 공통코드(enum 과 같은 값)는 enum 값이 늘면 여기에 같이 더한다 — supabase/tests 가 어긋남을 잡는다.
-- 사람이 없는 변경이라 변경 이력에는 «시스템» 으로 남는다.
-- 홈페이지 메뉴(area = SITE)는 아래 «홈페이지 메뉴» — siteNav 와 같게 둔다.

-- ----------------------------------------------------------------------------
-- 분류(카테고리 · 칩) — 콘텐츠 › 분류 관리. 처음 분류는 지금 사이트에 있는 값이다.
-- ----------------------------------------------------------------------------

insert into public.category_groups (key, name, sort) values
  ('ANNOUNCEMENTS_CATEGORY', '주일광고 분류',                    10),
  ('GARDEN_CATEGORY',        '성복의 뜰 분류',                   20),
  ('ALBUM_CATEGORY',         '교회앨범 분류',                    30),
  ('RESOURCE_SUNDAY',        '설교 시트지 · 주일 강해',           40),
  ('RESOURCE_SERIES',        '설교 시트지 · 시리즈',              50),
  ('RESOURCE_SEASONAL',      '설교 시트지 · 가정 · 명절 · 절기',  60)
on conflict (key) do update set name = excluded.name, sort = excluded.sort;

insert into public.categories (group_key, slug, label, sort) values
  ('ANNOUNCEMENTS_CATEGORY', 'notice',               '주일광고',                      10),
  ('GARDEN_CATEGORY',        'revival',              '부흥집회',                      10),
  ('GARDEN_CATEGORY',        'church-news',          '교회소식',                      20),
  ('ALBUM_CATEGORY',         'church-event',         '교회행사',                      10),
  ('ALBUM_CATEGORY',         'next-generation',      '다음세대',                      20),
  ('RESOURCE_SUNDAY',        'acts',                 '사도행전 강해',                 10),
  ('RESOURCE_SERIES',        'death-heaven-hell',    '죽음, 그리고 천국과 지옥',      10),
  ('RESOURCE_SERIES',        'reviving-worship',     '우리를 살리는 예배',            20),
  ('RESOURCE_SERIES',        'pleasing-worship',     '하나님께서 기뻐 받으시는 예배', 30),
  ('RESOURCE_SERIES',        'spirit-power-fruit',   '성령의 능력, 성령의 열매',      40),
  ('RESOURCE_SERIES',        'reviving-small-group', '우리를 살리는 소그룹',          50),
  ('RESOURCE_SEASONAL',      'family-worship',       '가정예배',                      10),
  ('RESOURCE_SEASONAL',      'holiday',              '명절',                          20),
  ('RESOURCE_SEASONAL',      'feast',                '절기',                          30)
on conflict do nothing;

-- ----------------------------------------------------------------------------
-- 공통코드 — 시스템 › 코드 관리. 잠긴 묶음은 enum 과 같은 값이다(이름 · 순서만 화면에서 바꾼다).
-- ----------------------------------------------------------------------------

insert into public.code_groups (key, name, description, is_locked, sort) values
  ('STAFF_ROLE',      '직분',             '다음세대 부서 담당자 · 교회소개 › 섬기는 이들의 직분',                                         false, 10),
  ('CONTENT_STATUS',  '콘텐츠 상태',      '주보 · 주일광고 · 성복의 뜰 · 교회앨범 · 설교 시트지의 공개 여부',  true,  20),
  ('NEWCOMER_INTENT', '새가족 구분',      '새가족 접수의 종류',                                                  true,  30),
  ('NEWCOMER_STATUS', '새가족 처리 상태', '새가족 접수를 처리한 단계',                                           true,  40)
on conflict (key) do update set
  name = excluded.name, description = excluded.description, is_locked = excluded.is_locked, sort = excluded.sort;

insert into public.codes (group_key, code, label, sort) values
  ('STAFF_ROLE',      'PASTOR',      '목사',     10),
  ('STAFF_ROLE',      'EVANGELIST',  '전도사',   20),
  ('STAFF_ROLE',      'COORDINATOR', '간사',     30),
  ('CONTENT_STATUS',  'DRAFT',       '임시저장', 10),
  ('CONTENT_STATUS',  'PUBLISHED',   '게시',     20),
  ('NEWCOMER_INTENT', 'REGISTER',    '등록',     10),
  ('NEWCOMER_INTENT', 'INQUIRY',     '문의',     20),
  ('NEWCOMER_STATUS', 'NEW',         '접수',     10),
  ('NEWCOMER_STATUS', 'CONTACTED',   '연락함',   20),
  ('NEWCOMER_STATUS', 'DONE',        '완료',     30)
on conflict do nothing;

-- ----------------------------------------------------------------------------
-- 관리자 메뉴 — 홈페이지 구조를 따른다(2026-12-07, ADR 0035 · 설계 2026-12-07-admin-site-content-design 3.1).
-- 위쪽 줄(묶음 머리 · 묶음 밖 화면) → 그 아래 화면 순서로 넣는다. 묶음 머리 key 는 화면 key 와 겹치지 않게 site- · admin- 로 시작한다.
-- «홈페이지» 묶음(site-*) 다음에 «관리» 묶음(admin-*) — 왼쪽 메뉴의 구역 이름은 화면 코드(adminNav)가 key 로 정한다.
-- 순서(sort)는 처음 넣을 때 · 다른 묶음으로 옮길 때만 이 값으로 — 그 밖에는 메뉴 관리에서 바꾼 순서를 지킨다.
-- ----------------------------------------------------------------------------

with spec (key, parent_key, default_label, path, sort, is_locked, actions) as (
  values
    ('dashboard',            null, '대시보드',      '/admin',           0,  true,  '{}'::public.permission_action[]),
    -- «홈» — 홈 화면(구역 지도 · 표어 · 사진 띠, 2026-12-07)
    ('home',                 null, '홈',            '/admin/home',      5,  false, '{READ,UPDATE,HISTORY}'),
    -- 첫 화면(홈 히어로의 여러 모습) — 왼쪽 메뉴에는 없다(adminNav 의 NAV_HIDDEN), 홈 화면 1번 구역에서 들어간다
    ('home-hero',            null, '첫 화면',       '/admin/home-hero', 10, false, '{READ,CREATE,UPDATE,DELETE,HISTORY}'),
    ('site-about',           null, '교회소개',      null,               20, false, '{}'),
    ('site-worship',         null, '예배',          null,               30, false, '{}'),
    ('site-next-generation', null, '다음세대',      null,               40, false, '{}'),
    ('site-news',            null, '교회소식',      null,               50, false, '{}'),
    ('site-resources',       null, '자료실',        null,               60, false, '{}'),
    -- 찾아오시는 길(2026-12-07) — 주소 · 주차 · 대중교통 · 전화(꼬리말 · 홈 «처음 오신 분께» 도 같은 값)
    ('location',             null, '찾아오시는 길', '/admin/location',  65, false, '{READ,UPDATE,HISTORY}'),
    ('admin-newcomers',      null, '새가족',        null,               70, false, '{}'),
    ('admin-settings',       null, '사이트 설정',   null,               80, false, '{}'),
    ('admin-people',         null, '사용자 · 권한', null,               90, true,  '{}')
)
insert into public.menus (area, key, parent_id, default_label, path, sort, is_locked, actions)
select 'ADMIN', s.key, null, s.default_label, s.path, s.sort, s.is_locked, s.actions from spec s
on conflict (area, key) do update set
  sort          = case when public.menus.parent_id is distinct from excluded.parent_id
                       then excluded.sort else public.menus.sort end,
  parent_id     = excluded.parent_id,
  default_label = excluded.default_label,
  path          = excluded.path,
  is_locked     = excluded.is_locked,
  is_active     = public.menus.is_active or excluded.is_locked,
  actions       = excluded.actions;

with spec (key, parent_key, default_label, path, sort, is_locked, actions) as (
  values
    -- 원로 · 담임목사(2026-12-07) — 권한은 하나, 왼쪽 메뉴에는 «원로목사 · 담임목사» 두 줄(adminNavLinks)
    ('pastors',       'site-about',           '원로 · 담임목사', '/admin/pastors',     10, false,
       '{READ,UPDATE,HISTORY}'::public.permission_action[]),
    ('staff',         'site-about',           '섬기는 이들',   '/admin/staff',         20, false, '{READ,UPDATE,HISTORY}'),
    ('training',      'site-about',           '양육·훈련',     '/admin/training',      30, false, '{READ,UPDATE,HISTORY}'),
    ('history',       'site-about',           '연혁',          '/admin/history',       40, false, '{READ,UPDATE,HISTORY}'),
    -- 예배 영상(2026-12-04, 분류마다 카테고리 · 재생목록 — ADR 0034) — 공개 «예배» 메뉴가 곧 영상 페이지라 먼저
    ('worship-videos', 'site-worship',        '예배 영상',     '/admin/worship-videos', 10, false,
       '{READ,UPDATE,HISTORY}'::public.permission_action[]),
    ('worship',       'site-worship',         '예배 시간표',   '/admin/worship',       20, false,
       '{READ,UPDATE,HISTORY}'),
    ('departments',   'site-next-generation', '다음세대 부서', '/admin/departments',   10, false,
       '{READ,UPDATE,HISTORY}'),
    ('announcements', 'site-news',            '주일광고',      '/admin/announcements', 10, false,
       '{READ,CREATE,UPDATE,DELETE,PURGE,HISTORY}'),
    ('bulletin',      'site-news',            '주보',          '/admin/bulletin',      20, false,
       '{READ,CREATE,UPDATE,DELETE,PURGE,HISTORY}'),
    ('garden',        'site-news',            '성복의 뜰',     '/admin/garden',        30, false,
       '{READ,CREATE,UPDATE,DELETE,PURGE,HISTORY}'),
    ('album',         'site-news',            '교회앨범',      '/admin/album',         40, false,
       '{READ,CREATE,UPDATE,DELETE,PURGE,HISTORY}'),
    ('resources',     'site-resources',       '설교 시트지',   '/admin/resources',     10, false,
       '{READ,CREATE,UPDATE,DELETE,PURGE,HISTORY}'),
    ('newcomers',     'admin-newcomers',      '접수',          '/admin/newcomers',     10, false,
       '{READ,UPDATE,EXPORT,PURGE,HISTORY}'),
    -- 새가족 안내(2026-12-07) — 홈 «처음 오신 분께» · 등록·문의 창 «새가족 과정 안내»
    ('newcomer-guide', 'admin-newcomers',     '안내',          '/admin/newcomer-guide', 20, false,
       '{READ,UPDATE,HISTORY}'),
    ('brand',         'admin-settings',       '로고 · 파비콘', '/admin/brand',         10, false,
       '{READ,UPDATE,HISTORY}'),
    ('menus',         'admin-settings',       '메뉴 관리',     '/admin/menus',         20, true,
       '{READ,UPDATE,HISTORY}'),
    -- 분류 · 코드 관리는 왼쪽 메뉴에 그리지 않는다(adminNav 의 NAV_HIDDEN) — 행은 권한 규칙이 본다
    ('categories',    'admin-settings',       '분류 관리',     '/admin/categories',    30, false,
       '{READ,CREATE,UPDATE,DELETE,HISTORY}'),
    ('codes',         'admin-settings',       '코드 관리',     '/admin/codes',         40, false,
       '{READ,CREATE,UPDATE,DELETE,HISTORY}'),
    ('users',         'admin-people',         '사용자',        '/admin/users',         10, true,
       '{READ,CREATE,UPDATE,DELETE,HISTORY}'),
    ('groups',        'admin-people',         '그룹 · 권한',   '/admin/groups',        20, true,
       '{READ,CREATE,UPDATE,DELETE,HISTORY}')
)
insert into public.menus (area, key, parent_id, default_label, path, sort, is_locked, actions)
select 'ADMIN', s.key, p.id, s.default_label, s.path, s.sort, s.is_locked, s.actions
  from spec s
  join public.menus p on p.area = 'ADMIN' and p.key = s.parent_key
on conflict (area, key) do update set
  sort          = case when public.menus.parent_id is distinct from excluded.parent_id
                       then excluded.sort else public.menus.sort end,
  parent_id     = excluded.parent_id,
  default_label = excluded.default_label,
  path          = excluded.path,
  is_locked     = excluded.is_locked,
  is_active     = public.menus.is_active or excluded.is_locked,
  actions       = excluded.actions;

-- 예전 묶음 머리(하는 일 종류 — 콘텐츠 · 사이트 화면 · 접수 · 시스템)는 지운다(2026-12-07). 화면은 위에서 새 묶음으로 옮겼고,
-- 묶음 머리에는 권한이 없다(actions 가 비어 권한 줄이 없다).
delete from public.menus where area = 'ADMIN' and key in ('content', 'site-screens', 'intake', 'system');

-- 전체 «변경 이력» 화면은 없앴다(2026-11-26, 사용자 결정 — 이력은 각 화면의 «변경 이력» 창에서 그 글만). 메뉴와 그 권한을 지운다.
delete from public.menus where area = 'ADMIN' and key = 'audit';

-- ----------------------------------------------------------------------------
-- 홈페이지 메뉴(설계 6.5) — 코드로 만든 페이지는 코드(src/shared/config/siteNav.ts)가 정본이고, 여기 줄은 화면에서 덮어쓸
-- 이름 · 순서 · 사용 여부의 자리다. siteNav 와 같아야 한다(siteMenuSeed.test.ts 가 잠근다). 영상 분류(예배 › 금요 등)는
-- 화면에서 더하고 지우므로 여기 없다 — 맨 아래 «처음 한 번» 만(ADR 0034). 잠김 = 홈이 고정 링크로 가리키는 곳
-- (찾아오시는 길 · 교회소식 › 주일광고 · 예배 › 주일예배 · 다음세대 8부서와 그 상위).
-- ----------------------------------------------------------------------------

with spec (key, default_label, path, sort, is_locked) as (
  values
    ('about', '교회소개', '/about', 10, false),
    ('worship', '예배', '/worship', 20, true),
    ('next-generation', '다음세대', '/next-generation', 30, true),
    ('news', '교회소식', '/news', 40, true),
    ('resources', '자료실', '/resources', 50, false),
    ('location', '찾아오시는 길', '/location', 60, true)
)
insert into public.menus (area, key, parent_id, default_label, path, sort, is_locked)
select 'SITE', s.key, null, s.default_label, s.path, s.sort, s.is_locked from spec s
on conflict (area, key) do update set
  default_label = excluded.default_label,
  path          = excluded.path,
  is_locked     = excluded.is_locked,
  is_active     = public.menus.is_active or excluded.is_locked;

with spec (key, parent_key, default_label, path, sort, is_locked) as (
  values
    ('about-pastor-emeritus', 'about', '원로목사', '/about/pastor-emeritus', 10, false),
    ('about-pastor', 'about', '담임목사', '/about/pastor', 20, false),
    ('about-staff', 'about', '섬기는 이들', '/about/staff', 30, false),
    ('about-training', 'about', '양육·훈련', '/about/training', 40, false),
    ('about-history', 'about', '연혁', '/about/history', 50, false),
    ('worship-sunday', 'worship', '주일예배', '/worship/sunday', 10, true),
    ('next-generation-infant', 'next-generation', '영아부', '/next-generation/infant', 10, true),
    ('next-generation-kindergarten', 'next-generation', '유치부', '/next-generation/kindergarten', 20, true),
    ('next-generation-lower-elementary', 'next-generation', '유년부', '/next-generation/lower-elementary', 30, true),
    ('next-generation-elementary', 'next-generation', '초등부', '/next-generation/elementary', 40, true),
    ('next-generation-middle', 'next-generation', '중등부', '/next-generation/middle', 50, true),
    ('next-generation-high', 'next-generation', '고등부', '/next-generation/high', 60, true),
    ('next-generation-young-adult', 'next-generation', '청년부', '/next-generation/young-adult', 70, true),
    ('next-generation-english', 'next-generation', '영어예배부', '/next-generation/english', 80, true),
    ('news-announcements', 'news', '주일광고', '/news/announcements', 10, true),
    ('news-bulletin', 'news', '주보', '/news/bulletin', 20, false),
    ('news-garden', 'news', '성복의 뜰', '/news/garden', 30, false),
    ('news-album', 'news', '교회앨범', '/news/album', 40, false),
    ('resources-sunday-sermon', 'resources', '주일 설교 시트지', '/resources/sunday-sermon', 10, false),
    ('resources-series-sermon', 'resources', '시리즈 설교 시트지', '/resources/series-sermon', 20, false),
    ('resources-seasonal-sermon', 'resources', '가정·명절·절기 설교 시트지', '/resources/seasonal-sermon', 30, false)
)
insert into public.menus (area, key, parent_id, default_label, path, sort, is_locked)
select 'SITE', s.key, p.id, s.default_label, s.path, s.sort, s.is_locked
  from spec s
  join public.menus p on p.area = 'SITE' and p.key = s.parent_key
on conflict (area, key) do update set
  parent_id     = excluded.parent_id,
  default_label = excluded.default_label,
  path          = excluded.path,
  is_locked     = excluded.is_locked,
  is_active     = public.menus.is_active or excluded.is_locked;

-- 분류 종류(ADR 0034) — 예배 밑에는 화면에서 영상 분류를 더한다. 주일예배는 영상 분류(잠김 — 홈 · 자료실이 가리킨다).
update public.menus set child_kinds = '{VIDEO}' where area = 'SITE' and key = 'worship';
update public.menus set kind = 'VIDEO' where area = 'SITE' and key = 'worship-sunday';

-- 처음 한 번(카테고리가 하나도 없을 때) — 예배 분류 4개와 카테고리 · 재생목록(2026-12-02 기존 홈페이지 예배 게시판과 대조,
-- 카테고리는 지금 화면과 같게 — 주일예배는 «주일 예배 설교» 하나). 그 뒤로는 «예배 영상» 화면에서 고치거나 지운 것을 되살리지
-- 않는다. 금요 · 특별 · 수요새벽은 예전에 코드 페이지 줄로 있었다 — 영상 분류로 바꾼다.
do $$
begin
  if exists (select 1 from public.video_categories) then
    return;
  end if;
  insert into public.menus (area, key, parent_id, default_label, path, sort, kind)
  select 'SITE', 'worship-' || v.slug, p.id, v.label, '/worship/' || v.slug, v.sort, 'VIDEO'
    from (values
      ('friday',  '금요 생수의 강·월삭예배', 20),
      ('special', '특별집회·행사',            30),
      ('weekday', '수요·새벽·주일5부',        40)
    ) as v (slug, label, sort)
    join public.menus p on p.area = 'SITE' and p.key = 'worship'
  on conflict (area, key) do update set kind = 'VIDEO';
  insert into public.video_categories (menu_id, name, sort)
  select m.id, v.name, v.sort
    from (values
      ('worship-sunday',  '주일예배',       10),
      ('worship-friday',  '금요 생수의 강', 10),
      ('worship-friday',  '월삭예배',       20),
      ('worship-special', '특별집회·행사',  10),
      ('worship-weekday', '새벽예배',       10),
      ('worship-weekday', '수요·주일5부',   20)
    ) as v (key, name, sort)
    join public.menus m on m.area = 'SITE' and m.key = v.key;
  insert into public.video_playlists (menu_id, category_id, playlist_id, sort)
  select c.menu_id, c.id, v.playlist_id, 10
    from (values
      ('worship-sunday',  '주일예배',       'PLE3XUsm60vXSn-fvZtoUk-VrDlESt0jDJ'),
      ('worship-friday',  '금요 생수의 강', 'PLE3XUsm60vXReuAeLlqN54aIFNDyQl8yZ'),
      ('worship-friday',  '월삭예배',       'PLE3XUsm60vXQS7HcbZ2unTf-nZfjLWXsQ'),
      ('worship-special', '특별집회·행사',  'PLE3XUsm60vXQIhfSvF57R--X8IP4EfWOh'),
      ('worship-weekday', '새벽예배',       'PLE3XUsm60vXTx8rr94k4rogJT49esdsAy'),
      ('worship-weekday', '수요·주일5부',   'PLE3XUsm60vXTP1fQoyGAlSCyGlHHQKnc7')
    ) as v (key, name, playlist_id)
    join public.menus m on m.area = 'SITE' and m.key = v.key
    join public.video_categories c on c.menu_id = m.id and c.name = v.name;
end
$$;

-- ----------------------------------------------------------------------------
-- 홈 화면 한 줄(2026-12-07) — 없을 때만 만든다(처음 값은 표의 기본값).
-- ----------------------------------------------------------------------------

-- 홈 화면이 처음 생길 때 한 번만(아래 home_page 줄이 아직 없을 때) — 첫 화면(홈 히어로)을 볼 · 고칠 수 있던 그룹에 홈 화면도
-- 같은 만큼(2026-12-07). 뒤에 화면에서 «홈» 권한을 빼도 다음 마이그레이션이 되살리지 않는다.
insert into public.group_permissions (group_id, menu_id, action)
select gp.group_id, home.id, gp.action
  from public.group_permissions gp
  join public.menus hero on hero.id = gp.menu_id and hero.area = 'ADMIN' and hero.key = 'home-hero'
  join public.menus home on home.area = 'ADMIN' and home.key = 'home'
 where gp.action in ('READ', 'UPDATE', 'HISTORY')
   and not exists (select 1 from public.home_page)
on conflict do nothing;

insert into public.home_page (singleton)
select true
 where not exists (select 1 from public.home_page);

-- ----------------------------------------------------------------------------
-- 새가족 안내 한 줄(2026-12-07) — 없을 때만 만든다. 처음 값은 코드(FirstVisit/data.ts)에 있던 그대로.
-- ----------------------------------------------------------------------------

-- 새가족 안내가 처음 생길 때 한 번만 — 새가족 접수를 볼 수 있던 그룹에 안내도(조회 → 조회, 처리 → 수정 · 이력 → 이력).
-- 안내는 새가족 담당자가 고치는 것이라(설계 3.4). 뒤에 화면에서 빼도 다음 마이그레이션이 되살리지 않는다.
insert into public.group_permissions (group_id, menu_id, action)
select gp.group_id, guide.id, gp.action
  from public.group_permissions gp
  join public.menus intake on intake.id = gp.menu_id and intake.area = 'ADMIN' and intake.key = 'newcomers'
  join public.menus guide on guide.area = 'ADMIN' and guide.key = 'newcomer-guide'
 where gp.action in ('READ', 'UPDATE', 'HISTORY')
   and not exists (select 1 from public.newcomer_guide)
on conflict do nothing;

insert into public.newcomer_guide (lead, steps, weeks)
select '등록부터 교구 편성까지, 새가족이 교회에 정착하는 과정을 안내합니다.',
       $json$[
         {"title": "등록카드", "desc": "교회에 소속되기 위한 등록카드를 작성합니다. 예배당 내 안내위원의 안내를 받으실 수 있습니다."},
         {"title": "담당교역자 만남", "desc": "새가족 담당교역자와 만나 신앙상담과 교회에 대한 간략한 소개를 받습니다."},
         {"title": "새가족 심방", "desc": "등록을 마친 후 이른 시일 내 가정을 심방합니다."},
         {"title": "새가족 5주 과정", "desc": "5주 과정(새생명의 길·새생활의 길)을 통해 하나님과 교회, 이웃을 알아갑니다."},
         {"title": "새가족 수료식", "desc": "5주 과정을 마친 분들은 수료식을 통해 각 교구로 편성됩니다."},
         {"title": "교구 편성", "desc": "상황에 맞는 교구로 편성되어 새로운 가족들과 교제하며 신앙이 성장하도록 돕습니다."}
       ]$json$::jsonb,
       $json$[
         {"title": "교회 소개", "desc": "성복교회의 목회자와 기관, 부서 등을 소개합니다."},
         {"title": "우리가 믿는 하나님", "desc": "창조주 성부, 구원자 성자, 구원을 완성하시는 성령 하나님을 배웁니다."},
         {"title": "우리가 믿는 성경", "desc": "성경이 무엇인지 배워 인생을 살아가는 기준을 세웁니다."},
         {"title": "우리가 섬기는 교회", "desc": "공동체인 교회를 배우고 좋은 구성원이 되기 위해 훈련합니다."},
         {"title": "우리의 신앙생활", "desc": "기독교인의 삶과 신앙생활의 어려움을 이기는 힘을 배웁니다."}
       ]$json$::jsonb
 where not exists (select 1 from public.newcomer_guide);

-- ----------------------------------------------------------------------------
-- 원로 · 담임목사 두 줄(2026-12-07) — 없을 때만 만든다. 처음 값은 코드(PastorIntro/pastors.ts)에 있던 그대로 — 인사말은 빈 줄이
-- 문단, 줄바꿈이 줄. 사진 · 서명은 묶음 없이(화면이 레포의 그림). 처음 생길 때 한 번 «교역자» 에 이 메뉴의 권한을 준다.
-- ----------------------------------------------------------------------------

insert into public.group_permissions (group_id, menu_id, action)
select g.id, m.id, a.action
  from public.groups g
  join public.menus m on m.area = 'ADMIN' and m.key = 'pastors'
  cross join lateral unnest(m.actions) as a (action)
 where g.key = 'pastors'
   and not exists (select 1 from public.pastors)
on conflict do nothing;

insert into public.pastors (role, name, salutation, headline, greeting)
select v.role::public.pastor_role, v.name, '할렐루야!', v.headline, v.greeting
  from (values
    ('LEAD', '이요셉', '예수님의 이름으로 환영합니다.',
     E'성복교회의 모든 가족들은\n예배를 통해 예수님의 은혜를 전 인격적으로 경험하고\n말씀 교제를 통해 성령 안에서 삶의 소망을 회복하여\n진정한 자유를 누립니다.\n\n'
     || E'전도와 선교를 통해 하늘의 기쁨과 행복을 세상에 나누고\n다음 세대를 거룩하게 세워 세상을 변화시켜 나갑니다.\n이러한 아름다운 공동체에 여러분들을 초대합니다.\n\n'
     || E'언제나 하나님의 축복과 예수님의 은혜와 성령님의 평강이\n여러분들의 인생 가운데 온전히 임하시길 진심으로 기원합니다.'),
    ('EMERITUS', '이태희', '성복교회 홈페이지에 방문하여 주신 여러분들을 주님의 이름으로 환영합니다.',
     E'지금까지 하나님의 인도하심으로 부흥 성장해 온 저희 성복교회는\n지친 인생 속에서 잠시 쉬어갈 수 있는 쉼터가 되어드릴 것이며\n예수 그리스도로 말미암아 천국에 이르는 구원의 방주가 될 것입니다.\n\n'
     || E'성복교회는 언제나 열려있습니다.\n성복교회는 여러분을 기다리고 있습니다.\n여러분을 환영합니다.\n여러분들의 심령과 가정과 일터 위에\n하나님의 크신 은혜와 축복이 충만하기를 축원합니다.')
  ) as v (role, name, headline, greeting)
 where not exists (select 1 from public.pastors);

-- ----------------------------------------------------------------------------
-- 섬기는 이들 · 양육·훈련 한 줄씩(2026-12-07) — 없을 때만 만든다. 처음 값은 코드(StaffList/staff.ts · TrainingPath/courses.ts)에
-- 있던 그대로 — 사진은 묶음 없이 legacy(레포 사진 이름). 처음 생길 때 한 번 «교역자» 에 이 메뉴들의 권한을 준다.
-- ----------------------------------------------------------------------------

insert into public.group_permissions (group_id, menu_id, action)
select g.id, m.id, a.action
  from public.groups g
  join public.menus m on m.area = 'ADMIN' and m.key = 'staff'
  cross join lateral unnest(m.actions) as a (action)
 where g.key = 'pastors'
   and not exists (select 1 from public.staff_page)
on conflict do nothing;

insert into public.staff_page (members)
select $json$[
         {"role": "PASTOR", "name": "이원효", "duties": ["수석목사", "4교구"], "photo": null, "legacy": "lee-wonhyo"},
         {"role": "PASTOR", "name": "조정한", "duties": ["5교구", "실버대학", "미디어"], "photo": null, "legacy": "cho-junghan"},
         {"role": "PASTOR", "name": "김정한", "duties": ["교육부 총괄", "청년부"], "photo": null, "legacy": "kim-junghan"},
         {"role": "PASTOR", "name": "김민기", "duties": ["2교구"], "photo": null, "legacy": "kim-minki"},
         {"role": "PASTOR", "name": "박병욱", "duties": ["3교구", "고등부"], "photo": null, "legacy": "park-byungwook"},
         {"role": "PASTOR", "name": "최원재", "duties": ["1교구", "중등부"], "photo": null, "legacy": "choi-wonjae"},
         {"role": "PASTOR", "name": "임경일", "duties": ["찬양 디렉터"], "photo": null, "legacy": "lim-kyungil"},
         {"role": "EVANGELIST", "name": "최미정", "duties": ["1-6교구"], "photo": null, "legacy": "choi-mijung"},
         {"role": "EVANGELIST", "name": "최주찬", "duties": ["초등부", "영어예배부"], "photo": null, "legacy": "choi-juchan"},
         {"role": "COORDINATOR", "name": "심흥숙", "duties": ["1교구"], "photo": null, "legacy": "shim-heungsook"},
         {"role": "COORDINATOR", "name": "양영복", "duties": ["2교구"], "photo": null, "legacy": "yang-youngbok"},
         {"role": "COORDINATOR", "name": "정화경", "duties": ["3교구"], "photo": null, "legacy": "jung-hwakyung"},
         {"role": "COORDINATOR", "name": "이옥근", "duties": ["4교구", "유치부 부장"], "photo": null, "legacy": "lee-okgeun"},
         {"role": "COORDINATOR", "name": "신미자", "duties": ["5교구"], "photo": null, "legacy": "shin-mija"},
         {"role": "COORDINATOR", "name": "이진희", "duties": ["영아부", "행정"], "photo": null, "legacy": "lee-jinhee"},
         {"role": "COORDINATOR", "name": "이명화", "duties": ["유치부"], "photo": null, "legacy": "lee-myunghwa"},
         {"role": "COORDINATOR", "name": "천지현", "duties": ["유년부", "예배지원"], "photo": null, "legacy": "chun-jihyun"}
       ]$json$::jsonb
 where not exists (select 1 from public.staff_page);

-- 직분 통일(2026-12-08, ADR 0037) — 명단의 직분은 공통코드 STAFF_ROLE 의 id(role_id) 하나다(다음세대 담당자와 같은 직분 — 코드
-- 관리에서 이름 · 순서를 고치면 섬기는 이들에도 보인다). 위의 처음 명단과 옛 줄은 글자(role: PASTOR …)라 여기서 role_id 로 바꾸고
-- role 을 지운다. 옛 글자가 남은 줄이 있을 때만, 그 줄들의 직분을 모두 찾을 수 있을 때만 바꾼다(여러 번 돌려도 같다 · 못 찾는
-- 직분이 있으면 그대로 두어 사람이 빠지지 않게). role_id 가 이미 있는 줄은 그 값을 지킨다.
update public.staff_page s
   set members = (
     select coalesce(jsonb_agg(
              (x.m - 'role') || jsonb_build_object('role_id', coalesce(x.m ->> 'role_id', c.id::text))
              order by x.o), '[]'::jsonb)
       from jsonb_array_elements(s.members) with ordinality as x (m, o)
       left join public.codes c on c.group_key = 'STAFF_ROLE' and c.code = x.m ->> 'role'
   )
 where exists (select 1 from jsonb_array_elements(s.members) m where m ? 'role')
   and not exists (
     select 1 from jsonb_array_elements(s.members) m
      where not m ? 'role_id'
        and not exists (select 1 from public.codes c where c.group_key = 'STAFF_ROLE' and c.code = m ->> 'role')
   );

insert into public.group_permissions (group_id, menu_id, action)
select g.id, m.id, a.action
  from public.groups g
  join public.menus m on m.area = 'ADMIN' and m.key = 'training'
  cross join lateral unnest(m.actions) as a (action)
 where g.key = 'pastors'
   and not exists (select 1 from public.training_page)
on conflict do nothing;

insert into public.training_page (stages)
select $json$[
         {"title": "기초코스", "courses": [{"name": "새가족 훈련", "weeks": 5, "description": "새로 방문하신 교우와 한가족이 되기 위한 훈련 과정입니다. 훈련을 통해 교회를 소개받고 교구에 배정되며, 복음의 기초를 쌓게 됩니다."}]},
         {"title": "성장코스", "courses": [{"name": "일대일 양육", "weeks": 16, "description": "일대일 리더와 함께하는 훈련과정입니다. 훈련을 통해서 복음의 핵심을 배우고 신앙인의 삶을 함께 살아보며 체득하는 시간입니다. 또한 일대일 양육을 통해 평생을 동역하게 될 신앙의 동역자를 만나는 귀한 경험을 하게 될 것입니다."}]},
         {"title": "섬김코스", "courses": [{"name": "교사대학", "weeks": 8, "description": "교육부서의 선생님들과 리더들을 세우기 위한 훈련과정입니다. 훈련을 통해 학습자를 이해하고 교수자로서 개발되며, 소그룹 진행과 소통 방법 등을 연습합니다. 훈련을 마치게 되면 맡겨진 영혼들을 사랑으로 품고 믿음의 도약을 돕는 교사로 설 수 있게 됩니다."}, {"name": "임직자 학교", "weeks": 8, "description": "임직자들을 길러내기 위한 훈련과정입니다. 훈련으로 교회를 섬기고 이끌 귀한 리더십을 세웁니다. 교회의 임직자가 되기 위해서 예배와 기도로 다른 이들의 본이 되며, 말씀을 통해 하나님을 배우고, 형제자매에게 사랑을 실천합니다."}]}
       ]$json$::jsonb
 where not exists (select 1 from public.training_page);

-- ----------------------------------------------------------------------------
-- 연혁 한 줄(2026-12-17) — 없을 때만 만든다. 쪽마다 시대(era — 벽 사진 위의 «1979–2000년대» 같은 구분). 처음 값은 교회 벽 «성복의 역사적 발자취» 를 찍은 사진에서 옮긴 것(코드의
-- historyDefaults.ts 와 같다 — 내용은 2026-12-17 교회 한글 파일 기준) — 사진은 묶음 없이 legacy(벽을 찍은 레포 사진 이름). 처음 생길 때 한 번 «교역자» 에 권한을 준다.
-- ----------------------------------------------------------------------------

insert into public.group_permissions (group_id, menu_id, action)
select g.id, m.id, a.action
  from public.groups g
  join public.menus m on m.area = 'ADMIN' and m.key = 'history'
  cross join lateral unnest(m.actions) as a (action)
 where g.key = 'pastors'
   and not exists (select 1 from public.history_page)
on conflict do nothing;

insert into public.history_page (pages)
select $json$[
         {"photo": null, "legacy": "wall-1", "era": "1979 — 2000", "alt": "성전 기공예배 · 굴착기 · 찬양대 · 공사 중인 성전", "years": [{"year": 1979, "joined": false, "entries": [{"date": "4.8", "text": "서울시 동대문구 답십리동 35번지에 성복교회 창립", "note": "창립자 : 이태희 목사"}]}, {"year": 1980, "joined": true, "entries": [{"date": "4.12", "text": "창립 1주년 감사예배 및 임직식", "note": ""}, {"date": "9.9", "text": "권병근 전도사 목사 안수", "note": ""}]}, {"year": 1981, "joined": false, "entries": [{"date": "9.29", "text": "성전 기공예배(서울시 동대문구 장안3동 453-3)", "note": ""}]}, {"year": 1982, "joined": true, "entries": [{"date": "1.3", "text": "이태희 목사 위임투표를 위한 공동의회", "note": ""}, {"date": "3.1", "text": "답십리동에서 장안3동 새 성전으로 이전", "note": ""}, {"date": "3.7", "text": "안수집사 및 권사투표를 위한 공동의회(피택자)", "note": ""}, {"date": "4.12", "text": "새 성전 입당예배 및 목사위임, 안수집사 권사 임직식", "note": "목사위임 : 이태희"}, {"date": "9.9", "text": "이경희 최동우 전도사 목사안수(평양노회)", "note": ""}]}, {"year": 1983, "joined": false, "entries": [{"date": "2.6", "text": "권사투표를 위한 공동의회", "note": ""}, {"date": "7.3", "text": "장로 및 안수집사 투표를 위한 공동의회", "note": ""}, {"date": "9.25", "text": "장로 재투표를 위한 공동의회", "note": ""}]}, {"year": 1984, "joined": true, "entries": [{"date": "1.1", "text": "3부 예배(오후 2시) 신설", "note": ""}, {"date": "2.19", "text": "당회장 이태희 목사 미국 린다비스타 대학에서 명예신학박사 학위수여", "note": ""}, {"date": "3.5", "text": "박춘근 장로, 시무장로를 위한 공동의회(가결)", "note": ""}, {"date": "4.2", "text": "창립 5주년 감사 예배 및 임직식", "note": ""}, {"date": "10.14", "text": "2개의 여전도회를 4개의 여전도회로 확대편성", "note": ""}, {"date": "10.21", "text": "1개의 남전도회를 2개의 남전도회로 확대편성", "note": ""}]}, {"year": 1985, "joined": false, "entries": [{"date": "2.3", "text": "유봉호 강도사 부임", "note": ""}, {"date": "2.8~3.21", "text": "당회장 이태희 목사 성지순례", "note": ""}, {"date": "4.23", "text": "당회장 이태희 목사 제 65회 함북노회에서 노회장으로 피선", "note": ""}, {"date": "10.22", "text": "김봉일 목사 독일 선교사로 파송", "note": ""}]}, {"year": 1986, "joined": true, "entries": [{"date": "1.26", "text": "안수집사 및 권사투표를 위한 공동의회", "note": ""}, {"date": "4.15", "text": "창립 7주년 기념예배 및 임직식", "note": ""}, {"date": "4.2", "text": "당회장 이태희 목사 함동노회 노회장으로 피선", "note": ""}, {"date": "7.31", "text": "동대문구 장안2동 332-5에 새성전 부지 구입(308평)", "note": ""}, {"date": "11.9", "text": "2개의 남전도회를 3개의 남전도회로 확대편성", "note": ""}]}, {"year": 1987, "joined": false, "entries": [{"date": "1.1", "text": "김동형 목사(교육,심방)부임, 임창혁 목사(교육,심방)부임", "note": ""}, {"date": "7.30", "text": "동대문구 장안2동 332-5 새 성전으로 이전(총건평 1,100평)", "note": ""}, {"date": "10.22", "text": "한동훈 강도사 함동노회에서 목사안수", "note": ""}]}, {"year": 1988, "joined": true, "entries": [{"date": "4.4", "text": "새성전 입당 및 창립 9주년 기념 예배", "note": ""}, {"date": "9.6", "text": "이용희 강도사 함동노회에서 목사안수", "note": ""}, {"date": "10.3", "text": "장로, 안수집사, 권사투표를 위한 공동의회", "note": ""}]}]},
         {"photo": null, "legacy": "wall-2", "era": "1979 — 2000", "alt": "찬송가 경연대회 · 1982년 성전 · 여름 행사", "years": [{"year": 1989, "joined": false, "entries": [{"date": "4.1", "text": "창립10주년 기념예배 및 임직식", "note": ""}, {"date": "5.27", "text": "당회장 이태희 목사 대한 예수교 장로회(합동) 부흥사회 회장 취임", "note": ""}, {"date": "5.29", "text": "전영범 전도사 필리핀 선교사로 파송", "note": ""}, {"date": "8.13", "text": "안수집사투표를 위한 공동의회", "note": ""}, {"date": "10.1", "text": "교회 주차장 대지 구입(50평)", "note": ""}, {"date": "11.19", "text": "4개 남전도회에서 6개 남전도회로 확대편성", "note": ""}, {"date": "11.26", "text": "8개의 여전도회에서 19개 여전도회로 확대편성", "note": ""}]}, {"year": 1990, "joined": true, "entries": [{"date": "4.23", "text": "창립11주년 기념예배 및 임직식", "note": ""}, {"date": "12.19", "text": "6개의 남전도회에서 10개의 남전도회로 확대편성", "note": ""}, {"date": "12.19", "text": "19개의 여전도회에서 25개의 여전도회로 확대편성", "note": ""}]}, {"year": 1991, "joined": false, "entries": [{"date": "3.8", "text": "당회장 이태희 목사 한국기독교부흥사협의회 회장 취임예배", "note": ""}, {"date": "5.21", "text": "창립 12주년 기념예배 및 전교인 체육대회 실시", "note": ""}, {"date": "9.16", "text": "독수리 성복교회 기공예배", "note": ""}]}, {"year": 1992, "joined": true, "entries": [{"date": "4.26", "text": "이용희 목사 러시아 선교사로 파송", "note": ""}, {"date": "6.7", "text": "김윤생 목사 부목사로 부임", "note": ""}, {"date": "6.15", "text": "전영범 선교사 서울노회에서 목사안수", "note": ""}, {"date": "11.22", "text": "이서국 협동목사 부임", "note": ""}]}, {"year": 1993, "joined": false, "entries": [{"date": "7.11", "text": "전영범 선교사 귀국 및 수동금식기도원 원목으로 임명", "note": ""}, {"date": "7.19", "text": "수동금식기도원 개원", "note": ""}, {"date": "10.5", "text": "이균수, 박금일, 여국근 강도사 함동노회에서 목사안수", "note": ""}]}, {"year": 1994, "joined": true, "entries": [{"date": "5.5", "text": "교회창립 15주년 기념예배 및 전교인 체육대회", "note": ""}, {"date": "5.29", "text": "홍덕표 전도사 일본선교사로 파송", "note": ""}, {"date": "10.4", "text": "오재찬 강도사 함동노회에서 목사안수", "note": ""}, {"date": "11.3", "text": "수동금식기도원 대성전 기공예배 당회장 이태희 목사", "note": "민족복음화 운동본부 본부장 취임, 손명근 선교목사 터키 선교사로 파송"}, {"date": "12.11", "text": "김상배 목사(교구) 부임", "note": ""}]}, {"year": 1995, "joined": false, "entries": [{"date": "2.26", "text": "수동세계선교교회 창립(필리핀, 방글라데시, 파키스탄, 네팔)", "note": ""}, {"date": "3.5", "text": "장로, 안수집사, 권사투표를 위한 공동의회", "note": ""}, {"date": "4.16", "text": "당회장 이태희 목사 장한평 지역 부활절 새벽 연합예배 인도", "note": ""}, {"date": "5.7", "text": "창립 16주년 감사예배 및 임직식", "note": ""}, {"date": "7.2", "text": "이용희 선교사 귀국 및 부목사로 부임", "note": ""}, {"date": "7.28", "text": "수동금식기도원 창립 2주년 기념 및 대성전 입당예배", "note": ""}, {"date": "10.10", "text": "최문진 강대석 전도사 함동노회에서 강도사 인허", "note": ""}, {"date": "12.31", "text": "오재찬 목사 캐나다 선교사로 파송", "note": ""}]}, {"year": 1996, "joined": true, "entries": [{"date": "10.9", "text": "제21차 함동노회 정기총회시 이중언 전도사 강도사 인허", "note": ""}, {"date": "11.3", "text": "장로, 안수집사, 권사투표를 위한 공동의회", "note": ""}]}]},
         {"photo": null, "legacy": "wall-3", "era": "1979 — 2000", "alt": "1982년 성전 · 성탄 · 기념예배 · 성복교회 건물", "years": [{"year": 1997, "joined": false, "entries": [{"date": "2.9", "text": "최정호, 이숙자(터키, 루마니아 선교사로 파송) 최세진, 홍수정,", "note": "서순범 (가나 선교사로 파송)"}, {"date": "2.23", "text": "당회장 이태희 목사 함동노회에서 노회장으로 재선", "note": "최성 목사(교육) 부임, 윤대곤 목사(새가족) 부임"}, {"date": "4.8", "text": "당회장 이태희 목사 총신대 이사로 피선", "note": ""}, {"date": "4.13", "text": "창립18주년 감사예배 및 임직식", "note": ""}, {"date": "7.24", "text": "수동금식기도원 개원 4주년 기념예배", "note": ""}, {"date": "9.7", "text": "외국인을 위한 영어예배 시작", "note": ""}, {"date": "10.7", "text": "이중언 정성조 강도사 함동노회에서 목사안수", "note": ""}, {"date": "11.9", "text": "당회장 이태희 목사 청와대 예배 인도", "note": ""}, {"date": "12.8", "text": "한국교역자 목회학술원(원장 : 이태희 박사) 졸업예배", "note": ""}, {"date": "12.8~11", "text": "당회장 이태희 목사 총신대 이사로 피선", "note": ""}, {"date": "12.12", "text": "당회장 이태희 목사 사단법인 세계선교협의회 총재로 취임", "note": ""}, {"date": "12.14", "text": "김주현 목사(교구)부임", "note": ""}]}, {"year": 1998, "joined": false, "entries": [{"date": "3.9", "text": "당회장 이태희 목사 “총신대학교 선교대학원 부설 국제 신학연구원”", "note": "초대 이사장 취임"}, {"date": "4.13", "text": "김철규 강도사 함동노회에서 목사안수", "note": ""}, {"date": "7.12", "text": "특별임직식", "note": "장로(6대)취임 : 김종명"}, {"date": "7.20", "text": "수동금식기도원 개원 5주년 기념예배", "note": ""}, {"date": "8.17", "text": "당회장 이태희 목사 50개 부흥복음선교단체 협의기구인", "note": "“한국기독교 복음주의 총연맹” 제5대 상임의장에 선임"}, {"date": "11.1", "text": "당회장 이태희 목사 한국 인터넷 신학대학 이사장 취임", "note": ""}, {"date": "12.5", "text": "총신대학교 선교대학원 부설 국제신학대학원 수료식(이사장 이태희 박사)", "note": ""}]}, {"year": 1999, "joined": false, "entries": [{"date": "1.1", "text": "수동시니어타운, 노인복지회관, 선교센터 신축기공예배", "note": ""}, {"date": "2.14", "text": "이중언 목사(교구, 행정) 부임", "note": ""}, {"date": "3.21", "text": "박시우 목사 호주 중국 동포교회 선교사로 파송", "note": ""}, {"date": "4.18", "text": "창립 20주년 기념예배 및 이태희 목사 부흥성역 25주년 감사예배", "note": ""}, {"date": "7.4", "text": "당회장 이태희 목사 방송선교 개설(지역 유선 TV)", "note": ""}, {"date": "8.22", "text": "김미현 선교사(대만) 파송", "note": ""}, {"date": "9.29", "text": "당회장 이태희 목사 총회 전도부장 선출", "note": ""}, {"date": "11.28", "text": "장로, 안수집사, 권사투표를 위한 공동의회", "note": ""}]}, {"year": 2000, "joined": false, "entries": [{"date": "1.1", "text": "수동금식기도원을 수동기도원으로 개명", "note": ""}, {"date": "2.26", "text": "당회장 이태희 목사 한국장로교부흥협의회 총재 취임", "note": ""}, {"date": "5.11", "text": "제7회 전교인 체육대회(장소 : 장평중학교)", "note": ""}, {"date": "7.16", "text": "수동기도원 개원 7주년 기념과 샬롬 선교센터 입주 및 전교인 산상주일예배", "note": ""}]}]},
         {"photo": null, "legacy": "wall-4", "era": "2001 — 2025", "alt": "옛 교회 · 성복교회 건물 · 임직식 · 찬양대", "years": [{"year": 2001, "joined": false, "entries": [{"date": "4.2", "text": "창립 22주년 기념 은퇴 및 임직예배", "note": ""}, {"date": "4.23~25", "text": "제1회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "9.16", "text": "어린이 영어 연합예배 시작(유년부, 초등부, 소년부)", "note": ""}, {"date": "11.12", "text": "당회장 이태희 목사 2001년 기독교선교대상(부흥사 부문) 수상", "note": ""}, {"date": "12.3", "text": "당회장 이태희 목사 국제복음선교협의회 총재 취임", "note": ""}]}, {"year": 2002, "joined": true, "entries": [{"date": "2.2", "text": "이중언 목사 필리핀 선교사 파송", "note": ""}, {"date": "4.22~25", "text": "제2회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "5.27", "text": "기독교 부흥사 신문 발간(발행인 겸 이사장 : 이태희 목사)", "note": ""}, {"date": "12.15", "text": "나필성 목사(교구) 부임", "note": ""}]}, {"year": 2003, "joined": false, "entries": [{"date": "1.2", "text": "당회장 이태희 목사 아시아연합신학대학 총동문회 총재 취임", "note": ""}, {"date": "4.6", "text": "외국인영어예배 시작(주일 오후 6:00)", "note": ""}, {"date": "4.21~23", "text": "제3회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "7.18", "text": "수동기도원 10주년 기념 예배", "note": ""}, {"date": "10.21", "text": "직분자 은퇴 감사예배", "note": ""}]}, {"year": 2004, "joined": true, "entries": [{"date": "1.4", "text": "손기봉 목사(수석) 부임", "note": ""}, {"date": "2.1", "text": "장로(8대)취임", "note": ""}, {"date": "2.29", "text": "교육관 성전 신축 기공예배(1600평)", "note": ""}, {"date": "4.19~21", "text": "제4회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "5.5", "text": "창립 25주년 전교인 교구별 체육대회(장평중학교)", "note": ""}, {"date": "12.12", "text": "직분자 은퇴감사예배", "note": ""}, {"date": "12.13", "text": "당회장 이태희 목사 세계기도원 부흥협의회", "note": ""}, {"date": "12.13", "text": "초대교회 부흥사협의회 대표총재취임", "note": ""}]}, {"year": 2005, "joined": false, "entries": [{"date": "4.18~20", "text": "제5회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "5.8", "text": "교육관 성전 입당 감사예배", "note": ""}, {"date": "10.17", "text": "현진호 강도사 목사 안수", "note": ""}, {"date": "10.17~22", "text": "필리핀 국립경찰대학 명예행정학 박사학위 취득", "note": ""}, {"date": "11.28~12.3", "text": "당회장 이태희 목사 민족복음화 운동본부 총재 취임", "note": ""}, {"date": "12.25", "text": "려성기 목사(수석. 교구)", "note": ""}]}, {"year": 2006, "joined": true, "entries": [{"date": "1.6", "text": "당회장 이태희 목사 국민비전부흥사 협의회 총재취임", "note": ""}, {"date": "2.19", "text": "당회장 이태희 목사 국민일보 운영이사 추대", "note": ""}, {"date": "2.24", "text": "성복 행복한 홈스쿨 개원식", "note": ""}, {"date": "3.2~4", "text": "민족복음화운동본부 주관 베니힌 목사 초청집회 인도", "note": ""}, {"date": "4.17~19", "text": "제6회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "5.5", "text": "제8회 전교인 교구별 체육대회(장평초등학교)", "note": ""}, {"date": "7.29", "text": "당회장 이태희 목사 영해 세계선교회 총재 취임", "note": ""}, {"date": "7.30", "text": "장로, 안수집사, 권사 투표를 위한 공동의회", "note": ""}, {"date": "10.10", "text": "최세진 전도사 강도사 인허", "note": ""}, {"date": "12.31", "text": "김병국 목사(행정,교구) 부임", "note": ""}]}, {"year": 2007, "joined": false, "entries": [{"date": "1.28", "text": "교경 중앙 협의회 회장 당선", "note": ""}, {"date": "3.18", "text": "한민족 응원문화 본부 총재 이태희 목사 붉은 악마 응원단 종식시킴", "note": ""}, {"date": "4.1", "text": "일산시 부활절 연합집회 인도", "note": ""}, {"date": "4.14", "text": "창립 28주년 기념예배 및 임직식", "note": ""}, {"date": "4.16~18", "text": "제7회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "5.24", "text": "제9회 전교인 체육대회", "note": ""}, {"date": "6.18~21", "text": "한국교회 대부흥 100년기념 강릉시 대성회", "note": ""}, {"date": "8.12~15", "text": "광복절 기념 동대문구 복음화성회", "note": ""}, {"date": "9.16", "text": "경찰 순직 공상가족 성회", "note": ""}, {"date": "9.19", "text": "수요오전예배 신설", "note": ""}, {"date": "10.7", "text": "임직자 투표위한 공동의회 / 주일 4부 예배(청년예배), 영어예배 신설", "note": ""}, {"date": "10.9", "text": "최세진 강도사 목사 안수", "note": ""}, {"date": "12.31", "text": "당회장 이태희 목사 대통령표창", "note": ""}]}, {"year": 2008, "joined": true, "entries": [{"date": "3.8", "text": "수동 연세 요양병원 개원", "note": ""}, {"date": "3.30", "text": "정종재 목사(행정, 교구) 부임", "note": ""}, {"date": "4.13", "text": "창립 29주년 기념 장로, 안수집사 임직식", "note": ""}, {"date": "4.21~23", "text": "제8회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "5.11", "text": "한국일보주관 이태희 목사 선교그랑프리 대상", "note": ""}, {"date": "6.25", "text": "용인 6.25 연합성회", "note": ""}, {"date": "6.23~27", "text": "구국금식기도 대성회(민족복음화 주최)", "note": ""}, {"date": "9.10", "text": "강신재 목사(수동기도원) 부임", "note": ""}, {"date": "10.12", "text": "영어예배 1주년 기념예배", "note": ""}, {"date": "12.21", "text": "임직예정자 투표를 위한 공동의회", "note": ""}]}, {"year": 2009, "joined": false, "entries": [{"date": "4.18", "text": "창립30주년 기념예배 및 임직식", "note": ""}, {"date": "4.20~22", "text": "제9회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "6.6", "text": "제10회 전교인 체육대회", "note": ""}]}]},
         {"photo": null, "legacy": "wall-5", "era": "2001 — 2025", "alt": "성복교회 건물 · 김장 나눔 · 예배", "years": [{"year": 2010, "joined": false, "entries": [{"date": "4.19~21", "text": "제10회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "7.18~8.22", "text": "본당 내부 수리", "note": ""}, {"date": "9.9", "text": "신사참배회개를 위한 연합금식기도 대성회", "note": ""}, {"date": "10.7~8", "text": "나라와 민족을 위한 회개금식기도 대성회(상암월드컵경기장)", "note": ""}]}, {"year": 2011, "joined": true, "entries": [{"date": "4.12", "text": "당회장 이태희 목사 비전코리아21 총재취임", "note": ""}, {"date": "4.25~27", "text": "제11회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "5.5", "text": "창립32주년기념 성복한마음축제(동대문구체육관)", "note": ""}, {"date": "6.28~30", "text": "2011희망축제 ‘기적’", "note": ""}, {"date": "11.6~9", "text": "추계심령부흥성회 (강문호 목사, 이태희 목사)", "note": ""}, {"date": "11.13", "text": "이상호 목사(청년부) 부임", "note": ""}, {"date": "11.20", "text": "제2회 추수감사축제", "note": ""}, {"date": "12.11", "text": "직분자 은퇴 감사예배", "note": ""}]}, {"year": 2012, "joined": false, "entries": [{"date": "4.2", "text": "창립 33주년 기념 바자회 및 한마음 잔치", "note": ""}, {"date": "4.16~18", "text": "제12회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "12.2", "text": "직분자 은퇴 감사예배", "note": ""}]}, {"year": 2013, "joined": true, "entries": [{"date": "3.24", "text": "장로·안수집사·권사투표를 위한 공동의회", "note": ""}, {"date": "4.22~24", "text": "제 13회 사모영성훈련(주관: 응답기도회, 장소: 수동기도원)", "note": ""}, {"date": "4.28", "text": "나라와 민족을 위한 구국기도 대성회(주최: 민족복음화 운동본부)", "note": ""}, {"date": "7.14", "text": "김광훈목사(행정,교구) 부임", "note": ""}, {"date": "10.13", "text": "창립 제34주년 장로·안수집사 장립 및 권사취임 감사예배", "note": ""}, {"date": "11.10", "text": "최세진·홍수정선교사 파송예배", "note": ""}, {"date": "12.1", "text": "장로·안수집사·권사 직분자 은퇴감사예배", "note": ""}, {"date": "12.8", "text": "이요셉 목사(청년부,주일학교총괄) 장병우 강도사(청년부) 부임", "note": ""}]}, {"year": 2014, "joined": false, "entries": [{"date": "1.20~24", "text": "신년축복대성회(교회)", "note": ""}, {"date": "3.5~6.18", "text": "전반기 어머니기도회", "note": ""}, {"date": "4.6", "text": "창립34주년기념 감사예배", "note": ""}, {"date": "4.21~23", "text": "제14회 사모영성훈련(주관: 응답기도회, 장소: 수동기도원)", "note": ""}, {"date": "6.23~27", "text": "6.25 상기 나라와 민족을 위한 연합성회(주최: 민족복음화 운동본부)", "note": ""}, {"date": "8.12", "text": "일산킨텍스 대성회", "note": ""}, {"date": "10.1~11.23", "text": "후반기 어머니기도회", "note": ""}, {"date": "10.26", "text": "새생명 가을바자회", "note": ""}, {"date": "11.17", "text": "동성애 입법반대 서울역광장집회", "note": ""}, {"date": "12.7", "text": "권종민 목사(3교구, 양육부,전도부)·이원효목사(4교구, 중등부)", "note": "김류 목사(2교구, 고등부) 부임"}, {"date": "12.7", "text": "직분자 은퇴감사예배", "note": ""}, {"date": "12.8", "text": "당회장 이태희 목사 사단법인 한국기독교 문화유산 보존협회 이사장 취임", "note": ""}, {"date": "12.24~31", "text": "휴게실 리모델링", "note": ""}]}, {"year": 2015, "joined": false, "entries": [{"date": "1.19", "text": "사단법인 한국 기독교문화유산보존협회 감사예배(국회의원회관)", "note": ""}, {"date": "4.18", "text": "성복 벚꽃 축제", "note": ""}, {"date": "4.20~22", "text": "제15회 사모영성훈련 (주관:응답기도회, 장소: 응답선교회센타)", "note": ""}, {"date": "5.9", "text": "어르신 초청 잔치", "note": ""}, {"date": "6.28", "text": "동성애 규탄대회", "note": ""}, {"date": "5.31", "text": "후임 담임목사 투표", "note": ""}, {"date": "7.4", "text": "이태희 목사 부흥성역 40주년 기념 감사예배", "note": ""}, {"date": "9.29", "text": "필리핀 성복에코빌교회 설립", "note": ""}, {"date": "10.4", "text": "1대 원로장로 추대기념 감사예배", "note": ""}, {"date": "10.9", "text": "창립 제36주년 전교인 체육대회", "note": ""}, {"date": "10.24", "text": "가을바자회", "note": ""}, {"date": "12.3", "text": "이태희 목사 한기총 주관 제26회 한국교회의 날 부흥사 부문 수상", "note": ""}, {"date": "12.27", "text": "직분자 은퇴 감사예배", "note": ""}]}, {"year": 2016, "joined": false, "entries": [{"date": "1.20~22", "text": "신년축복대성회(교회)", "note": ""}, {"date": "4.3", "text": "창립37주년기념 감사예배", "note": ""}, {"date": "4.9", "text": "벚꽃 축제", "note": ""}, {"date": "8.7", "text": "광복 71주년 기념성회", "note": ""}, {"date": "10.22", "text": "지역사회를 위한 바자회", "note": ""}, {"date": "10.30", "text": "당회장 목사님 간증집 ‘기적의 순간들’ 출간", "note": ""}, {"date": "11.18", "text": "임마누엘 성전 입당예배", "note": ""}, {"date": "12.4", "text": "원로장로추대 및 직분자 은퇴 감사예배", "note": "은영우 목사(2교구,유년부)부임 이찬원 목사(5교구,초등부)부임"}]}, {"year": 2017, "joined": true, "entries": [{"date": "1.1~13", "text": "신년축복대성회(기도원)", "note": ""}, {"date": "4.8", "text": "벚꽃축제", "note": ""}, {"date": "8.13", "text": "8천만 민족복음화 8.15연합성회", "note": ""}, {"date": "8.27", "text": "종교개혁 500주년 기념 이단대책세미나", "note": ""}, {"date": "10.28", "text": "창립38주년 이요셉 목사 위임 및 임직 감사예배", "note": ""}, {"date": "12.3", "text": "직분자 은퇴감사예배", "note": "조정한 목사 부임(1교구,유치부)"}, {"date": "12.17", "text": "이성준 목사 부임(4교구,고등부)", "note": ""}, {"date": "12.24", "text": "주일학교 성탄축하발표회", "note": ""}]}]},
         {"photo": null, "legacy": "wall-6", "era": "2001 — 2025", "alt": "김장 나눔 · 말씀 집회 · 임직식", "years": [{"year": 2018, "joined": false, "entries": [{"date": "1.1~3", "text": "신년축복대성회(교회)", "note": ""}, {"date": "4.7", "text": "벚꽃축제 “꽃길만 걷자”", "note": ""}, {"date": "10.17~19", "text": "가을말씀사경회 - 김남준 목사", "note": ""}, {"date": "12.2", "text": "직분자 은퇴감사예배", "note": ""}, {"date": "12.23", "text": "주일학교 성탄축하발표회", "note": ""}]}, {"year": 2019, "joined": true, "entries": [{"date": "1.9~11", "text": "신년말씀사경회-김인중 목사", "note": ""}, {"date": "1.13", "text": "백주호 전도사 부임(유년부)", "note": ""}, {"date": "4.7", "text": "성복교회 창립 40주년 기념예배", "note": ""}, {"date": "10.16~18", "text": "전교인 하반기 초청 간증집회-박태구 권사", "note": ""}, {"date": "11.10", "text": "이성진 목사 부임(2교구, 유년부)", "note": ""}, {"date": "12.1", "text": "직분자 은퇴감사예배", "note": "은퇴권사: 이의자 양윤희 이영자 이은순 이정애 허필수 배혜자 장복순 김복순\n김윤순 양윤자 이복순 이원희"}, {"date": "12.1", "text": "최미정 전도사 부임(1,2,3교구, 영아부)", "note": "인턴전도사: 최주찬(영어예배), 임경일(방송, 음향, 찬양)"}, {"date": "12.22", "text": "주일학교 성탄발표회", "note": ""}]}, {"year": 2020, "joined": false, "entries": [{"date": "1.8~10", "text": "신년축복대성회 – 이태희 원로목사님", "note": ""}, {"date": "3.8", "text": "코로나바이러스에 따른 실시간예배 영상송출", "note": ""}, {"date": "4.5", "text": "성복교회 창립 41주년 기념주일", "note": ""}, {"date": "8.19~9.20", "text": "정부 방역 방침에 따른 비대면예배 진행", "note": ""}, {"date": "10.11", "text": "성복교회 유튜브 채널 개설", "note": ""}]}, {"year": 2021, "joined": true, "entries": [{"date": "1.12~13", "text": "신년교사기도회", "note": ""}, {"date": "2.24~28", "text": "청년부 겨울캠프", "note": ""}, {"date": "4.4", "text": "성복교회 창립 42주년 기념주일", "note": ""}, {"date": "7.8~9", "text": "교사기도회", "note": ""}, {"date": "7.28~8.1", "text": "청년부 여름캠프", "note": ""}, {"date": "11.7", "text": "학습.세례식", "note": ""}, {"date": "11.21", "text": "2, 6교구 총동원주일", "note": ""}, {"date": "11.28", "text": "3, 4 교구 총동원주일", "note": ""}, {"date": "12.5", "text": "김정한 목사 부임(5교구, 중등부)", "note": ""}, {"date": "12.5", "text": "직분자 은퇴감사예배", "note": "은퇴안수집사: 강귀동 장용익 박양규\n은퇴권사: 조영순 정길순 성희숙 김미혜 오순임 오순호"}, {"date": "12.12", "text": "1교구 총동원주일", "note": ""}]}, {"year": 2022, "joined": false, "entries": [{"date": "1.12~13", "text": "신년교사기도회", "note": ""}, {"date": "4.3", "text": "성복교회 창립 43주년 기념주일", "note": ""}, {"date": "4.4", "text": "상반기 학습.세례식", "note": ""}, {"date": "4.23", "text": "장로, 안수집사, 권사 임직식", "note": "장로: 권현석 김성배\n안수집사: 김연승 김영일 김태완 김호남 박동원 박찬우 안태호 엄익천 유영식\n이승정 이원기 이인호 이장영 문일수 이종호 정재훈 최광현 허재혁\n권사: 강경란 김광숙 김미로 김미화 김성숙 김성혜 김정숙A 김정숙B 김태순\n박기숙 박만순 박신영 배선미 서연옥 신미자 안연옥 양영자 오혜원\n이경이 이도화 이명아 이상순 이성희 이영숙B 이영숙D 이유미 이해영\n이홍운 전숙향 전은숙 전혜민 정선희 정은혜 천용숙 최경란 최미란 한경자"}, {"date": "5.7", "text": "청소전도 시작", "note": ""}, {"date": "5.14", "text": "교구 노방전도 시작", "note": ""}, {"date": "6.22~24", "text": "교사기도회", "note": ""}, {"date": "9.17", "text": "청년부 찬양집회", "note": ""}, {"date": "10.16", "text": "5교구 총동원주일", "note": ""}, {"date": "10.29~30", "text": "6교구 총동원 주일", "note": ""}, {"date": "11.5~6", "text": "청년부 총동원 주일", "note": ""}, {"date": "11.6", "text": "하반기 학습.세례식", "note": ""}, {"date": "11.11", "text": "수험생을 위한 축복기도회", "note": ""}, {"date": "11.13", "text": "1, 2교구 총동원 주일", "note": ""}, {"date": "11.20", "text": "4교구 총동원 주일", "note": ""}, {"date": "11.27", "text": "3교구 총동원 주일", "note": ""}, {"date": "12.4", "text": "직분자 은퇴감사예배", "note": "은퇴장로: 박종석 용봉식 이준희\n은퇴안수집사: 오현택 김기태\n은퇴권사: 김명숙 김순자 김숙희"}, {"date": "12.18", "text": "주일학교 졸업예배", "note": ""}, {"date": "12.25", "text": "주일학교 성탄발표회", "note": "박종석장로 사무장 부임"}]}, {"year": 2023, "joined": false, "entries": [{"date": "1.10", "text": "가나 최세진 선교사 소천", "note": ""}, {"date": "1.11~13", "text": "신년교사기도회", "note": ""}, {"date": "2.15", "text": "강단 리모델링", "note": ""}, {"date": "3.5", "text": "교구 노방전도 시작", "note": ""}, {"date": "3.26", "text": "상반기 학습.세례식", "note": ""}, {"date": "4.3~7", "text": "고난주간 새벽기도회", "note": ""}, {"date": "4.8", "text": "청년부 봄 꽃 축제", "note": ""}, {"date": "5.28", "text": "1교구 총동원 주일", "note": ""}, {"date": "6.4", "text": "5교구 총동원 주일", "note": ""}, {"date": "6.11", "text": "2, 6교구 총동원 주일", "note": ""}, {"date": "6.21~23", "text": "여름사역을 위한 교사 기도회", "note": ""}, {"date": "6.25", "text": "3, 4교구 총동원 주일", "note": ""}, {"date": "10.1~5", "text": "필리핀 단기선교", "note": ""}, {"date": "10.6~27", "text": "가을 특별 부흥집회", "note": ""}, {"date": "10.8", "text": "황창조 목사 부임", "note": ""}, {"date": "11.5", "text": "하반기 학습.세례식", "note": ""}, {"date": "11.10", "text": "수험생을 위한 축복기도회", "note": ""}, {"date": "11.12", "text": "박건호 목사 부임", "note": ""}, {"date": "12.4", "text": "직분자 은퇴감사예배", "note": "은퇴권사: 배수자 윤종완 이정구 이명옥 장명순"}, {"date": "12.3~4", "text": "교역자, 장로 워크숍", "note": ""}, {"date": "12.24", "text": "주일학교 성탄발표회", "note": ""}, {"date": "12.25", "text": "성탄절 칸타타(호산나 찬양대)", "note": "명예장로 추대: 강귀동"}]}]},
         {"photo": null, "legacy": "wall-7", "era": "2001 — 2025", "alt": "말씀 집회 · 임직식 · 교회 행사 · 지역 봉사", "years": [{"year": 2024, "joined": false, "entries": [{"date": "1.5~2.2", "text": "신년부흥집회", "note": ""}, {"date": "3.4", "text": "교구 노방전도 시작", "note": ""}, {"date": "3.7", "text": "상반기 학습.세례식", "note": ""}, {"date": "4.5", "text": "창립 45주년 한마음 대축제", "note": ""}, {"date": "4.6", "text": "교회식당 운영 재개", "note": ""}, {"date": "6.25~27", "text": "여름사역을 위한 교사 기도회", "note": ""}, {"date": "9.27~10.25", "text": "가을 특별 부흥집회", "note": ""}, {"date": "11.3", "text": "하반기 학습.세례식", "note": ""}, {"date": "11.14", "text": "수험생을 위한 축복기도회", "note": ""}, {"date": "12.1", "text": "김민기 목사 부임", "note": ""}, {"date": "12.8", "text": "직분자 은퇴감사예배", "note": "은퇴안수집사: 이천구, 신문철, 신광성, 이은기, 김남두\n은퇴권사: 김명옥, 김정현, 이미희, 이영순C, 이지애, 이현순, 송영임, 신해숙, 김춘자, 정순자"}, {"date": "12.15", "text": "영아부실 리모델링", "note": ""}, {"date": "12.22", "text": "주일학교 성탄발표회", "note": ""}]}, {"year": 2025, "joined": false, "entries": [{"date": "1.8~10", "text": "신년부흥집회", "note": ""}, {"date": "3.11", "text": "교구 노방전도 시작", "note": ""}, {"date": "4.6", "text": "상반기 학습.세례식", "note": ""}, {"date": "4.5", "text": "창립 45주년 한마음 대축제", "note": ""}, {"date": "5.4", "text": "온가족예배", "note": ""}, {"date": "6.25~27", "text": "여름사역을 위한 교사 기도회", "note": ""}, {"date": "7.13~30", "text": "청년부 가나 선교", "note": ""}, {"date": "9.25~27", "text": "해외선교위원회 주관 일본단기선교", "note": ""}, {"date": "9.28", "text": "유치부, 유년부 리모델링 완공", "note": ""}, {"date": "10.31~11.28", "text": "가을특별부흥집회", "note": ""}, {"date": "11.2", "text": "하반기 학습.세례식", "note": ""}, {"date": "11.13", "text": "수험생을 위한 축복기도회", "note": ""}, {"date": "12.1", "text": "김민기 목사 부임", "note": ""}, {"date": "12.7", "text": "직분자 은퇴감사예배", "note": "은퇴장로: 김철기, 신현궁\n은퇴안수집사: 김삼곤\n은퇴권사: 김인숙, 박화숙, 배윤례, 이정례, 전삼순, 최양자, 김금덕, 서혜자, 신귀녀, 강상분, 김나영B, 김옥태. 문영숙, 손옥자, 황인순, 정은혜"}, {"date": "12.15", "text": "영아부실 리모델링", "note": ""}, {"date": "12.22", "text": "주일학교 성탄발표회", "note": ""}]}]}
       ]$json$::jsonb
 where not exists (select 1 from public.history_page);

-- 교회 한글 파일(2025-1979.hwpx, 2026-12-17) 기준으로 바꿈 — 처음 값(벽 사진에서 옮긴 것) 그대로일 때만. 관리자에서 고쳤으면 그대로
-- 둔다(화면에서 바꾼 값을 덮어쓰지 않는다). 여러 번 돌려도 같다(바꾼 뒤에는 옛 값과 같지 않다).
update public.history_page
   set pages = $json$[
         {"photo": null, "legacy": "wall-1", "era": "1979 — 2000", "alt": "성전 기공예배 · 굴착기 · 찬양대 · 공사 중인 성전", "years": [{"year": 1979, "joined": false, "entries": [{"date": "4.8", "text": "서울시 동대문구 답십리동 35번지에 성복교회 창립", "note": "창립자 : 이태희 목사"}]}, {"year": 1980, "joined": true, "entries": [{"date": "4.12", "text": "창립 1주년 감사예배 및 임직식", "note": ""}, {"date": "9.9", "text": "권병근 전도사 목사 안수", "note": ""}]}, {"year": 1981, "joined": false, "entries": [{"date": "9.29", "text": "성전 기공예배(서울시 동대문구 장안3동 453-3)", "note": ""}]}, {"year": 1982, "joined": true, "entries": [{"date": "1.3", "text": "이태희 목사 위임투표를 위한 공동의회", "note": ""}, {"date": "3.1", "text": "답십리동에서 장안3동 새 성전으로 이전", "note": ""}, {"date": "3.7", "text": "안수집사 및 권사투표를 위한 공동의회(피택자)", "note": ""}, {"date": "4.12", "text": "새 성전 입당예배 및 목사위임, 안수집사 권사 임직식", "note": "목사위임 : 이태희"}, {"date": "9.9", "text": "이경희 최동우 전도사 목사안수(평양노회)", "note": ""}]}, {"year": 1983, "joined": false, "entries": [{"date": "2.6", "text": "권사투표를 위한 공동의회", "note": ""}, {"date": "7.3", "text": "장로 및 안수집사 투표를 위한 공동의회", "note": ""}, {"date": "9.25", "text": "장로 재투표를 위한 공동의회", "note": ""}]}, {"year": 1984, "joined": true, "entries": [{"date": "1.1", "text": "3부 예배(오후 2시) 신설", "note": ""}, {"date": "2.19", "text": "당회장 이태희 목사 미국 린다비스타 대학에서 명예신학박사 학위수여", "note": ""}, {"date": "3.5", "text": "박춘근 장로, 시무장로를 위한 공동의회(가결)", "note": ""}, {"date": "4.2", "text": "창립 5주년 감사 예배 및 임직식", "note": ""}, {"date": "10.14", "text": "2개의 여전도회를 4개의 여전도회로 확대편성", "note": ""}, {"date": "10.21", "text": "1개의 남전도회를 2개의 남전도회로 확대편성", "note": ""}]}, {"year": 1985, "joined": false, "entries": [{"date": "2.3", "text": "유봉호 강도사 부임", "note": ""}, {"date": "2.8~3.21", "text": "당회장 이태희 목사 성지순례", "note": ""}, {"date": "4.23", "text": "당회장 이태희 목사 제 65회 함북노회에서 노회장으로 피선", "note": ""}, {"date": "10.22", "text": "김봉일 목사 독일 선교사로 파송", "note": ""}]}, {"year": 1986, "joined": true, "entries": [{"date": "1.26", "text": "안수집사 및 권사투표를 위한 공동의회", "note": ""}, {"date": "4.15", "text": "창립 7주년 기념예배 및 임직식", "note": ""}, {"date": "4.2", "text": "당회장 이태희 목사 함동노회 노회장으로 피선", "note": ""}, {"date": "7.31", "text": "동대문구 장안2동 332-5에 새성전 부지 구입(308평)", "note": ""}, {"date": "11.9", "text": "2개의 남전도회를 3개의 남전도회로 확대편성", "note": ""}]}, {"year": 1987, "joined": false, "entries": [{"date": "1.1", "text": "김동형 목사(교육,심방)부임, 임창혁 목사(교육,심방)부임", "note": ""}, {"date": "7.30", "text": "동대문구 장안2동 332-5 새 성전으로 이전(총건평 1,100평)", "note": ""}, {"date": "10.22", "text": "한동훈 강도사 함동노회에서 목사안수", "note": ""}]}, {"year": 1988, "joined": true, "entries": [{"date": "4.4", "text": "새성전 입당 및 창립 9주년 기념 예배", "note": ""}, {"date": "9.6", "text": "이용희 강도사 함동노회에서 목사안수", "note": ""}, {"date": "10.3", "text": "장로, 안수집사, 권사투표를 위한 공동의회", "note": ""}]}]},
         {"photo": null, "legacy": "wall-2", "era": "1979 — 2000", "alt": "찬송가 경연대회 · 1982년 성전 · 여름 행사", "years": [{"year": 1989, "joined": false, "entries": [{"date": "4.1", "text": "창립10주년 기념예배 및 임직식", "note": ""}, {"date": "5.27", "text": "당회장 이태희 목사 대한 예수교 장로회(합동) 부흥사회 회장 취임", "note": ""}, {"date": "5.29", "text": "전영범 전도사 필리핀 선교사로 파송", "note": ""}, {"date": "8.13", "text": "안수집사투표를 위한 공동의회", "note": ""}, {"date": "10.1", "text": "교회 주차장 대지 구입(50평)", "note": ""}, {"date": "11.19", "text": "4개 남전도회에서 6개 남전도회로 확대편성", "note": ""}, {"date": "11.26", "text": "8개의 여전도회에서 19개 여전도회로 확대편성", "note": ""}]}, {"year": 1990, "joined": true, "entries": [{"date": "4.23", "text": "창립11주년 기념예배 및 임직식", "note": ""}, {"date": "12.19", "text": "6개의 남전도회에서 10개의 남전도회로 확대편성", "note": ""}, {"date": "12.19", "text": "19개의 여전도회에서 25개의 여전도회로 확대편성", "note": ""}]}, {"year": 1991, "joined": false, "entries": [{"date": "3.8", "text": "당회장 이태희 목사 한국기독교부흥사협의회 회장 취임예배", "note": ""}, {"date": "5.21", "text": "창립 12주년 기념예배 및 전교인 체육대회 실시", "note": ""}, {"date": "9.16", "text": "독수리 성복교회 기공예배", "note": ""}]}, {"year": 1992, "joined": true, "entries": [{"date": "4.26", "text": "이용희 목사 러시아 선교사로 파송", "note": ""}, {"date": "6.7", "text": "김윤생 목사 부목사로 부임", "note": ""}, {"date": "6.15", "text": "전영범 선교사 서울노회에서 목사안수", "note": ""}, {"date": "11.22", "text": "이서국 협동목사 부임", "note": ""}]}, {"year": 1993, "joined": false, "entries": [{"date": "7.11", "text": "전영범 선교사 귀국 및 수동금식기도원 원목으로 임명", "note": ""}, {"date": "7.19", "text": "수동금식기도원 개원", "note": ""}, {"date": "10.5", "text": "이균수, 박금일, 여국근 강도사 함동노회에서 목사안수", "note": ""}]}, {"year": 1994, "joined": true, "entries": [{"date": "5.5", "text": "교회창립 15주년 기념예배 및 전교인 체육대회", "note": ""}, {"date": "5.29", "text": "홍덕표 전도사 일본선교사로 파송", "note": ""}, {"date": "10.4", "text": "오재찬 강도사 함동노회에서 목사안수", "note": ""}, {"date": "11.3", "text": "수동금식기도원 대성전 기공예배 당회장 이태희 목사", "note": "민족복음화 운동본부 본부장 취임, 손명근 선교목사 터키 선교사로 파송"}, {"date": "12.11", "text": "김상배 목사(교구) 부임", "note": ""}]}, {"year": 1995, "joined": false, "entries": [{"date": "2.26", "text": "수동세계선교교회 창립(필리핀, 방글라데시, 파키스탄, 네팔)", "note": ""}, {"date": "3.5", "text": "장로, 안수집사, 권사투표를 위한 공동의회", "note": ""}, {"date": "4.16", "text": "당회장 이태희 목사 장한평 지역 부활절 새벽 연합예배 인도", "note": ""}, {"date": "5.7", "text": "창립 16주년 감사예배 및 임직식", "note": ""}, {"date": "7.2", "text": "이용희 선교사 귀국 및 부목사로 부임", "note": ""}, {"date": "7.28", "text": "수동금식기도원 창립 2주년 기념 및 대성전 입당예배", "note": ""}, {"date": "10.10", "text": "최문진 강대석 전도사 함동노회에서 강도사 인허", "note": ""}, {"date": "12.31", "text": "오재찬 목사 캐나다 선교사로 파송", "note": ""}]}, {"year": 1996, "joined": true, "entries": [{"date": "10.9", "text": "제21차 함동노회 정기총회시 이중언 전도사 강도사 인허", "note": ""}, {"date": "11.3", "text": "장로, 안수집사, 권사투표를 위한 공동의회", "note": ""}]}]},
         {"photo": null, "legacy": "wall-3", "era": "1979 — 2000", "alt": "1982년 성전 · 성탄 · 기념예배 · 성복교회 건물", "years": [{"year": 1997, "joined": false, "entries": [{"date": "2.9", "text": "최정호, 이숙자(터키, 루마니아 선교사로 파송) 최세진, 홍수정,", "note": "서순범 (가나 선교사로 파송)"}, {"date": "2.23", "text": "당회장 이태희 목사 함동노회에서 노회장으로 재선", "note": "최성 목사(교육) 부임, 윤대곤 목사(새가족) 부임"}, {"date": "4.8", "text": "당회장 이태희 목사 총신대 이사로 피선", "note": ""}, {"date": "4.13", "text": "창립18주년 감사예배 및 임직식", "note": ""}, {"date": "7.24", "text": "수동금식기도원 개원 4주년 기념예배", "note": ""}, {"date": "9.7", "text": "외국인을 위한 영어예배 시작", "note": ""}, {"date": "10.7", "text": "이중언 정성조 강도사 함동노회에서 목사안수", "note": ""}, {"date": "11.9", "text": "당회장 이태희 목사 청와대 예배 인도", "note": ""}, {"date": "12.8", "text": "한국교역자 목회학술원(원장 : 이태희 박사) 졸업예배", "note": ""}, {"date": "12.8~11", "text": "당회장 이태희 목사 총신대 이사로 피선", "note": ""}, {"date": "12.12", "text": "당회장 이태희 목사 사단법인 세계선교협의회 총재로 취임", "note": ""}, {"date": "12.14", "text": "김주현 목사(교구)부임", "note": ""}]}, {"year": 1998, "joined": false, "entries": [{"date": "3.9", "text": "당회장 이태희 목사 “총신대학교 선교대학원 부설 국제 신학연구원”", "note": "초대 이사장 취임"}, {"date": "4.13", "text": "김철규 강도사 함동노회에서 목사안수", "note": ""}, {"date": "7.12", "text": "특별임직식", "note": "장로(6대)취임 : 김종명"}, {"date": "7.20", "text": "수동금식기도원 개원 5주년 기념예배", "note": ""}, {"date": "8.17", "text": "당회장 이태희 목사 50개 부흥복음선교단체 협의기구인", "note": "“한국기독교 복음주의 총연맹” 제5대 상임의장에 선임"}, {"date": "11.1", "text": "당회장 이태희 목사 한국 인터넷 신학대학 이사장 취임", "note": ""}, {"date": "12.5", "text": "총신대학교 선교대학원 부설 국제신학대학원 수료식(이사장 이태희 박사)", "note": ""}]}, {"year": 1999, "joined": false, "entries": [{"date": "1.1", "text": "수동시니어타운, 노인복지회관, 선교센터 신축기공예배", "note": ""}, {"date": "2.14", "text": "이중언 목사(교구, 행정) 부임", "note": ""}, {"date": "3.21", "text": "박시우 목사 호주 중국 동포교회 선교사로 파송", "note": ""}, {"date": "4.18", "text": "창립 20주년 기념예배 및 이태희 목사 부흥성역 25주년 감사예배", "note": ""}, {"date": "7.4", "text": "당회장 이태희 목사 방송선교 개설(지역 유선 TV)", "note": ""}, {"date": "8.22", "text": "김미현 선교사(대만) 파송", "note": ""}, {"date": "9.29", "text": "당회장 이태희 목사 총회 전도부장 선출", "note": ""}, {"date": "11.28", "text": "장로, 안수집사, 권사투표를 위한 공동의회", "note": ""}]}, {"year": 2000, "joined": false, "entries": [{"date": "1.1", "text": "수동금식기도원을 수동기도원으로 개명", "note": ""}, {"date": "2.26", "text": "당회장 이태희 목사 한국장로교부흥협의회 총재 취임", "note": ""}, {"date": "5.11", "text": "제7회 전교인 체육대회(장소 : 장평중학교)", "note": ""}, {"date": "7.16", "text": "수동기도원 개원 7주년 기념과 샬롬 선교센터 입주 및 전교인 산상주일예배", "note": ""}]}]},
         {"photo": null, "legacy": "wall-4", "era": "2001 — 2025", "alt": "옛 교회 · 성복교회 건물 · 임직식 · 찬양대", "years": [{"year": 2001, "joined": false, "entries": [{"date": "4.2", "text": "창립 22주년 기념 은퇴 및 임직예배", "note": ""}, {"date": "4.23~25", "text": "제1회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "9.16", "text": "어린이 영어 연합예배 시작(유년부, 초등부, 소년부)", "note": ""}, {"date": "11.12", "text": "당회장 이태희 목사 2001년 기독교선교대상(부흥사 부문) 수상", "note": ""}, {"date": "12.3", "text": "당회장 이태희 목사 국제복음선교협의회 총재 취임", "note": ""}]}, {"year": 2002, "joined": true, "entries": [{"date": "2.2", "text": "이중언 목사 필리핀 선교사 파송", "note": ""}, {"date": "4.22~25", "text": "제2회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "5.27", "text": "기독교 부흥사 신문 발간(발행인 겸 이사장 : 이태희 목사)", "note": ""}, {"date": "12.15", "text": "나필성 목사(교구) 부임", "note": ""}]}, {"year": 2003, "joined": false, "entries": [{"date": "1.2", "text": "당회장 이태희 목사 아시아연합신학대학 총동문회 총재 취임", "note": ""}, {"date": "4.6", "text": "외국인영어예배 시작(주일 오후 6:00)", "note": ""}, {"date": "4.21~23", "text": "제3회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "7.18", "text": "수동기도원 10주년 기념 예배", "note": ""}, {"date": "10.21", "text": "직분자 은퇴 감사예배", "note": ""}]}, {"year": 2004, "joined": true, "entries": [{"date": "1.4", "text": "손기봉 목사(수석) 부임", "note": ""}, {"date": "2.1", "text": "장로(8대)취임", "note": ""}, {"date": "2.29", "text": "교육관 성전 신축 기공예배(1600평)", "note": ""}, {"date": "4.19~21", "text": "제4회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "5.5", "text": "창립 25주년 전교인 교구별 체육대회(장평중학교)", "note": ""}, {"date": "12.12", "text": "직분자 은퇴감사예배", "note": ""}, {"date": "12.13", "text": "당회장 이태희 목사 세계기도원 부흥협의회", "note": ""}, {"date": "12.13", "text": "초대교회 부흥사협의회 대표총재취임", "note": ""}]}, {"year": 2005, "joined": false, "entries": [{"date": "4.18~20", "text": "제5회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "5.8", "text": "교육관 성전 입당 감사예배", "note": ""}, {"date": "10.17", "text": "현진호 강도사 목사 안수", "note": ""}, {"date": "10.17~22", "text": "필리핀 국립경찰대학 명예행정학 박사학위 취득", "note": ""}, {"date": "11.28~12.3", "text": "당회장 이태희 목사 민족복음화 운동본부 총재 취임", "note": ""}, {"date": "12.25", "text": "려성기 목사(수석. 교구)", "note": ""}]}, {"year": 2006, "joined": true, "entries": [{"date": "1.6", "text": "당회장 이태희 목사 국민비전부흥사 협의회 총재취임", "note": ""}, {"date": "2.19", "text": "당회장 이태희 목사 국민일보 운영이사 추대", "note": ""}, {"date": "2.24", "text": "성복 행복한 홈스쿨 개원식", "note": ""}, {"date": "3.2~4", "text": "민족복음화운동본부 주관 베니힌 목사 초청집회 인도", "note": ""}, {"date": "4.17~19", "text": "제6회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "5.5", "text": "제8회 전교인 교구별 체육대회(장평초등학교)", "note": ""}, {"date": "7.29", "text": "당회장 이태희 목사 영해 세계선교회 총재 취임", "note": ""}, {"date": "7.30", "text": "장로, 안수집사, 권사 투표를 위한 공동의회", "note": ""}, {"date": "10.10", "text": "최세진 전도사 강도사 인허", "note": ""}, {"date": "12.31", "text": "김병국 목사(행정,교구) 부임", "note": ""}]}, {"year": 2007, "joined": false, "entries": [{"date": "1.28", "text": "교경 중앙 협의회 회장 당선", "note": ""}, {"date": "3.18", "text": "한민족 응원문화 본부 총재 이태희 목사 붉은 악마 응원단 종식시킴", "note": ""}, {"date": "4.1", "text": "일산시 부활절 연합집회 인도", "note": ""}, {"date": "4.14", "text": "창립 28주년 기념예배 및 임직식", "note": ""}, {"date": "4.16~18", "text": "제7회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "5.24", "text": "제9회 전교인 체육대회", "note": ""}, {"date": "6.18~21", "text": "한국교회 대부흥 100년기념 강릉시 대성회", "note": ""}, {"date": "8.12~15", "text": "광복절 기념 동대문구 복음화성회", "note": ""}, {"date": "9.16", "text": "경찰 순직 공상가족 성회", "note": ""}, {"date": "9.19", "text": "수요오전예배 신설", "note": ""}, {"date": "10.7", "text": "임직자 투표위한 공동의회 / 주일 4부 예배(청년예배), 영어예배 신설", "note": ""}, {"date": "10.9", "text": "최세진 강도사 목사 안수", "note": ""}, {"date": "12.31", "text": "당회장 이태희 목사 대통령표창", "note": ""}]}, {"year": 2008, "joined": true, "entries": [{"date": "3.8", "text": "수동 연세 요양병원 개원", "note": ""}, {"date": "3.30", "text": "정종재 목사(행정, 교구) 부임", "note": ""}, {"date": "4.13", "text": "창립 29주년 기념 장로, 안수집사 임직식", "note": ""}, {"date": "4.21~23", "text": "제8회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "5.11", "text": "한국일보주관 이태희 목사 선교그랑프리 대상", "note": ""}, {"date": "6.25", "text": "용인 6.25 연합성회", "note": ""}, {"date": "6.23~27", "text": "구국금식기도 대성회(민족복음화 주최)", "note": ""}, {"date": "9.10", "text": "강신재 목사(수동기도원) 부임", "note": ""}, {"date": "10.12", "text": "영어예배 1주년 기념예배", "note": ""}, {"date": "12.21", "text": "임직예정자 투표를 위한 공동의회", "note": ""}]}, {"year": 2009, "joined": false, "entries": [{"date": "4.18", "text": "창립30주년 기념예배 및 임직식", "note": ""}, {"date": "4.20~22", "text": "제9회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "6.6", "text": "제10회 전교인 체육대회", "note": ""}]}]},
         {"photo": null, "legacy": "wall-5", "era": "2001 — 2025", "alt": "성복교회 건물 · 김장 나눔 · 예배", "years": [{"year": 2010, "joined": false, "entries": [{"date": "4.19~21", "text": "제10회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "7.18~8.22", "text": "본당 내부 수리", "note": ""}, {"date": "9.9", "text": "신사참배회개를 위한 연합금식기도 대성회", "note": ""}, {"date": "10.7~8", "text": "나라와 민족을 위한 회개금식기도 대성회(상암월드컵경기장)", "note": ""}]}, {"year": 2011, "joined": true, "entries": [{"date": "4.12", "text": "당회장 이태희 목사 비전코리아21 총재취임", "note": ""}, {"date": "4.25~27", "text": "제11회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "5.5", "text": "창립32주년기념 성복한마음축제(동대문구체육관)", "note": ""}, {"date": "6.28~30", "text": "2011희망축제 ‘기적’", "note": ""}, {"date": "11.6~9", "text": "추계심령부흥성회 (강문호 목사, 이태희 목사)", "note": ""}, {"date": "11.13", "text": "이상호 목사(청년부) 부임", "note": ""}, {"date": "11.20", "text": "제2회 추수감사축제", "note": ""}, {"date": "12.11", "text": "직분자 은퇴 감사예배", "note": ""}]}, {"year": 2012, "joined": false, "entries": [{"date": "4.2", "text": "창립 33주년 기념 바자회 및 한마음 잔치", "note": ""}, {"date": "4.16~18", "text": "제12회 사모영성훈련(주관 : 응답기도회, 장소 : 수동기도원)", "note": ""}, {"date": "12.2", "text": "직분자 은퇴 감사예배", "note": ""}]}, {"year": 2013, "joined": true, "entries": [{"date": "3.24", "text": "장로·안수집사·권사투표를 위한 공동의회", "note": ""}, {"date": "4.22~24", "text": "제 13회 사모영성훈련(주관: 응답기도회, 장소: 수동기도원)", "note": ""}, {"date": "4.28", "text": "나라와 민족을 위한 구국기도 대성회(주최: 민족복음화 운동본부)", "note": ""}, {"date": "7.14", "text": "김광훈목사(행정,교구) 부임", "note": ""}, {"date": "10.13", "text": "창립 제34주년 장로·안수집사 장립 및 권사취임 감사예배", "note": ""}, {"date": "11.10", "text": "최세진·홍수정선교사 파송예배", "note": ""}, {"date": "12.1", "text": "장로·안수집사·권사 직분자 은퇴감사예배", "note": ""}, {"date": "12.8", "text": "이요셉 목사(청년부,주일학교총괄) 장병우 강도사(청년부) 부임", "note": ""}]}, {"year": 2014, "joined": false, "entries": [{"date": "1.20~24", "text": "신년축복대성회(교회)", "note": ""}, {"date": "3.5~6.18", "text": "전반기 어머니기도회", "note": ""}, {"date": "4.6", "text": "창립34주년기념 감사예배", "note": ""}, {"date": "4.21~23", "text": "제14회 사모영성훈련(주관: 응답기도회, 장소: 수동기도원)", "note": ""}, {"date": "6.23~27", "text": "6.25 상기 나라와 민족을 위한 연합성회(주최: 민족복음화 운동본부)", "note": ""}, {"date": "8.12", "text": "일산킨텍스 대성회", "note": ""}, {"date": "10.1~11.23", "text": "후반기 어머니기도회", "note": ""}, {"date": "10.26", "text": "새생명 가을바자회", "note": ""}, {"date": "11.17", "text": "동성애 입법반대 서울역광장집회", "note": ""}, {"date": "12.7", "text": "권종민 목사(3교구, 양육부,전도부)·이원효목사(4교구, 중등부)", "note": "김류 목사(2교구, 고등부) 부임"}, {"date": "12.7", "text": "직분자 은퇴감사예배", "note": ""}, {"date": "12.8", "text": "당회장 이태희 목사 사단법인 한국기독교 문화유산 보존협회 이사장 취임", "note": ""}, {"date": "12.24~31", "text": "휴게실 리모델링", "note": ""}]}, {"year": 2015, "joined": false, "entries": [{"date": "1.19", "text": "사단법인 한국 기독교문화유산보존협회 감사예배(국회의원회관)", "note": ""}, {"date": "4.18", "text": "성복 벚꽃 축제", "note": ""}, {"date": "4.20~22", "text": "제15회 사모영성훈련 (주관:응답기도회, 장소: 응답선교회센타)", "note": ""}, {"date": "5.9", "text": "어르신 초청 잔치", "note": ""}, {"date": "6.28", "text": "동성애 규탄대회", "note": ""}, {"date": "5.31", "text": "후임 담임목사 투표", "note": ""}, {"date": "7.4", "text": "이태희 목사 부흥성역 40주년 기념 감사예배", "note": ""}, {"date": "9.29", "text": "필리핀 성복에코빌교회 설립", "note": ""}, {"date": "10.4", "text": "1대 원로장로 추대기념 감사예배", "note": ""}, {"date": "10.9", "text": "창립 제36주년 전교인 체육대회", "note": ""}, {"date": "10.24", "text": "가을바자회", "note": ""}, {"date": "12.3", "text": "이태희 목사 한기총 주관 제26회 한국교회의 날 부흥사 부문 수상", "note": ""}, {"date": "12.27", "text": "직분자 은퇴 감사예배", "note": ""}]}, {"year": 2016, "joined": false, "entries": [{"date": "1.20~22", "text": "신년축복대성회(교회)", "note": ""}, {"date": "4.3", "text": "창립37주년기념 감사예배", "note": ""}, {"date": "4.9", "text": "벚꽃 축제", "note": ""}, {"date": "8.7", "text": "광복 71주년 기념성회", "note": ""}, {"date": "10.22", "text": "지역사회를 위한 바자회", "note": ""}, {"date": "10.30", "text": "당회장 목사님 간증집 ‘기적의 순간들’ 출간", "note": ""}, {"date": "11.18", "text": "임마누엘 성전 입당예배", "note": ""}, {"date": "12.4", "text": "원로장로추대 및 직분자 은퇴 감사예배", "note": "은영우 목사(2교구,유년부)부임 이찬원 목사(5교구,초등부)부임"}]}, {"year": 2017, "joined": true, "entries": [{"date": "1.1~13", "text": "신년축복대성회(기도원)", "note": ""}, {"date": "4.8", "text": "벚꽃축제", "note": ""}, {"date": "8.13", "text": "8천만 민족복음화 8.15연합성회", "note": ""}, {"date": "8.27", "text": "종교개혁 500주년 기념 이단대책세미나", "note": ""}, {"date": "10.28", "text": "창립38주년 이요셉 목사 위임 및 임직 감사예배", "note": ""}, {"date": "12.3", "text": "직분자 은퇴감사예배", "note": "조정한 목사 부임(1교구,유치부)"}, {"date": "12.17", "text": "이성준 목사 부임(4교구,고등부)", "note": ""}, {"date": "12.24", "text": "주일학교 성탄축하발표회", "note": ""}]}]},
         {"photo": null, "legacy": "wall-6", "era": "2001 — 2025", "alt": "김장 나눔 · 말씀 집회 · 임직식", "years": [{"year": 2018, "joined": false, "entries": [{"date": "1.1~3", "text": "신년축복대성회(교회)", "note": ""}, {"date": "4.7", "text": "벚꽃축제 “꽃길만 걷자”", "note": ""}, {"date": "10.17~19", "text": "가을말씀사경회 - 김남준 목사", "note": ""}, {"date": "12.2", "text": "직분자 은퇴감사예배", "note": ""}, {"date": "12.23", "text": "주일학교 성탄축하발표회", "note": ""}]}, {"year": 2019, "joined": true, "entries": [{"date": "1.9~11", "text": "신년말씀사경회-김인중 목사", "note": ""}, {"date": "1.13", "text": "백주호 전도사 부임(유년부)", "note": ""}, {"date": "4.7", "text": "성복교회 창립 40주년 기념예배", "note": ""}, {"date": "10.16~18", "text": "전교인 하반기 초청 간증집회-박태구 권사", "note": ""}, {"date": "11.10", "text": "이성진 목사 부임(2교구, 유년부)", "note": ""}, {"date": "12.1", "text": "직분자 은퇴감사예배", "note": "은퇴권사: 이의자 양윤희 이영자 이은순 이정애 허필수 배혜자 장복순 김복순\n김윤순 양윤자 이복순 이원희"}, {"date": "12.1", "text": "최미정 전도사 부임(1,2,3교구, 영아부)", "note": "인턴전도사: 최주찬(영어예배), 임경일(방송, 음향, 찬양)"}, {"date": "12.22", "text": "주일학교 성탄발표회", "note": ""}]}, {"year": 2020, "joined": false, "entries": [{"date": "1.8~10", "text": "신년축복대성회 – 이태희 원로목사님", "note": ""}, {"date": "3.8", "text": "코로나바이러스에 따른 실시간예배 영상송출", "note": ""}, {"date": "4.5", "text": "성복교회 창립 41주년 기념주일", "note": ""}, {"date": "8.19~9.20", "text": "정부 방역 방침에 따른 비대면예배 진행", "note": ""}, {"date": "10.11", "text": "성복교회 유튜브 채널 개설", "note": ""}]}, {"year": 2021, "joined": true, "entries": [{"date": "1.12~13", "text": "신년교사기도회", "note": ""}, {"date": "2.24~28", "text": "청년부 겨울캠프", "note": ""}, {"date": "4.4", "text": "성복교회 창립 42주년 기념주일", "note": ""}, {"date": "7.8~9", "text": "교사기도회", "note": ""}, {"date": "7.28~8.1", "text": "청년부 여름캠프", "note": ""}, {"date": "11.7", "text": "학습.세례식", "note": ""}, {"date": "11.21", "text": "2, 6교구 총동원주일", "note": ""}, {"date": "11.28", "text": "3, 4 교구 총동원주일", "note": ""}, {"date": "12.5", "text": "김정한 목사 부임(5교구, 중등부)", "note": ""}, {"date": "12.5", "text": "직분자 은퇴감사예배", "note": "은퇴안수집사: 강귀동 장용익 박양규\n은퇴권사: 조영순 정길순 성희숙 김미혜 오순임 오순호"}, {"date": "12.12", "text": "1교구 총동원주일", "note": ""}]}, {"year": 2022, "joined": false, "entries": [{"date": "1.12~13", "text": "신년교사기도회", "note": ""}, {"date": "4.3", "text": "성복교회 창립 43주년 기념주일", "note": ""}, {"date": "4.4", "text": "상반기 학습.세례식", "note": ""}, {"date": "4.23", "text": "장로, 안수집사, 권사 임직식", "note": "장로: 권현석 김성배\n안수집사: 김연승 김영일 김태완 김호남 박동원 박찬우 안태호 엄익천 유영식\n이승정 이원기 이인호 이장영 문일수 이종호 정재훈 최광현 허재혁\n권사: 강경란 김광숙 김미로 김미화 김성숙 김성혜 김정숙A 김정숙B 김태순\n박기숙 박만순 박신영 배선미 서연옥 신미자 안연옥 양영자 오혜원\n이경이 이도화 이명아 이상순 이성희 이영숙B 이영숙D 이유미 이해영\n이홍운 전숙향 전은숙 전혜민 정선희 정은혜 천용숙 최경란 최미란 한경자"}, {"date": "5.7", "text": "청소전도 시작", "note": ""}, {"date": "5.14", "text": "교구 노방전도 시작", "note": ""}, {"date": "6.22~24", "text": "교사기도회", "note": ""}, {"date": "9.17", "text": "청년부 찬양집회", "note": ""}, {"date": "10.16", "text": "5교구 총동원주일", "note": ""}, {"date": "10.29~30", "text": "6교구 총동원 주일", "note": ""}, {"date": "11.5~6", "text": "청년부 총동원 주일", "note": ""}, {"date": "11.6", "text": "하반기 학습.세례식", "note": ""}, {"date": "11.11", "text": "수험생을 위한 축복기도회", "note": ""}, {"date": "11.13", "text": "1, 2교구 총동원 주일", "note": ""}, {"date": "11.20", "text": "4교구 총동원 주일", "note": ""}, {"date": "11.27", "text": "3교구 총동원 주일", "note": ""}, {"date": "12.4", "text": "직분자 은퇴감사예배", "note": "은퇴장로: 박종석 용봉식 이준희\n은퇴안수집사: 오현택 김기태\n은퇴권사: 김명숙 김순자 김숙희"}, {"date": "12.18", "text": "주일학교 졸업예배", "note": ""}, {"date": "12.25", "text": "주일학교 성탄발표회", "note": "박종석장로 사무장 부임"}]}, {"year": 2023, "joined": false, "entries": [{"date": "1.10", "text": "가나 최세진 선교사 소천", "note": ""}, {"date": "1.11~13", "text": "신년교사기도회", "note": ""}, {"date": "2.15", "text": "강단 리모델링", "note": ""}, {"date": "3.5", "text": "교구 노방전도 시작", "note": ""}, {"date": "3.26", "text": "상반기 학습.세례식", "note": ""}, {"date": "4.3~7", "text": "고난주간 새벽기도회", "note": ""}, {"date": "4.8", "text": "청년부 봄 꽃 축제", "note": ""}, {"date": "5.28", "text": "1교구 총동원 주일", "note": ""}, {"date": "6.4", "text": "5교구 총동원 주일", "note": ""}, {"date": "6.11", "text": "2, 6교구 총동원 주일", "note": ""}, {"date": "6.21~23", "text": "여름사역을 위한 교사 기도회", "note": ""}, {"date": "6.25", "text": "3, 4교구 총동원 주일", "note": ""}, {"date": "10.1~5", "text": "필리핀 단기선교", "note": ""}, {"date": "10.6~27", "text": "가을 특별 부흥집회", "note": ""}, {"date": "10.8", "text": "황창조 목사 부임", "note": ""}, {"date": "11.5", "text": "하반기 학습.세례식", "note": ""}, {"date": "11.10", "text": "수험생을 위한 축복기도회", "note": ""}, {"date": "11.12", "text": "박건호 목사 부임", "note": ""}, {"date": "12.4", "text": "직분자 은퇴감사예배", "note": "은퇴권사: 배수자 윤종완 이정구 이명옥 장명순"}, {"date": "12.3~4", "text": "교역자, 장로 워크숍", "note": ""}, {"date": "12.24", "text": "주일학교 성탄발표회", "note": ""}, {"date": "12.25", "text": "성탄절 칸타타(호산나 찬양대)", "note": "명예장로 추대: 강귀동"}]}]},
         {"photo": null, "legacy": "wall-7", "era": "2001 — 2025", "alt": "말씀 집회 · 임직식 · 교회 행사 · 지역 봉사", "years": [{"year": 2024, "joined": false, "entries": [{"date": "1.5~2.2", "text": "신년부흥집회", "note": ""}, {"date": "3.4", "text": "교구 노방전도 시작", "note": ""}, {"date": "3.7", "text": "상반기 학습.세례식", "note": ""}, {"date": "4.5", "text": "창립 45주년 한마음 대축제", "note": ""}, {"date": "4.6", "text": "교회식당 운영 재개", "note": ""}, {"date": "6.25~27", "text": "여름사역을 위한 교사 기도회", "note": ""}, {"date": "9.27~10.25", "text": "가을 특별 부흥집회", "note": ""}, {"date": "11.3", "text": "하반기 학습.세례식", "note": ""}, {"date": "11.14", "text": "수험생을 위한 축복기도회", "note": ""}, {"date": "12.1", "text": "김민기 목사 부임", "note": ""}, {"date": "12.8", "text": "직분자 은퇴감사예배", "note": "은퇴안수집사: 이천구, 신문철, 신광성, 이은기, 김남두\n은퇴권사: 김명옥, 김정현, 이미희, 이영순C, 이지애, 이현순, 송영임, 신해숙, 김춘자, 정순자"}, {"date": "12.15", "text": "영아부실 리모델링", "note": ""}, {"date": "12.22", "text": "주일학교 성탄발표회", "note": ""}]}, {"year": 2025, "joined": false, "entries": [{"date": "1.8~10", "text": "신년부흥집회", "note": ""}, {"date": "3.11", "text": "교구 노방전도 시작", "note": ""}, {"date": "4.6", "text": "상반기 학습.세례식", "note": ""}, {"date": "4.5", "text": "창립 45주년 한마음 대축제", "note": ""}, {"date": "5.4", "text": "온가족예배", "note": ""}, {"date": "6.25~27", "text": "여름사역을 위한 교사 기도회", "note": ""}, {"date": "7.13~30", "text": "청년부 가나 선교", "note": ""}, {"date": "9.25~27", "text": "해외선교위원회 주관 일본단기선교", "note": ""}, {"date": "9.28", "text": "유치부, 유년부 리모델링 완공", "note": ""}, {"date": "10.31~11.28", "text": "가을특별부흥집회", "note": ""}, {"date": "11.2", "text": "하반기 학습.세례식", "note": ""}, {"date": "11.13", "text": "수험생을 위한 축복기도회", "note": ""}, {"date": "12.1", "text": "김민기 목사 부임", "note": ""}, {"date": "12.7", "text": "직분자 은퇴감사예배", "note": "은퇴장로: 김철기, 신현궁\n은퇴안수집사: 김삼곤\n은퇴권사: 김인숙, 박화숙, 배윤례, 이정례, 전삼순, 최양자, 김금덕, 서혜자, 신귀녀, 강상분, 김나영B, 김옥태. 문영숙, 손옥자, 황인순, 정은혜"}, {"date": "12.15", "text": "영아부실 리모델링", "note": ""}, {"date": "12.22", "text": "주일학교 성탄발표회", "note": ""}]}]}
       ]$json$::jsonb
 where pages = $json$[{"photo": null, "legacy": "wall-1", "era": "1979 — 2000", "alt": "성전 기공예배 · 굴착기 · 찬양대 · 공사 중인 성전", "years": [{"year": 1979, "joined": false, "entries": [{"date": "4.8", "text": "서울시 동대문구 답십리동 35번지에 성복교회 창립", "note": "창립자 : 이태희 목사"}]}, {"year": 1980, "joined": true, "entries": [{"date": "4.12", "text": "창립 1주년 감사예배 및 임직식", "note": ""}, {"date": "9.9", "text": "권병근 전도사 목사안수", "note": ""}]}, {"year": 1981, "joined": false, "entries": [{"date": "9.29", "text": "성전 기공예배", "note": "서울시 동대문구 장안3동 453-3"}]}, {"year": 1982, "joined": true, "entries": [{"date": "1.3", "text": "이태희 목사 위임투표를 위한 공동의회", "note": ""}, {"date": "3.1", "text": "답십리동에서 장안3동 새 성전으로 이전", "note": ""}, {"date": "3.7", "text": "안수집사 및 권사투표를 위한 공동의회(피택자)", "note": ""}, {"date": "4.12", "text": "새 성전 입당예배 및 목사위임, 안수집사 권사 임직식", "note": "목사위임 : 이태희"}, {"date": "9.9", "text": "이경희 최동우 전도사 목사안수(평양노회)", "note": ""}]}, {"year": 1983, "joined": false, "entries": [{"date": "2.6", "text": "권사투표를 위한 공동의회", "note": ""}, {"date": "7.3", "text": "장로 및 안수집사 투표를 위한 공동의회", "note": ""}, {"date": "9.25", "text": "장로 재투표를 위한 공동의회", "note": ""}]}, {"year": 1984, "joined": true, "entries": [{"date": "1.1", "text": "3부 예배(오후 2시) 신설", "note": ""}, {"date": "2.19", "text": "당회장 이태희 목사 미국 린다비스타 대학에서 명예신학박사 학위수여", "note": ""}, {"date": "3.5", "text": "박춘근 장로, 시무장로를 위한 공동의회(가결)", "note": ""}, {"date": "4.2", "text": "창립 5주년 감사 예배 및 임직식", "note": ""}, {"date": "10.14", "text": "2개의 여전도회를 4개의 여전도회로 확대편성", "note": ""}, {"date": "10.21", "text": "1개의 남전도회를 2개의 남전도회로 확대편성", "note": ""}]}, {"year": 1985, "joined": false, "entries": [{"date": "2.3", "text": "유봉호 강도사 부임", "note": ""}, {"date": "2.8~3.21", "text": "당회장 이태희 목사 성지순례", "note": ""}, {"date": "4.23", "text": "당회장 이태희 목사 제65회 함북노회에서 노회장으로 피선", "note": ""}, {"date": "10.22", "text": "김봉일 목사 독일 선교사로 파송", "note": ""}]}, {"year": 1986, "joined": true, "entries": [{"date": "1.26", "text": "안수집사 및 권사투표를 위한 공동의회", "note": ""}, {"date": "4.2", "text": "당회장 이태희 목사 함동노회 노회장으로 피선", "note": ""}, {"date": "4.15", "text": "창립 7주년 기념예배 및 임직식", "note": ""}, {"date": "7.31", "text": "동대문구 장안2동 332-5에 새 성전 부지 구입(308평)", "note": ""}, {"date": "11.9", "text": "2개의 남전도회를 3개의 남전도회로 확대편성", "note": ""}]}, {"year": 1987, "joined": false, "entries": [{"date": "1.1", "text": "김동형 목사(교육, 심방) 부임, 임창혁 목사(교육, 심방) 부임", "note": ""}, {"date": "7.30", "text": "동대문구 장안2동 332-5 새 성전으로 이전(총건평 1,100평)", "note": ""}, {"date": "10.22", "text": "한동훈 강도사 함동노회에서 목사안수", "note": ""}]}, {"year": 1988, "joined": true, "entries": [{"date": "4.4", "text": "새 성전 입당 및 창립 9주년 기념 예배", "note": ""}, {"date": "9.6", "text": "이용희 강도사 함동노회에서 목사안수", "note": ""}, {"date": "10.3", "text": "장로, 안수집사, 권사투표를 위한 공동의회", "note": ""}]}]}, {"photo": null, "legacy": "wall-2", "era": "1979 — 2000", "alt": "찬송가 경연대회 · 1982년 성전 · 여름 행사", "years": [{"year": 1989, "joined": false, "entries": [{"date": "4.1", "text": "창립 10주년 기념예배 및 임직식", "note": ""}, {"date": "5.27", "text": "당회장 이태희 목사 대한예수교장로회(합동) 부흥사회 회장 취임", "note": ""}, {"date": "5.29", "text": "전영범 전도사 필리핀 선교사로 파송", "note": ""}, {"date": "8.13", "text": "안수집사투표를 위한 공동의회", "note": ""}, {"date": "10.1", "text": "교회 주차장 대지 구입(50평)", "note": ""}, {"date": "11.19", "text": "4개 남전도회에서 6개 남전도회로 확대편성", "note": ""}, {"date": "11.26", "text": "8개의 여전도회에서 19개 여전도회로 확대편성", "note": ""}]}, {"year": 1990, "joined": true, "entries": [{"date": "4.23", "text": "창립 11주년 기념예배 및 임직식", "note": ""}, {"date": "12.19", "text": "6개의 남전도회에서 10개의 남전도회로 확대편성", "note": "19개의 여전도회에서 25개의 여전도회로 확대편성"}]}, {"year": 1991, "joined": false, "entries": [{"date": "3.8", "text": "당회장 이태희 목사 한국기독교부흥사협의회 회장 취임예배", "note": ""}, {"date": "5.21", "text": "창립 12주년 기념예배 및 전교인 체육대회 실시", "note": ""}, {"date": "9.16", "text": "독수리 성복교회 기공예배", "note": ""}]}, {"year": 1992, "joined": true, "entries": [{"date": "4.26", "text": "이용희 목사 러시아 선교사로 파송", "note": ""}, {"date": "6.7", "text": "김윤생 목사 부목사로 부임", "note": ""}, {"date": "6.15", "text": "전영범 선교사 서울노회에서 목사안수", "note": ""}, {"date": "11.22", "text": "이서국 협동목사 부임", "note": ""}]}, {"year": 1993, "joined": false, "entries": [{"date": "7.11", "text": "전영범 선교사 귀국 및 수동금식기도원 원목으로 임명", "note": ""}, {"date": "7.19", "text": "수동금식기도원 개원", "note": ""}, {"date": "10.5", "text": "이균수, 박금일, 여국근 강도사 함동노회에서 목사안수", "note": ""}]}, {"year": 1994, "joined": true, "entries": [{"date": "5.5", "text": "교회창립 15주년 기념예배 및 전교인 체육대회", "note": ""}, {"date": "5.29", "text": "홍덕표 전도사 일본 선교사로 파송", "note": ""}, {"date": "10.4", "text": "오재찬 강도사 함동노회에서 목사안수", "note": ""}, {"date": "11.3", "text": "수동금식기도원 대성전 기공예배", "note": "당회장 이태희 목사 민족복음화운동본부 본부장 취임, 손명근 선교목사 터키 선교사로 파송"}, {"date": "12.11", "text": "김상배 목사(교구) 부임", "note": ""}]}, {"year": 1995, "joined": false, "entries": [{"date": "2.26", "text": "수동세계선교교회 창립(필리핀, 방글라데시, 파키스탄, 네팔)", "note": ""}, {"date": "3.5", "text": "장로, 안수집사, 권사투표를 위한 공동의회", "note": ""}, {"date": "4.16", "text": "당회장 이태희 목사 장한평 지역 부활절 새벽 연합예배 인도", "note": ""}, {"date": "5.7", "text": "창립 16주년 감사예배 및 임직식", "note": ""}, {"date": "7.2", "text": "이용희 선교사 귀국 및 부목사로 부임", "note": ""}, {"date": "7.28", "text": "수동금식기도원 창립 2주년 기념 및 대성전 입당예배", "note": ""}, {"date": "10.10", "text": "최문진, 강대석 전도사 함동노회에서 강도사 인허", "note": ""}, {"date": "12.31", "text": "오재찬 목사 캐나다 선교사로 파송", "note": ""}]}, {"year": 1996, "joined": true, "entries": [{"date": "10.9", "text": "제21차 함동노회 정기총회 시 이중언 전도사 강도사 인허", "note": ""}, {"date": "11.3", "text": "장로, 안수집사, 권사투표를 위한 공동의회", "note": ""}]}]}, {"photo": null, "legacy": "wall-3", "era": "1979 — 2000", "alt": "1982년 성전 · 성탄 · 기념예배 · 성복교회 건물", "years": [{"year": 1997, "joined": false, "entries": [{"date": "2.9", "text": "최정호, 이숙자(터키, 루마니아 선교사로 파송)", "note": "최세진, 홍수정, 서순범(가나 선교사로 파송)"}, {"date": "2.23", "text": "당회장 이태희 목사 함동노회에서 노회장으로 재선", "note": "최성 목사(교육) 부임, 윤대곤 목사(새가족) 부임"}, {"date": "4.8", "text": "당회장 이태희 목사 총신대 이사로 피선", "note": ""}, {"date": "4.13", "text": "창립 18주년 감사예배 및 임직식", "note": ""}, {"date": "7.24", "text": "수동금식기도원 개원 4주년 기념예배", "note": ""}, {"date": "9.7", "text": "외국인을 위한 영어예배 시작", "note": ""}, {"date": "10.7", "text": "이중언, 정성조 강도사 함동노회에서 목사안수", "note": ""}, {"date": "11.9", "text": "당회장 이태희 목사 청와대 예배 인도", "note": ""}, {"date": "12.8", "text": "한국교역자 목회학술원(원장 : 이태희 박사) 졸업예배", "note": ""}, {"date": "12.8~11", "text": "당회장 이태희 목사 총신대 이사로 피선", "note": ""}, {"date": "12.12", "text": "당회장 이태희 목사 사단법인 세계선교협의회 총재로 취임", "note": ""}, {"date": "12.14", "text": "김주현 목사(교구) 부임", "note": ""}]}, {"year": 1998, "joined": false, "entries": [{"date": "3.9", "text": "당회장 이태희 목사 «총신대학교 선교대학원 부설 국제신학연구원» 초대 이사장 취임", "note": ""}, {"date": "4.13", "text": "김철규 강도사 함동노회에서 목사안수", "note": ""}, {"date": "7.12", "text": "특별임직식 · 장로(6대) 취임 : 김종명", "note": ""}, {"date": "7.20", "text": "수동금식기도원 개원 5주년 기념예배", "note": ""}, {"date": "8.17", "text": "당회장 이태희 목사 50개 부흥복음선교단체 협의기구인 «한국기독교 복음주의 총연맹» 제5대 상임의장에 선임", "note": ""}, {"date": "11.1", "text": "당회장 이태희 목사 한국 인터넷 신학대학 이사장 취임", "note": ""}, {"date": "12.5", "text": "총신대학교 선교대학원 부설 국제신학대학원 수료식", "note": "이사장 이태희 박사"}]}, {"year": 1999, "joined": false, "entries": [{"date": "1.1", "text": "수동시니어타운, 노인복지회관, 선교센터 신축기공예배", "note": ""}, {"date": "2.14", "text": "이중언 목사(교구, 행정) 부임", "note": ""}, {"date": "3.21", "text": "박시우 목사 호주, 중국 동포교회 선교사로 파송", "note": ""}, {"date": "4.18", "text": "창립 20주년 기념예배 및 이태희 목사 부흥성역 25주년 감사예배", "note": ""}, {"date": "7.4", "text": "당회장 이태희 목사 방송선교 개설(지역 유선 TV)", "note": ""}, {"date": "8.22", "text": "김미현 선교사(대만) 파송", "note": ""}, {"date": "9.29", "text": "당회장 이태희 목사 총회 전도부장 선출", "note": ""}, {"date": "11.28", "text": "장로, 안수집사, 권사투표를 위한 공동의회", "note": ""}]}, {"year": 2000, "joined": false, "entries": [{"date": "1.1", "text": "수동금식기도원을 수동기도원으로 개명", "note": ""}, {"date": "2.26", "text": "당회장 이태희 목사 한국장로교부흥협의회 총재 취임", "note": ""}, {"date": "5.11", "text": "제7회 전교인 체육대회(장소 : 장평중학교)", "note": ""}, {"date": "7.16", "text": "수동기도원 개원 7주년 기념과 샬롬 선교센터 입주 및 전교인 산상주일예배", "note": ""}]}]}, {"photo": null, "legacy": "wall-4", "era": "2001 — 2023", "alt": "성복교회 건물 · 교육관 공사 · 김장 나눔", "years": [{"year": 2002, "joined": false, "entries": [{"date": "2.2", "text": "이중언 목사 필리핀 선교사 파송", "note": ""}, {"date": "4.23~25", "text": "제2회 사모영성훈련", "note": ""}, {"date": "5.27", "text": "기독교 부흥사 신문 발간", "note": "발행인 겸 이사장 : 이태희 목사"}, {"date": "11.12", "text": "나필성 목사(교구) 부임", "note": ""}]}, {"year": 2003, "joined": true, "entries": [{"date": "1.2", "text": "당회장 이태희 목사 아시아연합신학대학 총동문회 총재 취임", "note": ""}, {"date": "4.6", "text": "외국인 영어예배 시작", "note": ""}, {"date": "4.21~23", "text": "제3회 사모영성훈련", "note": ""}, {"date": "7.18", "text": "수동기도원 10주년 기념 예배", "note": ""}, {"date": "10.21", "text": "직분자 은퇴 감사예배", "note": ""}]}, {"year": 2004, "joined": false, "entries": [{"date": "1.4", "text": "손기봉 목사(수석) 부임", "note": ""}, {"date": "2.1", "text": "장로(8대) 취임", "note": ""}, {"date": "2.29", "text": "교육관 성전 신축 기공예배(1,600평)", "note": ""}, {"date": "4.19~21", "text": "제4회 사모영성훈련", "note": ""}, {"date": "5.5", "text": "창립 25주년 전교인 교구별 체육대회", "note": ""}, {"date": "12.13", "text": "당회장 이태희 목사 세계기도원 부흥협의회", "note": ""}, {"date": "12.12", "text": "초대교회 부흥사협의회 대표총재 취임", "note": ""}]}, {"year": 2005, "joined": true, "entries": [{"date": "4.18~20", "text": "제5회 사모영성훈련", "note": ""}, {"date": "5.8", "text": "교육관 성전 입당 감사예배", "note": ""}, {"date": "10.17", "text": "현진호 강도사 목사안수", "note": ""}, {"date": "10.17~22", "text": "필리핀 국립경찰대학 명예행정학 박사학위 취득", "note": ""}, {"date": "11.28~12.3", "text": "당회장 이태희 목사 민족복음화운동본부 총재 취임", "note": ""}, {"date": "12.25", "text": "려성기 목사(수석, 교구)", "note": ""}]}, {"year": 2006, "joined": false, "entries": [{"date": "1.6", "text": "당회장 이태희 목사 국민비전부흥사협의회 총재 취임", "note": ""}, {"date": "2.24", "text": "성복 행복한 홈스쿨 개원식", "note": ""}, {"date": "3.2~4", "text": "민족복음화운동본부 주관 베니힌 목사 초청집회 인도", "note": ""}, {"date": "5.5", "text": "제8회 전교인 교구별 체육대회(장평초등학교)", "note": ""}, {"date": "7.29", "text": "당회장 이태희 목사 영해 세계선교회 총재 취임", "note": ""}, {"date": "10.10", "text": "최세진 전도사 강도사 인허", "note": ""}, {"date": "12.31", "text": "김병국 목사(행정, 교구) 부임", "note": ""}]}, {"year": 2007, "joined": true, "entries": [{"date": "4.1", "text": "창립 28주년 기념예배 및 임직식", "note": ""}, {"date": "4.16~18", "text": "제7회 사모영성훈련", "note": ""}, {"date": "5.24", "text": "제9회 전교인 체육대회", "note": ""}, {"date": "6.18~21", "text": "한국교회 대부흥 100년 기념 강릉시 대성회", "note": ""}, {"date": "8.12~15", "text": "광복절 기념 동대문구 복음화성회", "note": ""}, {"date": "10.7", "text": "임직자 투표를 위한 공동의회 / 주일 4부 예배(청년예배)", "note": ""}, {"date": "10.9", "text": "최세진 강도사 목사안수", "note": ""}, {"date": "12.31", "text": "당회장 이태희 목사 대통령표창", "note": ""}]}, {"year": 2008, "joined": false, "entries": [{"date": "3.8", "text": "수동 연세 요양병원 개원", "note": ""}, {"date": "3.30", "text": "정종재 목사(행정, 교구) 부임", "note": ""}, {"date": "4.13", "text": "창립 29주년 기념 장로, 안수집사 임직식", "note": ""}, {"date": "4.21~23", "text": "제8회 사모영성훈련", "note": ""}, {"date": "5.11", "text": "한국일보 주관 이태희 목사 선교그랑프리 대상", "note": ""}, {"date": "6.25", "text": "용인 6.25 연합성회", "note": ""}, {"date": "6.23~27", "text": "구국금식기도 대성회(민족복음화 주최)", "note": ""}, {"date": "9.10", "text": "강신재 목사(수동기도원) 부임", "note": ""}]}, {"year": 2009, "joined": true, "entries": [{"date": "4.18", "text": "창립 30주년 기념예배 및 임직식", "note": ""}, {"date": "4.20~22", "text": "제9회 사모영성훈련", "note": ""}, {"date": "6.6", "text": "제10회 전교인 체육대회", "note": ""}]}, {"year": 2010, "joined": false, "entries": [{"date": "4.19~21", "text": "제10회 사모영성훈련", "note": ""}, {"date": "7.18~22", "text": "본당 내부 수리", "note": ""}, {"date": "9.9", "text": "신사참배 회개를 위한 연합금식기도 대성회", "note": ""}, {"date": "10.7~8", "text": "나라와 민족을 위한 회개금식기도 대성회", "note": ""}]}, {"year": 2011, "joined": true, "entries": [{"date": "4.12", "text": "당회장 이태희 목사 비전코리아21 총재 취임", "note": ""}, {"date": "4.25~27", "text": "제11회 사모영성훈련", "note": ""}, {"date": "5.5", "text": "창립 32주년 기념 성복한마음축제", "note": ""}, {"date": "6.28~30", "text": "2011 희망축제 «기적»", "note": ""}, {"date": "11.6~9", "text": "추계심령부흥성회(강문호 목사, 이태희 목사)", "note": ""}, {"date": "11.13", "text": "이상호 목사(청년부) 부임", "note": ""}, {"date": "11.20", "text": "제2회 추수감사축제", "note": ""}, {"date": "12.11", "text": "직분자 은퇴 감사예배", "note": ""}]}]}, {"photo": null, "legacy": "wall-5", "era": "2001 — 2023", "alt": "김장 나눔 · 예배 · 임직식", "years": [{"year": 2012, "joined": false, "entries": [{"date": "4.2", "text": "창립 33주년 기념 바자회 및 한마음 잔치", "note": ""}, {"date": "4.16~18", "text": "제12회 사모영성훈련", "note": ""}, {"date": "12.2", "text": "직분자 은퇴 감사예배", "note": ""}]}, {"year": 2013, "joined": true, "entries": [{"date": "3.24", "text": "당회장 이태희 목사 비전코리아21 총재 취임", "note": ""}, {"date": "4.22~24", "text": "제13회 사모영성훈련", "note": ""}, {"date": "7.14", "text": "김광훈 목사(행정, 교구) 부임", "note": ""}, {"date": "10.13", "text": "창립 제34주년 장로 · 안수집사 장립 및 권사 취임 감사예배", "note": ""}, {"date": "11.10", "text": "최세진 · 홍수정 선교사 파송예배", "note": ""}, {"date": "12.1", "text": "장로 · 안수집사 · 권사 직분자 은퇴 감사예배", "note": ""}, {"date": "12.8", "text": "이요셉 목사(청년, 주일학교 총괄) · 장병우 강도사(청년부) 부임", "note": ""}]}, {"year": 2014, "joined": false, "entries": [{"date": "1.20~24", "text": "신년축복대성회(교회)", "note": ""}, {"date": "3.5~6.18", "text": "전반기 어머니기도회", "note": ""}, {"date": "4.6", "text": "창립 34주년 기념 감사예배", "note": ""}, {"date": "4.21~23", "text": "제14회 사모영성훈련", "note": ""}, {"date": "6.23~27", "text": "6.25 상기 나라와 민족을 위한 연합성회", "note": ""}, {"date": "8.12", "text": "일산 킨텍스 대성회", "note": ""}, {"date": "10.1~11.23", "text": "후반기 어머니기도회", "note": ""}, {"date": "10.26", "text": "새생명 가을바자회", "note": ""}, {"date": "11.17", "text": "동성애 입법반대 서울역광장집회", "note": ""}, {"date": "12.7", "text": "권종민 목사(3교구, 양육부, 전도부) · 이원효 목사(4교구, 중등부) · 김류 목사(2교구, 고등부) 부임", "note": ""}, {"date": "12.7", "text": "직분자 은퇴 감사예배", "note": ""}, {"date": "12.8", "text": "당회장 이태희 목사 사단법인 한국기독교문화유산보존협회 이사장 취임", "note": ""}]}, {"year": 2015, "joined": false, "entries": [{"date": "1.19", "text": "사단법인 한국기독교문화유산보존협회 감사예배", "note": ""}, {"date": "4.18", "text": "성복 벚꽃 축제", "note": ""}, {"date": "4.20~22", "text": "제15회 사모영성훈련", "note": ""}, {"date": "5.9", "text": "어르신 초청 잔치", "note": ""}, {"date": "6.28", "text": "동성애 규탄대회", "note": ""}, {"date": "5.31", "text": "후임 담임목사 투표", "note": ""}, {"date": "7.4", "text": "이태희 목사 부흥성역 40주년 기념 감사예배", "note": ""}, {"date": "9.29", "text": "필리핀 성복에코빌교회 설립", "note": ""}, {"date": "10.4", "text": "1대 원로장로 추대기념 감사예배", "note": ""}, {"date": "10.9", "text": "창립 제36주년 전교인 체육대회", "note": ""}, {"date": "10.24", "text": "가을바자회", "note": ""}]}, {"year": 2016, "joined": false, "entries": [{"date": "1.20~22", "text": "신년축복대성회", "note": ""}, {"date": "4.3", "text": "창립 37주년 기념 감사예배", "note": ""}, {"date": "8.7", "text": "광복 71주년 기념성회", "note": ""}, {"date": "10.22", "text": "지역사회를 위한 바자회", "note": ""}, {"date": "10.30", "text": "당회장 목사님 간증집 «기적의 순간들» 출간", "note": ""}, {"date": "11.18", "text": "임마누엘 성전 입당예배", "note": ""}, {"date": "12.4", "text": "원로장로 추대 및 직분자 은퇴 감사예배", "note": "은영우 목사(2교구, 유년부) 부임, 이찬원 목사(5교구, 초등부) 부임"}]}, {"year": 2017, "joined": true, "entries": [{"date": "1.1~1.13", "text": "신년축복대성회(기도원)", "note": ""}, {"date": "8.13", "text": "8천만 민족복음화 8.15 연합성회", "note": ""}, {"date": "8.27", "text": "종교개혁 500주년 기념 이단대책세미나", "note": ""}, {"date": "10.28", "text": "창립 38주년 이요셉 목사 위임 및 임직 감사예배", "note": ""}, {"date": "12.3", "text": "직분자 은퇴 감사예배, 조정한 목사 부임(1교구, 유치부)", "note": ""}]}]}, {"photo": null, "legacy": "wall-6", "era": "2001 — 2023", "alt": "임직식 · 강단 리모델링 · 지역 봉사", "years": [{"year": 2018, "joined": false, "entries": [{"date": "1.1~3", "text": "신년축복대성회", "note": ""}, {"date": "4.7", "text": "벚꽃축제 «꽃길만 걷자»", "note": ""}, {"date": "10.17~19", "text": "가을말씀사경회 - 김남준 목사", "note": ""}, {"date": "12.23", "text": "주일학교 성탄축하발표회", "note": ""}]}, {"year": 2019, "joined": true, "entries": [{"date": "1.13", "text": "백주호 전도사 부임(유년부)", "note": ""}, {"date": "4.7", "text": "성복교회 창립 40주년 기념예배", "note": ""}, {"date": "10.16~18", "text": "전교인 하반기 초청 간증집회 - 박태구 권사", "note": ""}, {"date": "11.10", "text": "이성진 목사 부임(2교구, 유년부)", "note": ""}, {"date": "12.1", "text": "직분자 은퇴 감사예배", "note": "은퇴권사 : 이의자 양윤희 이영자 이은순 이정애 허필수 배혜자 장복순 김복순 김윤순 양윤자 이복순 이원희"}, {"date": "12.1", "text": "최미정 전도사 부임(1, 2, 3교구, 영아부)", "note": "인턴전도사 : 최주찬(영어예배), 임경일(방송, 음향, 찬양)"}, {"date": "12.22", "text": "주일학교 성탄발표회", "note": ""}]}, {"year": 2020, "joined": false, "entries": [{"date": "1.8~10", "text": "신년축복대성회 - 이태희 원로목사님", "note": ""}, {"date": "3.8", "text": "코로나바이러스에 따른 실시간 예배 영상 송출", "note": ""}, {"date": "4.5", "text": "성복교회 창립 41주년 기념주일", "note": ""}, {"date": "10.11", "text": "성복교회 유튜브 채널 개설", "note": ""}]}, {"year": 2021, "joined": true, "entries": [{"date": "1.12~13", "text": "신년교사기도회", "note": ""}, {"date": "2.24~28", "text": "청년부 겨울캠프", "note": ""}, {"date": "4.4", "text": "성복교회 창립 42주년 기념주일", "note": ""}, {"date": "7.28~8.1", "text": "청년부 여름캠프", "note": ""}, {"date": "12.5", "text": "김정한 목사 부임(5교구, 중등부)", "note": ""}, {"date": "12.5", "text": "직분자 은퇴 감사예배", "note": "은퇴안수집사 : 강귀동 장용익 박양규 · 은퇴권사 : 조영순 정길순 성희숙 김미혜 오순임 오순호"}]}, {"year": 2022, "joined": false, "entries": [{"date": "1.12~13", "text": "신년교사기도회", "note": ""}, {"date": "4.3", "text": "성복교회 창립 43주년 기념주일", "note": ""}, {"date": "4.4", "text": "상반기 학습 · 세례식", "note": ""}, {"date": "4.23", "text": "장로, 안수집사, 권사 임직식", "note": "장로 : 권현석 김성배 · 안수집사 : 김연승 김영일 김태완 김호남 박동원 박찬우 안태호 엄익천 유영식 이승정 이원기 이인호 이장영 문일수 이종호 정재훈 최광현 허재혁 · 권사 : 강경란 김광숙 김미로 김미화 김성숙 김성혜 김정숙A 김정숙B 김태순 박기숙 박만순 박신영 배선미 서연옥 신미자 안연옥"}]}, {"year": 2023, "joined": false, "entries": [{"date": "1.10", "text": "가나 최세진 선교사 소천", "note": ""}, {"date": "1.11~13", "text": "신년교사기도회", "note": ""}, {"date": "2.15", "text": "강단 리모델링", "note": ""}, {"date": "10.1~5", "text": "필리핀 단기선교", "note": ""}, {"date": "10.6~27", "text": "가을 특별 부흥집회", "note": ""}, {"date": "10.8", "text": "황창조 목사 부임(2교구, 초등부)", "note": ""}, {"date": "11.12", "text": "박건호 목사 부임(6교구, 중등부)", "note": ""}, {"date": "12.4", "text": "직분자 은퇴 감사예배", "note": "은퇴권사 : 배수자 윤종완 이정구 이명옥 장명순"}, {"date": "12.25", "text": "성탄절 칸타타(호산나 찬양대)", "note": "협동장로 추대 : 전광진 · 명예장로 추대 : 강귀동"}]}]}]$json$::jsonb;


-- ----------------------------------------------------------------------------
-- 찾아오시는 길 한 줄(2026-12-07) — 없을 때만 만든다(처음 값은 표의 기본값 = 코드에 있던 그대로).
-- 처음 생길 때 한 번 «교역자» 그룹에 이 메뉴의 권한을 준다(설계 3.7 — 홈페이지 메뉴 전부). 이름만 같은 그룹은 건드리지 않는다.
-- ----------------------------------------------------------------------------

insert into public.group_permissions (group_id, menu_id, action)
select g.id, m.id, a.action
  from public.groups g
  join public.menus m on m.area = 'ADMIN' and m.key = 'location'
  cross join lateral unnest(m.actions) as a (action)
 where g.key = 'pastors'
   and not exists (select 1 from public.church_location)
on conflict do nothing;

insert into public.church_location (singleton)
select true where not exists (select 1 from public.church_location);

-- ----------------------------------------------------------------------------
-- 예배 시간표 처음 줄(2026-11-30 — 코드의 표를 옮긴다). 표가 비어 있을 때만 넣는다(화면에서 고친 값을 덮지 않는다).
-- 부서가 비면 장년 예배. 순서(sort)는 무리(장년 · 부서) 안의 순서.
-- ----------------------------------------------------------------------------

insert into public.worship_services (department, sort, day, name, starts_at, place, note)
select v.department::public.department_slug, v.sort, v.day::public.worship_day, v.name, v.starts_at::time, v.place, v.note
  from (values
    (null, 1, 'SUNDAY',    '주일 1부',      '07:00', '예루살렘성전 3F', null),
    (null, 2, 'SUNDAY',    '주일 2부',      '09:00', '예루살렘성전 3F', null),
    (null, 3, 'SUNDAY',    '주일 3부',      '11:30', '예루살렘성전 3F', null),
    (null, 4, 'SUNDAY',    '주일 4부',      '13:30', '예루살렘성전 3F', null),
    (null, 5, 'SUNDAY',    '주일 5부',      '15:30', '예루살렘성전 3F', null),
    (null, 6, 'DAWN',      '새벽예배',      '05:30', '임마누엘성전 3F', '월~금'),
    (null, 7, 'WEDNESDAY', '수요예배',      '19:30', '임마누엘성전 3F', null),
    (null, 8, 'FRIDAY',    '금요생수의강',  '20:30', '예루살렘성전 3F', null),
    ('INFANT',           1, 'SUNDAY',    '영아부',        '11:30', '사랑성전 1F',     null),
    ('KINDERGARTEN',     1, 'SUNDAY',    '유치부',        '11:30', '믿음성전 2F',     null),
    ('LOWER_ELEMENTARY', 1, 'SUNDAY',    '유년부',        '11:30', '소망성전 2F',     null),
    ('ELEMENTARY',       1, 'SUNDAY',    '초등부',        '11:30', '화평성전 4F',     null),
    ('MIDDLE',           1, 'SUNDAY',    '중등부',        '11:30', '벧엘성전 4F',     null),
    ('HIGH',             1, 'SUNDAY',    '고등부',        '09:00', '벧엘성전 4F',     null),
    ('ENGLISH',          1, 'SUNDAY',    '영어예배',      '14:00', '벧엘성전 4F',     null),
    ('YOUNG_ADULT',      1, 'SUNDAY',    '청년부',        '13:30', '예루살렘성전 3F', null),
    -- 요일을 앞에 — «청년수요예배» 아님(기획 D9)
    ('YOUNG_ADULT',      2, 'WEDNESDAY', '수요 청년예배', '20:30', '벧엘성전 4F',     null)
  ) as v (department, sort, day, name, starts_at, place, note)
 where not exists (select 1 from public.worship_services);

-- ----------------------------------------------------------------------------
-- 처음 그룹(설계 11절 3번) — 새로 만들 때만 처음 권한을 준다.
-- «전체 관리» 는 판정 함수가 모든 권한을 가진 것으로 보므로 권한 칸을 두지 않는다.
-- ----------------------------------------------------------------------------

insert into public.groups (key, name, description, is_system)
values ('admin', '전체 관리', '모든 메뉴의 모든 기능. 끄거나 지울 수 없다.', true)
on conflict (key) do nothing;

with created as (
  insert into public.groups (key, name, description)
  values ('content', '콘텐츠 담당', '주보 · 주일광고 · 성복의 뜰 · 교회앨범 · 설교 시트지, 분류 관리')
  on conflict (key) do nothing
  returning id
)
insert into public.group_permissions (group_id, menu_id, action)
select c.id, m.id, a.action
  from created c
  cross join public.menus m
  cross join lateral unnest(m.actions) as a (action)
 where m.area = 'ADMIN'
   and (
     m.key in ('bulletin', 'announcements', 'garden', 'album', 'resources')
     or (m.key = 'categories' and a.action in ('READ', 'CREATE', 'UPDATE'))
   );

with created as (
  insert into public.groups (key, name, description)
  values ('newcomer', '새가족 담당', '새가족 접수 처리 · 엑셀 다운로드 · 새가족 안내')
  on conflict (key) do nothing
  returning id
)
insert into public.group_permissions (group_id, menu_id, action)
select c.id, m.id, a.action
  from created c
  cross join public.menus m
  cross join lateral unnest(m.actions) as a (action)
 where m.area = 'ADMIN' and m.key in ('newcomers', 'newcomer-guide');

-- «교역자»(2026-12-07, 설계 2026-12-07 3.7) — 지금은 목사님들이 거의 다 한다. 홈페이지 메뉴 전부 + 새가족, 사용자 · 권한 ·
-- 사이트 설정(로고 · 메뉴 관리)은 뺀다. 분류는 쓰는 화면의 [편집] 창에서 더하기 · 이름 바꾸기까지(콘텐츠 담당과 같다).
-- 새로 만들 때만 처음 권한을 준다 — 홈페이지 화면이 늘면(홈 화면 · 교회소개 …) 그 단계에서 이 그룹에 붙인다.
-- 이름도 겹치지 않을 때만 — 화면에서 같은 이름의 그룹을 이미 만들었으면(key 없음) 건드리지 않는다(이름은 unique).
-- 분류는 «일부»(조회 · 더하기 · 이름 바꾸기 — 지우기 · 이력 없음, 콘텐츠 담당과 같다)로 보인다 — 의도한 것.
with created as (
  insert into public.groups (key, name, description)
  select 'pastors', '교역자', '홈페이지 메뉴 전부와 새가족. 사용자 · 권한 · 사이트 설정은 빼고'
   where not exists (select 1 from public.groups where key = 'pastors' or name = '교역자')
  on conflict do nothing
  returning id
)
insert into public.group_permissions (group_id, menu_id, action)
select c.id, m.id, a.action
  from created c
  cross join public.menus m
  cross join lateral unnest(m.actions) as a (action)
 where m.area = 'ADMIN'
   and (
     m.key in ('home', 'home-hero', 'worship', 'worship-videos', 'departments', 'announcements', 'bulletin', 'garden', 'album',
               'resources', 'newcomers', 'newcomer-guide', 'location', 'pastors', 'staff', 'training',
               'history')
     or (m.key = 'categories' and a.action in ('READ', 'CREATE', 'UPDATE'))
   );

-- ----------------------------------------------------------------------------
-- Storage 버킷 — 공개 읽기 하나. 영상 파일은 받지 않는다(설계 6.12). 한 파일 50MB(무료 요금제 한도).
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media', 'media', true, 52428800,
  array['image/webp', 'image/jpeg', 'image/png', 'application/pdf', 'application/x-hwp']
)
on conflict (id) do update set
  public             = excluded.public,
  file_size_limit    = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ----------------------------------------------------------------------------
-- 첫 관리자 — 트리거(private.on_auth_user_changed)보다 먼저 있던 로그인 계정에 사용자 정보를 만들고,
-- «전체 관리» 에 구성원이 아무도 없을 때만 첫 관리자를 정한다.
--   · 후보 = 이메일 인증을 마쳤고, 지워지지 않았고, 차단되지 않은 일반 계정.
--   · 후보가 0명이면 아무것도 하지 않는다(새 프로젝트 — 계정을 옮겨 온 뒤 그룹 소속도 함께 옮긴다).
--   · 1명이면 그 계정을 넣는다(운영: 프로젝트 담당자 한 명).
--   · 2명 이상이면 누구를 넣을지 모르므로 적용을 멈춘다 — 손으로 정한 뒤 다시 적용한다.
-- 한 번 구성원이 생기면 다시는 아무것도 하지 않는다.
-- ----------------------------------------------------------------------------

insert into public.profiles (id, email, name, must_change_password)
select u.id, coalesce(u.email, ''), left(split_part(coalesce(u.email, 'user'), '@', 1), 50), false
  from auth.users u
 where not u.is_anonymous
on conflict (id) do nothing;

do $$
declare
  admin_group uuid := (select id from public.groups where key = 'admin');
  candidates uuid[];
begin
  if exists (select 1 from public.user_groups where group_id = admin_group) then
    return;
  end if;
  select coalesce(array_agg(u.id), '{}') into candidates
    from auth.users u
    join public.profiles p on p.id = u.id and p.is_active
   where not u.is_anonymous
     and u.email_confirmed_at is not null
     and u.deleted_at is null
     and (u.banned_until is null or u.banned_until < now());
  if cardinality(candidates) = 1 then
    insert into public.user_groups (user_id, group_id) values (candidates[1], admin_group);
  elsif cardinality(candidates) > 1 then
    raise exception '첫 관리자 후보가 %명입니다 — 누구를 «전체 관리» 에 넣을지 정한 뒤 다시 적용하세요', cardinality(candidates);
  end if;
end
$$;

-- ----------------------------------------------------------------------------
-- 로고 · 파비콘 — 한 줄뿐인 설정(비어 있으면 화면이 지금 모습을 그린다)
-- ----------------------------------------------------------------------------

insert into public.site_brand (singleton) values (true) on conflict do nothing;

-- 홈 히어로가 여러 모습이 되면서(2026-12-01) — 옮기기 스크립트가 만든 처음 한 줄을 «기본» 으로(«기본» 이 없을 때만)
update public.home_hero set is_default = true
 where id = (select id from public.home_hero order by created_at limit 1)
   and not exists (select 1 from public.home_hero where is_default);
