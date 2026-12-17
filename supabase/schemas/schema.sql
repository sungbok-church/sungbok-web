-- ============================================================================
-- 성복교회 웹 DB 구조 — 정본(SSOT)
-- ============================================================================
-- 이 파일이 DB 의 «지금 모습» 전체다. 표 · 인덱스 · 권한 규칙(RLS) · 함수 · 트리거를 여기서만 고친다.
-- supabase/migrations/ 의 변경 파일은 손으로 쓰지 않는다 — `pnpm db:sync` 가 이 파일과 지금까지의
-- 변경 이력을 비교해 만든다. 초기 행(메뉴 · 그룹 · 코드 묶음 · Storage 버킷)은 데이터라 이 파일에 쓸 수 없고
-- (스키마 비교는 insert 를 다루지 않는다) supabase/reference.sql 에 있다.
--
-- 설계: .md/specs/2026-11-17-admin-design.md · 결정: .md/decisions/0019-db-schema-ssot-uuid-v7.md
--
-- 규칙
--   · id 는 uuid v7(private.uuid_v7()) — 만든 순서대로 커져 인덱스 끝에만 붙는다. 예외: 변경 이력(숫자),
--     연결 표(두 칸을 합친 키), 코드 묶음(key — reference.sql 에서만 생긴다).
--   · 공개 주소에 쓰는 값(주보 날짜 · 영상 id · slug)은 id 와 따로 둔다 — 주소를 고쳐도 다른 표가 깨지지 않는다.
--   · 달력 날짜(주보 · 설교 · 방문 예정일)는 date, 순간(등록 · 수정 시각)은 timestamptz.
--   · *_by 칸(누가)은 외래 키를 걸지 않은 uuid 다. 사용자는 끄고, 한 번도 쓰지 않은 계정만 지운다 — 어느 *_by 칸 ·
--     변경 이력에든 그 사람이 있으면 지우지 못한다(private.in_use 가 created_by · updated_by · deleted_by · handled_by 이름의
--     uuid 칸을 모두 훑는다 — ⚠ 사람을 가리키는 칸을 새로 만들면 이 이름 중 하나로). 칸마다 외래 키를 걸면 인덱스가 표마다 세 개씩 는다.
--   · created_* · updated_* · deleted_by 는 화면이 보내도 무시하고 트리거(private.stamp)가 채운다.
--   · 공개용 키(anon)와 로그인 사용자(authenticated)에게는 기본 권한을 모두 거두고 필요한 것만 준다
--     (Supabase 는 새 표에 모든 권한을 붙인다 — 파일 맨 끝 «권한» 절).
--   · 권한 판정은 private.has_permission 하나. RLS 에서는 (select …) 로 감싸 쿼리당 한 번만 부른다.
--   · 함수는 모두 search_path = '' — 이름을 전부 스키마까지 적는다.
--   · 동시 수정: 저장할 때 화면이 열었던 updated_at 을 함께 보내 `where id = $1 and updated_at = $2` 로 고친다.
--     0줄이면 «다른 사람이 먼저 고쳤습니다». updated_at 은 트리거가 매번 바꾼다.

-- ----------------------------------------------------------------------------
-- 스키마 · 확장
-- ----------------------------------------------------------------------------

-- private: API(PostgREST)로 열리지 않는 스키마 — 판정 함수 · 트리거 함수 · 내부 뷰를 둔다.
create schema if not exists private;

-- ----------------------------------------------------------------------------
-- enum — 프로그램이 분기하는 값. 값은 모두 영문 대문자(공통코드와 같은 규칙).
-- 화면에 이름을 보여야 하는 enum(콘텐츠 상태 · 새가족 구분 · 새가족 상태)은 같은 값의 잠긴 공통코드 묶음이 있다 —
-- 이름 · 순서는 코드 관리 화면에서 바꾸고, 값은 enum 이 정한다(supabase/tests 가 둘이 같은지 잠근다).
-- 사람이 정하는 분류는 분류(categories) · 공통코드(codes)다.
-- 값은 추가만 쉽다(빼거나 이름을 바꾸려면 타입을 새로 만들어야 한다). 화면의 TS 타입과의 일치는
-- src/shared/api/supabase/enumParity.test.ts 가 잠근다.
-- ----------------------------------------------------------------------------

create type public.content_status    as enum ('DRAFT', 'PUBLISHED');
create type public.resource_section  as enum ('SUNDAY', 'SERIES', 'SEASONAL');
create type public.news_feed         as enum ('ANNOUNCEMENTS', 'GARDEN');
create type public.date_source       as enum ('EVENT', 'UPLOAD');
create type public.file_kind         as enum ('IMAGE', 'PDF', 'HWP');
create type public.menu_area         as enum ('ADMIN', 'SITE');
create type public.permission_action as enum ('READ', 'CREATE', 'UPDATE', 'DELETE', 'PURGE', 'EXPORT', 'HISTORY');
create type public.newcomer_intent   as enum ('REGISTER', 'INQUIRY');
create type public.newcomer_status   as enum ('NEW', 'CONTACTED', 'DONE');
create type public.audit_action      as enum ('INSERT', 'UPDATE', 'DELETE', 'EXPORT');
create type public.hero_media_kind   as enum ('PHOTO', 'YOUTUBE');
create type public.department_slug   as enum ('INFANT', 'KINDERGARTEN', 'LOWER_ELEMENTARY', 'ELEMENTARY',
                                              'MIDDLE', 'HIGH', 'YOUNG_ADULT', 'ENGLISH');
create type public.worship_day       as enum ('SUNDAY', 'DAWN', 'WEDNESDAY', 'FRIDAY');
-- 홈페이지 분류(메뉴 안 항목)의 종류(ADR 0034) — BUILTIN: 코드로 만든 페이지, VIDEO: 유튜브 재생목록을 연결한 영상 페이지
create type public.site_page_kind    as enum ('BUILTIN', 'VIDEO');
-- 원로 · 담임목사 두 줄의 자리(pastors.role) · 파비콘을 어디서 가져오나(site_brand.favicon_from) — 프로그램이 분기하는 값이라 enum
-- (2026-12-08 점검 — 전에는 글자 칸 + check).
create type public.pastor_role       as enum ('LEAD', 'EMERITUS');
create type public.favicon_source    as enum ('LOGO', 'OWN');
-- 알림 메일의 종류(ADR 0038) — 받을지는 사람마다 켠다(profiles.notify_kinds). 종류마다 필요한 메뉴 권한은 private.notification_menu 가 정한다.
create type public.notification_kind as enum ('NEWCOMER');

-- ----------------------------------------------------------------------------
-- id 생성 — uuid v7(RFC 9562). Postgres 18 의 내장 uuidv7() 이 Supabase 에 열리면 본문만
-- `select uuidv7()` 로 바꾼다(이미 만든 값은 그대로 쓸 수 있다).
-- 앞 48비트 = 1970 년부터의 밀리초, 버전 칸 = 7, 나머지는 gen_random_uuid() 의 무작위 값.
-- ----------------------------------------------------------------------------

create function private.uuid_v7() returns uuid
language sql volatile parallel safe
set search_path = ''
as $$
  select encode(
    set_bit(
      set_bit(
        overlay(
          uuid_send(gen_random_uuid())
          placing substring(int8send((extract(epoch from clock_timestamp()) * 1000)::bigint) from 3)
          from 1 for 6
        ),
        52, 1
      ),
      53, 1
    ),
    'hex'
  )::uuid
$$;

-- ----------------------------------------------------------------------------
-- 사용자 · 그룹 · 메뉴 · 권한
-- ----------------------------------------------------------------------------

-- 로그인 계정 한 명. id = auth.users.id. 계정이 생기면 트리거(private.on_auth_user_changed)가 만든다.
-- email 은 auth.users 의 사본이다 — 트리거가 맞추고 화면에서는 바꿀 수 없다(목록 화면이 auth 스키마를 읽지 않게).
create table public.profiles (
  id                   uuid primary key references auth.users (id) on delete restrict,
  email                text not null,
  name                 text not null check (char_length(btrim(name)) between 1 and 50),
  -- 지정하면 «다음세대 부서» 에서 그 부서만 다룬다. 비어 있으면 모든 부서.
  department           public.department_slug,
  is_active            boolean not null default true,
  must_change_password boolean not null default true,
  -- 알림 메일(ADR 0038): 받을 주소(비우면 로그인 이메일) · 켠 알림(처음엔 모두 꺼짐 — 받을 사람이 적다, 2026-12-10 사용자)
  notify_email         text check (notify_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(notify_email) <= 100),
  notify_kinds         public.notification_kind[] not null default '{}',
  created_at           timestamptz not null default now(),
  created_by           uuid,
  updated_at           timestamptz not null default now(),
  updated_by           uuid
);

-- 사용자 그룹. key 는 reference.sql 이 만든 그룹만 갖는다(코드가 이름 대신 key 로 가리킨다).
-- is_system(«전체 관리»)은 모든 권한을 가진 것으로 판정하고, 끄거나 지울 수 없다.
create table public.groups (
  id          uuid primary key default private.uuid_v7(),
  key         text unique check (key ~ '^[a-z][a-z0-9-]*$'),
  name        text not null unique check (char_length(btrim(name)) between 1 and 50),
  description text check (char_length(description) <= 200),
  is_system   boolean not null default false,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  created_by  uuid,
  updated_at  timestamptz not null default now(),
  updated_by  uuid,
  check (not is_system or (is_active and key is not null))
);

create table public.user_groups (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  group_id   uuid not null references public.groups (id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by uuid,
  primary key (user_id, group_id)
);
create index user_groups_group_id_idx on public.user_groups (group_id);

-- 메뉴. 행은 reference.sql 로 들어간다(메뉴 하나 = 화면 코드 하나). 화면에서는 label · is_active · sort 만 바꾼다
-- (private.guard_menus). label 이 비면 default_label 을 쓴다(«기본 이름으로» = label 을 비운다).
-- 예외: 홈페이지 메뉴 안의 분류 중 화면이 이미 있는 종류(kind — 지금은 VIDEO)는 화면에서 더하고 지운다(ADR 0034).
-- 메뉴의 child_kinds 가 그 밑에 더할 수 있는 종류다(예배 = {VIDEO}).
-- actions 는 그 화면에 있는 기능 — 권한 화면(그룹 × 기능 표)이 이 목록을 읽어 그린다.
create table public.menus (
  id            uuid primary key default private.uuid_v7(),
  area          public.menu_area not null,
  key           text not null check (key ~ '^[a-z][a-z0-9-]*$'),
  parent_id     uuid,
  default_label text not null check (char_length(default_label) between 1 and 50),
  label         text check (char_length(label) between 1 and 50),
  -- 묶음 머리(콘텐츠 · 시스템 등)는 주소가 없다.
  path          text check (path ~ '^/'),
  sort          integer not null default 0,
  is_active     boolean not null default true,
  -- 끌 수 없는 메뉴(사용자 · 그룹 · 메뉴 관리, 홈이 고정 링크로 가리키는 페이지).
  is_locked     boolean not null default false,
  actions       public.permission_action[] not null default '{}',
  -- 홈페이지 분류의 종류(BUILTIN: 코드로 만든 페이지 — reference.sql 로만, VIDEO: 화면에서 더하고 지운다)
  kind          public.site_page_kind not null default 'BUILTIN',
  -- 이 메뉴 밑에 화면에서 더할 수 있는 분류 종류(reference.sql 로만)
  child_kinds   public.site_page_kind[] not null default '{}',
  created_at    timestamptz not null default now(),
  created_by    uuid,
  updated_at    timestamptz not null default now(),
  updated_by    uuid,
  unique (area, key),
  unique (id, area),
  -- 상위 메뉴는 같은 영역 안에서만(관리자 메뉴 밑에 홈페이지 메뉴가 붙지 않게).
  foreign key (parent_id, area) references public.menus (id, area),
  check (not (is_locked and not is_active)),
  check (path is not null or cardinality(actions) = 0),
  check (area = 'ADMIN' or cardinality(actions) = 0),
  -- 홈페이지 메뉴 이름은 짧게 — 위쪽 메뉴(대메뉴)는 한 줄에 여섯 개가 로고와 함께 놓이고, 하위는 펼침 열 · 페이지 제목이 된다.
  check (area = 'ADMIN' or char_length(label) <= case when parent_id is null then 8 else 20 end),
  -- 화면에서 만든 분류는 처음 이름(default_label)도 같은 한도
  check (kind = 'BUILTIN' or char_length(default_label) <= 20),
  check (kind = 'BUILTIN' or (area = 'SITE' and parent_id is not null)),
  check (area = 'SITE' or cardinality(child_kinds) = 0)
);
create index menus_parent_idx on public.menus (parent_id, area, sort);

-- 영상 분류의 카테고리(ADR 0034) — 공개 영상 목록 위의 고르기 단추. 관리자 «예배 영상» 에서 save_video_categories 로 고친다.
-- 분류를 지우면 함께 지워진다. 이름은 한 분류 안에서 겹치지 않는다(저장 한 번에 두 이름을 맞바꿀 수 있게 끝에서 검사).
create table public.video_categories (
  id         uuid primary key default private.uuid_v7(),
  menu_id    uuid not null references public.menus (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 20 and name = btrim(name)),
  sort       integer not null default 0,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  unique (menu_id, name) deferrable initially deferred,
  unique (id, menu_id)
);
create index video_categories_menu_idx on public.video_categories (menu_id, sort);

-- 카테고리 ↔ 유튜브 재생목록 — 카테고리 하나에 재생목록 여럿. 분류(menu_id)는 카테고리의 분류와 같아야 한다(받기 · 변경 이력이
-- 분류로 묶는다). 카테고리를 지우면 함께 지워진다.
create table public.video_playlists (
  id          uuid primary key default private.uuid_v7(),
  menu_id     uuid not null,
  category_id uuid not null,
  playlist_id text not null check (playlist_id ~ '^[A-Za-z0-9_-]{10,64}$'),
  sort        integer not null default 0,
  created_at  timestamptz not null default now(),
  created_by  uuid,
  updated_at  timestamptz not null default now(),
  updated_by  uuid,
  foreign key (category_id, menu_id) references public.video_categories (id, menu_id) on delete cascade,
  unique (category_id, playlist_id)
);
create index video_playlists_menu_idx on public.video_playlists (menu_id);
create index video_playlists_category_idx on public.video_playlists (category_id, menu_id);

-- 그룹의 권한 한 칸 = «메뉴 + 기능». action 은 그 메뉴의 actions 안의 값이어야 한다(private.guard_group_permissions).
create table public.group_permissions (
  group_id   uuid not null references public.groups (id) on delete cascade,
  menu_id    uuid not null references public.menus (id) on delete cascade,
  action     public.permission_action not null,
  created_at timestamptz not null default now(),
  created_by uuid,
  primary key (group_id, menu_id, action)
);
create index group_permissions_menu_id_idx on public.group_permissions (menu_id);

-- ----------------------------------------------------------------------------
-- 분류(카테고리 · 칩) — 콘텐츠를 사람이 나누는 이름(주일광고 분류 · 앨범 분류 · 설교 시트지 묶음).
-- 묶음(category_groups)은 reference.sql 로만 생기고, 분류는 «콘텐츠 › 분류 관리» 화면에서 더한다.
-- 글의 분류 칸은 (묶음 key, 분류 id) 두 칸으로 가리킨다 — 앨범에 주일광고 분류가 들어가지 않게.
-- slug 는 공개 주소의 거르기 값(?category=event)이라 영문 소문자다. 한 번 정하면 바꾸지 않는다(guard_categories).
-- ----------------------------------------------------------------------------

create table public.category_groups (
  key  text primary key check (key ~ '^[A-Z][A-Z0-9_]*$'),
  name text not null check (char_length(name) between 1 and 50),
  sort integer not null default 0
);

create table public.categories (
  id         uuid primary key default private.uuid_v7(),
  group_key  text not null references public.category_groups (key),
  slug       text not null check (slug ~ '^[a-z0-9][a-z0-9-]*$' and char_length(slug) <= 50),
  label      text not null check (char_length(btrim(label)) between 1 and 50),
  sort       integer not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  unique (group_key, slug),
  unique (group_key, id),
  unique (group_key, label)
);
create index categories_group_sort_idx on public.categories (group_key, sort);

-- ----------------------------------------------------------------------------
-- 공통코드 — 프로그램을 고치지 않고 관리자가 바꾸는 값(직분 등)과, enum 값의 화면 이름(콘텐츠 상태 · 새가족 상태 등).
-- 묶음 key · 코드 값은 영문 대문자(NEWCOMER_STATUS › NEW). 묶음은 reference.sql 로만 생긴다.
-- 잠긴 묶음(is_locked — enum 과 같은 값)은 코드를 더하거나 끄거나 값을 바꿀 수 없고, 이름 · 순서만 바꾼다(guard_codes).
-- ----------------------------------------------------------------------------

create table public.code_groups (
  key         text primary key check (key ~ '^[A-Z][A-Z0-9_]*$'),
  name        text not null check (char_length(name) between 1 and 50),
  description text check (char_length(description) <= 200),
  is_locked   boolean not null default false,
  sort        integer not null default 0
);

create table public.codes (
  id          uuid primary key default private.uuid_v7(),
  group_key   text not null references public.code_groups (key),
  code        text not null check (code ~ '^[A-Z][A-Z0-9_]*$' and char_length(code) <= 50),
  label       text not null check (char_length(btrim(label)) between 1 and 50),
  sort        integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  created_by  uuid,
  updated_at  timestamptz not null default now(),
  updated_by  uuid,
  unique (group_key, code),
  unique (group_key, id),
  unique (group_key, label)
);
create index codes_group_sort_idx on public.codes (group_key, sort);

-- ----------------------------------------------------------------------------
-- 파일(공통) — 모든 화면이 이 두 표만 쓴다. 글은 파일을 직접 가리키지 않고 항상 묶음을 가리킨다.
-- 한 묶음은 한 자리에만 붙는다(각 *_list_id 칸이 유일). 어느 자리에 붙었는지는 private.file_list_owners 뷰.
-- ----------------------------------------------------------------------------

create table public.file_lists (
  id         uuid primary key default private.uuid_v7(),
  -- 어느 화면의 묶음인가 — 쓰기 권한을 이 메뉴로 판정한다.
  menu_id    uuid not null references public.menus (id),
  created_at timestamptz not null default now(),
  created_by uuid
);
create index file_lists_menu_id_idx on public.file_lists (menu_id);
-- 어느 글에도 붙지 않은 지 24시간 넘은 묶음 찾기(예약 작업).
create index file_lists_created_at_idx on public.file_lists (created_at);

-- 묶음 안의 파일 한 개. Storage 경로는 `<메뉴 key>/<묶음 id>/<파일 id>.<확장자>` — 한글 원래 이름은
-- original_name 에만 둔다(Storage 는 한글 키를 받지 않는 경우가 있다). 같은 Storage 파일을 여러 행이 가리킬 수 있다.
create table public.files (
  id            uuid primary key default private.uuid_v7(),
  list_id       uuid not null references public.file_lists (id) on delete cascade,
  sort          integer not null,
  bucket        text not null,
  path          text not null check (path !~ '(^/|\.\.)'),
  kind          public.file_kind not null,
  width         integer check (width > 0),
  height        integer check (height > 0),
  bytes         bigint not null check (bytes >= 0),
  original_name text not null check (char_length(original_name) between 1 and 255),
  alt           text check (char_length(alt) <= 300),
  -- 폭별로 미리 만든 파일 [[가로 px, 경로], …] — 홈 히어로 · 부서 사진만 채운다(ADR 0013).
  variants      jsonb check (variants is null or jsonb_typeof(variants) = 'array'),
  created_at    timestamptz not null default now(),
  created_by    uuid,
  updated_at    timestamptz not null default now(),
  updated_by    uuid,
  -- 순서 바꾸기는 한 번에 여러 줄을 고치므로 묶음 끝에서 검사한다.
  constraint files_list_sort_key unique (list_id, sort) deferrable initially deferred,
  check ((width is null) = (height is null)),
  check (kind <> 'IMAGE' or width is not null)
);
-- Storage 의 실제 파일을 지워도 되는지(가리키는 행이 남았는지) 찾기.
create index files_bucket_path_idx on public.files (bucket, path);

-- ----------------------------------------------------------------------------
-- 콘텐츠 — 휴지통(deleted_at)이 있는 표. 공개 화면은 «공개 + 삭제 안 됨» 만 읽는다.
-- 휴지통 보내기 · 복구는 «삭제» 권한, 그 밖의 수정은 «수정» 권한(private.guard_content).
-- ----------------------------------------------------------------------------

-- 주보. 공개 주소 = 주일 날짜(/news/bulletin/2026-11-15).
create table public.bulletins (
  id            uuid primary key default private.uuid_v7(),
  date          date not null,
  pages_list_id uuid not null unique references public.file_lists (id),
  status        public.content_status not null default 'DRAFT',
  created_at    timestamptz not null default now(),
  created_by    uuid,
  updated_at    timestamptz not null default now(),
  updated_by    uuid,
  deleted_at    timestamptz,
  deleted_by    uuid
);
-- 같은 주일의 주보는 하나(휴지통에 든 것은 빼고). 목록(날짜 내림차순)도 이 인덱스를 거꾸로 읽는다.
create unique index bulletins_date_key on public.bulletins (date) where deleted_at is null;
create index bulletins_deleted_at_idx on public.bulletins (deleted_at) where deleted_at is not null;

-- 주일광고 · 성복의 뜰(영상 하나 = 글 하나). 공개 주소 = 유튜브 영상 id.
create table public.news_videos (
  id             uuid primary key default private.uuid_v7(),
  feed           public.news_feed not null,
  title          text not null check (char_length(title) between 1 and 200),
  category_group text not null generated always as (
                   case feed when 'ANNOUNCEMENTS' then 'ANNOUNCEMENTS_CATEGORY' else 'GARDEN_CATEGORY' end
                 ) stored,
  category_id    uuid not null,
  date           date not null,
  date_from      public.date_source not null default 'EVENT',
  -- 비어 있으면 공개 목록에 싣지 않는다(기존 사이트에서 옮긴 글 중 영상이 없는 것).
  video_id       text check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  thumbnail      text,
  poster         text,
  description    text check (char_length(description) <= 5000),
  status         public.content_status not null default 'DRAFT',
  -- 기존 사이트 글번호(«게시판-글번호», 0401-147) — 오픈 전 다시 가져오기가 같은 글인지 이것으로 본다.
  legacy_id      text check (legacy_id ~ '^[0-9]{4}-[0-9]+$'),
  created_at     timestamptz not null default now(),
  created_by     uuid,
  updated_at     timestamptz not null default now(),
  updated_by     uuid,
  deleted_at     timestamptz,
  deleted_by     uuid,
  foreign key (category_group, category_id) references public.categories (group_key, id)
);
create unique index news_videos_video_key on public.news_videos (feed, video_id)
  where deleted_at is null and video_id is not null;
create unique index news_videos_legacy_key on public.news_videos (legacy_id) where legacy_id is not null;
create index news_videos_feed_date_idx on public.news_videos (feed, date desc);
create index news_videos_category_idx on public.news_videos (category_group, category_id);
create index news_videos_deleted_at_idx on public.news_videos (deleted_at) where deleted_at is not null;

-- 교회앨범. 공개 주소 = slug. 기존 글은 기존 번호(«2»)를 그대로, 새 글은 albums_slug_seq(1000 부터 —
-- 기존 사진첩 게시판 번호는 한 자리 수라 오픈 전 다시 가져와도 겹치지 않는다).
create sequence public.albums_slug_seq start with 1000;
create table public.albums (
  id               uuid primary key default private.uuid_v7(),
  slug             text not null default nextval('public.albums_slug_seq')::text check (slug ~ '^[0-9]+$'),
  title            text not null check (char_length(title) between 1 and 200),
  category_group   text not null default 'ALBUM_CATEGORY' check (category_group = 'ALBUM_CATEGORY'),
  category_id      uuid not null,
  images_list_id   uuid not null unique references public.file_lists (id),
  status           public.content_status not null default 'DRAFT',
  created_at       timestamptz not null default now(),
  created_by       uuid,
  updated_at       timestamptz not null default now(),
  updated_by       uuid,
  deleted_at       timestamptz,
  deleted_by       uuid,
  foreign key (category_group, category_id) references public.categories (group_key, id)
);
create unique index albums_slug_key on public.albums (slug) where deleted_at is null;
create index albums_created_at_idx on public.albums (created_at desc);
create index albums_category_idx on public.albums (category_group, category_id);
create index albums_deleted_at_idx on public.albums (deleted_at) where deleted_at is not null;

-- 설교 시트지. 공개 주소 = slug — 기존 글은 «게시판-글번호»(0404-40), 새 글은 resources_slug_seq 의 숫자.
-- 묶음(series)은 분류마다 다른 분류 묶음이다: 주일 강해 이름 · 시리즈 이름 · 가정/명절/절기.
create sequence public.resources_slug_seq start with 1;
create table public.resources (
  id             uuid primary key default private.uuid_v7(),
  slug           text not null default nextval('public.resources_slug_seq')::text
                   check (slug ~ '^([0-9]{4}-)?[0-9]+$'),
  section        public.resource_section not null,
  series_group   text not null generated always as (
                   case section when 'SUNDAY' then 'RESOURCE_SUNDAY'
                                when 'SERIES' then 'RESOURCE_SERIES'
                                else 'RESOURCE_SEASONAL' end
                 ) stored,
  series_id      uuid not null,
  episode        integer check (episode > 0),
  title          text not null check (char_length(title) between 1 and 200),
  -- 사용 날짜 — 문서 · 제목에서 확인된 것만. 모르면 비우고 year 만 둔다.
  date           date,
  year           smallint check (year between 1950 and 2100),
  passage        text check (char_length(passage) <= 100),
  -- 원본 파일(PDF · 한글). 이미지로만 제공되는 자료에는 없다.
  file_list_id   uuid unique references public.file_lists (id),
  -- 미리보기 쪽(미리보기 없는 한글 파일은 빈 묶음).
  pages_list_id  uuid not null unique references public.file_lists (id),
  status         public.content_status not null default 'DRAFT',
  created_at     timestamptz not null default now(),
  created_by     uuid,
  updated_at     timestamptz not null default now(),
  updated_by     uuid,
  deleted_at     timestamptz,
  deleted_by     uuid,
  foreign key (series_group, series_id) references public.categories (group_key, id),
  check (date is null or year is null or year = extract(year from date))
);
create unique index resources_slug_key on public.resources (slug) where deleted_at is null;
create index resources_section_date_idx on public.resources (section, date desc nulls last);
create index resources_series_idx on public.resources (series_group, series_id, episode);
create index resources_deleted_at_idx on public.resources (deleted_at) where deleted_at is not null;

-- 시트지 ↔ 설교 영상(유튜브 영상 id) — 다대다. 부모(시트지)와 함께 움직인다.
create table public.resource_videos (
  resource_id uuid not null references public.resources (id) on delete cascade,
  video_id    text not null check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  created_at  timestamptz not null default now(),
  created_by  uuid,
  primary key (resource_id, video_id)
);
-- 설교 영상 페이지가 «이 영상의 시트지» 를 찾는다.
create index resource_videos_video_id_idx on public.resource_videos (video_id);

-- ----------------------------------------------------------------------------
-- 사이트 화면
-- ----------------------------------------------------------------------------

-- 홈 히어로 — 여러 모습을 만들어 두고 하나만 홈에 보인다(2026-12-01 사용자 — 시안 B). «기본»(is_default)은 늘 하나 —
-- 기간(show_from ~ show_until, 서울 날짜)을 정한 모습은 그 기간에만 저절로 보이고, 끝나면 «기본» 으로 돌아간다. 기간이 겹치면
-- 늦게 시작하는 쪽. «기본» 은 기간이 없고 지울 수 없다(바꾸기는 public.set_home_hero_default). 대표 사진은 어느 종류에서나 필수.
create table public.home_hero (
  id               uuid primary key default private.uuid_v7(),
  name             text not null default '기본' check (char_length(btrim(name)) between 1 and 40),
  is_default       boolean not null default false,
  show_from        date,
  show_until       date,
  kind             public.hero_media_kind not null default 'PHOTO',
  photo_list_id    uuid not null unique references public.file_lists (id),
  youtube_video_id text check (youtube_video_id ~ '^[A-Za-z0-9_-]{11}$'),
  created_at       timestamptz not null default now(),
  created_by       uuid,
  updated_at       timestamptz not null default now(),
  updated_by       uuid,
  check ((kind = 'YOUTUBE') = (youtube_video_id is not null)),
  check ((show_from is null) = (show_until is null)),
  check (show_from is null or show_from <= show_until),
  check (not (is_default and show_from is not null))
);
-- «기본» 은 하나뿐
create unique index home_hero_default_key on public.home_hero (is_default) where is_default;

-- 로고 · 파비콘 — 한 줄뿐(singleton, reference.sql 이 만든다). 로고는 홈페이지 머리 · 관리자 왼쪽 위 · 관리자 로그인에,
-- 파비콘은 브라우저 탭 · 휴대폰 바로가기 아이콘에 쓴다(2026-12-01 사용자). 비어 있으면 화면이 지금 모습(파란 점 · 교회 아이콘 ·
-- 레포의 자주색 파비콘)을 그린다. 로고를 올리면 로고가 «성복교회» 글자를 대신한다(«교회 이름 보이기» 칸은 없앴다 — 2026-12-01
-- 사용자). 파비콘은 «로고와 같게»(LOGO) 또는 «따로 올리기»(OWN — 비면 레포 파비콘).
create table public.site_brand (
  id               uuid primary key default private.uuid_v7(),
  singleton        boolean not null default true unique check (singleton),
  logo_list_id     uuid unique references public.file_lists (id),
  favicon_from     public.favicon_source not null default 'OWN',
  favicon_list_id  uuid unique references public.file_lists (id),
  created_at       timestamptz not null default now(),
  created_by       uuid,
  updated_at       timestamptz not null default now(),
  updated_by       uuid
);

-- 홈 화면 — 한 줄뿐(singleton, reference.sql 이 만든다. 2026-12-07 ADR 0035 · 설계 2026-12-07 3.3). 홈의 표어 · 사진 띠.
-- 첫 화면(히어로)은 home_hero(여러 모습). 사진 띠가 비면 화면이 레포의 사진을 쓴다.
create table public.home_page (
  id               uuid primary key default private.uuid_v7(),
  singleton        boolean not null default true unique check (singleton),
  -- 표어: 윗줄(«2026년 표어») · 표어(줄바꿈 그대로) · 색을 넣을 낱말(표어 안의 글자 — 없으면 색 없음) · 성경 구절
  motto_eyebrow    text not null default '2026년 표어' check (char_length(btrim(motto_eyebrow)) between 1 and 30),
  motto_text       text not null default E'새 사람을 입고\n묵은 땅을 기경하라'
                   check (char_length(btrim(motto_text)) between 1 and 80),
  motto_accent     text default '묵은 땅' check (char_length(btrim(motto_accent)) between 1 and 20),
  motto_verse      text default '에베소서 4:22–24 · 호세아 10:12' check (char_length(btrim(motto_verse)) between 1 and 80),
  -- 사진 띠(여러 장 · 순서). 비면 레포의 사진
  strip_list_id    uuid unique references public.file_lists (id),
  created_at       timestamptz not null default now(),
  created_by       uuid,
  updated_at       timestamptz not null default now(),
  updated_by       uuid
);

-- 새가족 안내 — 한 줄뿐(singleton, reference.sql 이 만든다. 2026-12-07 ADR 0035 · 설계 2026-12-07 3.4). 홈 «처음 오신 분께»
-- (배경 사진 · 윗줄 · 제목 · 소개 글)와 등록·문의 창의 «새가족 과정 안내»(등록 절차 · 새가족 과정). 배경 사진이 비면 화면이
-- 레포의 사진을 쓴다. 등록 · 문의 칸과 개인정보 동의 문구는 코드에 남는다(동의 문구는 CONSENT_VERSION 과 함께 바뀌어야 해서).
-- 절차 · 과정은 줄 목록(jsonb 배열 — 순서 그대로) — 항목 모양 · 글자 수는 화면 입력(newcomerGuideInput)이 지키고 여기는 크기만.
create table public.newcomer_guide (
  id               uuid primary key default private.uuid_v7(),
  singleton        boolean not null default true unique check (singleton),
  bg_list_id       uuid unique references public.file_lists (id),
  eyebrow          text not null default 'NEW FAMILY' check (char_length(eyebrow) <= 40),
  heading          text not null default '처음 오신 분께' check (char_length(btrim(heading)) between 1 and 30),
  lead             text not null check (char_length(btrim(lead)) between 1 and 200),
  -- 등록 절차 [{ title, desc }] — 번호(01 …)는 순서로
  steps            jsonb not null check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) between 1 and 12
                                         and octet_length(steps::text) <= 12000),
  -- 새가족 과정 [{ title, desc }] — 주 이름(«1주»)은 순서로(화면)
  weeks            jsonb not null check (jsonb_typeof(weeks) = 'array' and jsonb_array_length(weeks) between 1 and 12
                                         and octet_length(weeks::text) <= 12000),
  created_at       timestamptz not null default now(),
  created_by       uuid,
  updated_at       timestamptz not null default now(),
  updated_by       uuid
);

-- 찾아오시는 길 — 한 줄뿐(singleton, reference.sql 이 만든다. 2026-12-07 ADR 0035 · 설계 2026-12-07 3.5). 주소 · 건물 · 주차 ·
-- 대중교통 · 전화 · 응대 시간 · 이메일. 찾아오시는 길 페이지 · 꼬리말 · 홈 «처음 오신 분께» · 새가족 등록 창이 같은 값을 쓴다.
-- 지도 검색어는 주소에서 만든다(화면). 여러 줄 칸(주차 · 대중교통 · 응대 시간)은 줄바꿈 그대로. 처음 값은 코드에 있던 그대로.
create table public.church_location (
  id               uuid primary key default private.uuid_v7(),
  singleton        boolean not null default true unique check (singleton),
  address          text not null default '서울특별시 동대문구 장안벚꽃로 139'
                   check (char_length(btrim(address)) between 1 and 100),
  address_detail   text default '성복교회 예루살렘성전' check (char_length(btrim(address_detail)) between 1 and 60),
  phone            text not null default '02-2245-5840' check (phone ~ '^[0-9+()\- ]{3,20}$'),
  phone_hours      text default E'평일 09:00 – 18:00\n주일 종일 응대'
                   check (char_length(btrim(phone_hours)) between 1 and 100),
  -- 팩스 — «찾아오시는 길» 전화 카드에만 보인다(처음 값은 예전 홈페이지 «찾아오시는 길» 의 번호, 2026-12-10).
  fax              text default '02-2246-7780' check (fax ~ '^[0-9+()\- ]{3,20}$'),
  email            text default 'sungbok1979@naver.com'
                   check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 100),
  parking          text default E'교회 주차장\n예배 시간 무료 이용' check (char_length(btrim(parking)) between 1 and 200),
  transit          text default E'지하철 5호선 장한평역 도보 7분\n버스 장안초교 정류장 하차'
                   check (char_length(btrim(transit)) between 1 and 200),
  created_at       timestamptz not null default now(),
  created_by       uuid,
  updated_at       timestamptz not null default now(),
  updated_by       uuid
);

-- 원로 · 담임목사 — 두 줄 고정(role LEAD · EMERITUS, reference.sql 이 만든다. 2026-12-07 ADR 0035 · 설계 2026-12-07 3.5).
-- 교회소개 › 담임목사 · 원로목사의 편지지(사진 · 첫 줄 · 큰 글 · 인사말 · 이름 · 서명). 담임목사 값은 홈 «담임목사 인사» ·
-- 섬기는 이들 · 꼬리말도 쓴다. 인사말은 빈 줄 = 문단, 줄바꿈 = 줄. 사진 · 서명 묶음이 비면 화면이 레포의 그림을 쓴다.
create table public.pastors (
  id               uuid primary key default private.uuid_v7(),
  role             public.pastor_role not null unique,
  name             text not null check (char_length(btrim(name)) between 1 and 20),
  photo_list_id    uuid unique references public.file_lists (id),
  sign_list_id     uuid unique references public.file_lists (id),
  salutation       text not null check (char_length(btrim(salutation)) between 1 and 20),
  headline         text not null check (char_length(btrim(headline)) between 1 and 120),
  greeting         text not null check (char_length(btrim(greeting)) between 1 and 3000),
  created_at       timestamptz not null default now(),
  created_by       uuid,
  updated_at       timestamptz not null default now(),
  updated_by       uuid
);

-- 섬기는 이들 — 한 줄뿐(singleton, reference.sql 이 만든다. 2026-12-07 ADR 0035 · 설계 2026-12-07 3.5). 명단은 줄 목록(jsonb
-- members — [{ role_id: 직분(공통코드 STAFF_ROLE 의 id — 다음세대 담당자와 같은 직분, 2026-12-08), name, duties: [담당…],
-- photo: 묶음 안 파일 경로 | null, legacy: 레포 사진 이름 | null }], 순서 그대로). 직분 이름 · 순서는 코드 관리의 값. 사진은 한 묶음(photos_list_id)에 모으고 사람마다 그 안의 경로를 적는다. 올린 사진이 없으면 legacy(처음
-- 홈페이지에서 옮긴 레포 사진), 그것도 없으면 빈 자리. 항목 모양 · 글자 수는 화면 입력(aboutListsInput)이 지키고 여기는 크기만.
create table public.staff_page (
  id               uuid primary key default private.uuid_v7(),
  singleton        boolean not null default true unique check (singleton),
  photos_list_id   uuid unique references public.file_lists (id),
  members          jsonb not null check (jsonb_typeof(members) = 'array' and jsonb_array_length(members) <= 60
                                         and octet_length(members::text) <= 80000),
  created_at       timestamptz not null default now(),
  created_by       uuid,
  updated_at       timestamptz not null default now(),
  updated_by       uuid
);

-- 양육·훈련 — 한 줄뿐(singleton, 2026-12-07). 코스(기초 · 성장 · 섬김) › 과정 — stages [{ title, courses: [{ name, weeks, description }] }].
-- 코스 수는 화면이 정한다(셋). 항목 모양 · 글자 수는 화면 입력(aboutListsInput)이 지키고 여기는 크기만 — 입력 한도까지 한글로
-- 채우면 약 79KB 라 그 위로(aboutListsInput.test 가 «가장 긴 입력 ≤ 이 한도» 를 잠근다).
create table public.training_page (
  id               uuid primary key default private.uuid_v7(),
  singleton        boolean not null default true unique check (singleton),
  stages           jsonb not null check (jsonb_typeof(stages) = 'array' and jsonb_array_length(stages) between 1 and 6
                                        and octet_length(stages::text) <= 100000),
  created_at       timestamptz not null default now(),
  created_by       uuid,
  updated_at       timestamptz not null default now(),
  updated_by       uuid
);

-- 연혁 — 한 줄뿐(singleton, 2026-12-17). 교회 벽 «성복의 역사적 발자취» 의 구성 그대로 쪽 목록 — pages [{ photo: 묶음 안 파일 경로
-- | null, legacy: 레포 사진 이름 | null, era: 시대(«1979 — 2000» — 머리에 작게, 비면 안 보임), alt, years: [{ year, joined: 앞 해와 한 단, entries: [{ date, text, note }] }] }], 순서 그대로.
-- 사진은 한 묶음(photos_list_id)에 모으고 쪽마다 그 안의 경로를 적는다. 올린 사진이 없으면 legacy(벽을 찍은 레포 사진), 그것도 없으면
-- 사진 없이. 항목 모양 · 글자 수는 화면 입력(aboutListsInput)이 지키고 여기는 크기만 — 입력 한도까지 채운 크기 위로
-- (aboutListsInput.test 가 «가장 긴 입력 ≤ 이 한도» 를 잠근다).
create table public.history_page (
  id               uuid primary key default private.uuid_v7(),
  singleton        boolean not null default true unique check (singleton),
  photos_list_id   uuid unique references public.file_lists (id),
  pages            jsonb not null check (jsonb_typeof(pages) = 'array' and jsonb_array_length(pages) between 1 and 12
                                        and octet_length(pages::text) <= 1000000),
  created_at       timestamptz not null default now(),
  created_by       uuid,
  updated_at       timestamptz not null default now(),
  updated_by       uuid
);

-- 다음세대 부서 — 8줄 고정(가져오기 스크립트가 만든다. 화면에서 추가 · 삭제하지 않는다).
-- 부서 이름은 코드에 남는다(설계 6.13). 예배 요일 · 시간 · 장소는 예배 시간표(worship_services)의 그 부서 줄.
create table public.departments (
  id             uuid primary key default private.uuid_v7(),
  slug           public.department_slug not null unique,
  ages           text not null check (char_length(btrim(ages)) between 1 and 50),
  tagline        text not null check (char_length(btrim(tagline)) between 1 and 100),
  intro          text not null check (char_length(btrim(intro)) between 1 and 3000),
  extra          text check (char_length(extra) <= 300),
  -- 첫 장이 도입부 사진, 나머지가 쇼케이스. 최소 한 장은 화면 규칙(설계 6.13).
  photos_list_id uuid not null unique references public.file_lists (id),
  created_at     timestamptz not null default now(),
  created_by     uuid,
  updated_at     timestamptz not null default now(),
  updated_by     uuid
);

create table public.department_staff (
  id             uuid primary key default private.uuid_v7(),
  department_id  uuid not null references public.departments (id) on delete cascade,
  sort           integer not null,
  name           text not null check (char_length(btrim(name)) between 1 and 50),
  -- 직분(목사 · 전도사 · 간사 …) — 공통코드 STAFF_ROLE 에서 고른다.
  role_group     text not null default 'STAFF_ROLE' check (role_group = 'STAFF_ROLE'),
  role_id        uuid not null,
  greeting       text check (char_length(greeting) <= 1000),
  photo_list_id  uuid unique references public.file_lists (id),
  created_at     timestamptz not null default now(),
  created_by     uuid,
  updated_at     timestamptz not null default now(),
  updated_by     uuid,
  constraint department_staff_sort_key unique (department_id, sort) deferrable initially deferred,
  foreign key (role_group, role_id) references public.codes (group_key, id)
);
create index department_staff_role_idx on public.department_staff (role_group, role_id);

-- 예배 시간표(2026-11-30 사용자 — 코드에서 DB 로) — 홈 «이번 주 예배» · 찾아오시는 길 · 다음세대 부서 페이지가 읽는다.
-- 부서가 비면 장년 예배, 있으면 그 부서의 예배(부서 담당자가 자기 부서 줄을 고친다 — can_edit_worship).
-- 무리(장년 · 부서 하나)마다 화면이 통째로 저장한다(save_worship · save_department). sort 는 무리 안의 순서.
create table public.worship_services (
  id          uuid primary key default private.uuid_v7(),
  department  public.department_slug,
  sort        integer not null,
  day         public.worship_day not null,
  name        text not null check (char_length(btrim(name)) between 1 and 30),
  starts_at   time not null,
  place       text not null check (char_length(btrim(place)) between 1 and 50),
  -- 반복 안내(새벽예배 «월~금» 등)
  note        text check (char_length(note) <= 30),
  created_at  timestamptz not null default now(),
  created_by  uuid,
  updated_at  timestamptz not null default now(),
  updated_by  uuid
);
create index worship_services_department_idx on public.worship_services (department, sort);

-- ----------------------------------------------------------------------------
-- 새가족 · 스팸 제한 · 변경 이력
-- ----------------------------------------------------------------------------

-- 새가족 등록 · 문의. 방문자에게는 어떤 권한도 없다 — 접수는 Server Action 이 검증한 뒤 서버 전용 키로 넣는다.
-- 접수한 날부터 1년이 지나면 처리 상태와 상관없이 완전히 지운다(public.purge_expired).
create table public.newcomers (
  id              uuid primary key default private.uuid_v7(),
  intent          public.newcomer_intent not null,
  name            text not null check (char_length(name) between 1 and 50),
  phone           text not null check (phone ~ '^[0-9+][0-9 -]{7,19}$'),
  visit_date      date,
  message         text check (char_length(message) <= 2000),
  -- 동의한 시각과 동의한 문구의 판(문구가 바뀌어도 그때 무엇에 동의했는지 남는다).
  consent_at      timestamptz not null,
  consent_version text not null check (char_length(consent_version) between 1 and 20),
  status          public.newcomer_status not null default 'NEW',
  handled_by      uuid,
  handled_at      timestamptz,
  note            text check (char_length(note) <= 2000),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  updated_by      uuid
);
-- 접수함(상태별 최신순) · 첫 화면의 «처리 안 된 건수».
create index newcomers_status_created_idx on public.newcomers (status, created_at desc);
-- 보관 기간이 지난 접수 지우기.
create index newcomers_created_at_idx on public.newcomers (created_at);

-- 새가족 접수 횟수 제한 — 서버는 요청마다 따로 떠서 메모리로 셀 수 없다. 서버 전용 키로만 읽고 쓴다.
-- key_hash = 접속 IP 의 해시(IP 를 그대로 두지 않는다). 하루 지난 줄은 public.purge_expired 가 지운다.
create table public.submission_attempts (
  id       bigint generated always as identity primary key,
  key_hash text not null check (char_length(key_hash) between 16 and 128),
  at       timestamptz not null default now()
);
create index submission_attempts_key_at_idx on public.submission_attempts (key_hash, at desc);
create index submission_attempts_at_idx on public.submission_attempts (at);

-- 유튜브 재생목록에서 받아 둔 영상(묶음 E — .md/specs/2026-11-25-videos-from-youtube-plan.md). 영상은 유튜브만 관리한다 —
-- 이 표는 사이트가 빨리 읽고 쿼터 · 유튜브 장애가 화면에 닿지 않게 받아 둔 사본이다. 유튜브 값만 담고(제목 · 설명 원문),
-- 시리즈 · 회차 · 설교일 같은 것은 읽을 때 뽑는다. page = 영상 분류의 주소 마지막 조각(sunday 등 — 메뉴의 VIDEO 분류,
-- ADR 0034). 같은 영상이 두 페이지에 있으면 두 줄, 한 페이지의 두 재생목록에 있으면 앞 재생목록의 한 줄.
-- 누구나 읽고, 쓰기는 서버 전용 키(replace_youtube_videos)만. 분류를 지우면 그 페이지 줄도 지운다(forget_video_menu).
create table public.youtube_videos (
  page         text not null check (page ~ '^[a-z][a-z0-9-]*$'),
  video_id     text not null check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  -- 재생목록 안의 순서(0 부터)
  position     integer not null,
  title        text not null,
  description  text not null default '',
  -- 영상을 올린(공개한) 시각 · 재생목록에 넣은 시각(올린 시각이 없을 때만 쓴다)
  published_at timestamptz,
  added_at     timestamptz,
  -- 목록용 · 플레이어 포스터용 썸네일 주소
  thumbnail    text not null,
  poster       text not null,
  synced_at    timestamptz not null default now(),
  -- 이 영상이 든 재생목록(이 분류에 연결된 것만, video_playlists.playlist_id) — 카테고리를 가른다(한 영상이 여러 카테고리에)
  playlist_ids text[] not null default '{}',
  primary key (page, video_id)
);
create index youtube_videos_page_position_idx on public.youtube_videos (page, position);

-- 페이지마다 마지막으로 받은 때 · 받는 중인 때 — 여러 서버가 동시에 받지 않게(claim_youtube_sync). 서버 전용 키만.
-- item_counts = 마지막으로 받은 때 재생목록마다의 영상 수({재생목록 id: 수}) — 수가 그대로인 재생목록은 다시 받지 않는다.
create table public.youtube_sync (
  page        text primary key check (page ~ '^[a-z][a-z0-9-]*$'),
  synced_at   timestamptz,
  claimed_at  timestamptz,
  item_counts jsonb not null default '{}'
);

-- 교회 유튜브 채널의 재생목록(ADR 0034) — 관리자 «예배 영상» 이 카테고리에 넣을 재생목록을 고를 때 읽는다(화면을 열 때마다
-- 유튜브를 부르지 않게). 매일 받기와 화면의 [새로 고침]이 통째로 바꾼다(replace_channel_playlists — 서버 전용 키).
create table public.youtube_channel_playlists (
  playlist_id text primary key check (playlist_id ~ '^[A-Za-z0-9_-]{10,64}$'),
  title       text not null,
  item_count  integer not null default 0,
  thumbnail   text,
  -- 채널의 재생목록 순서(0 부터)
  position    integer not null,
  synced_at   timestamptz not null default now()
);

-- 변경 이력 — 추가만 한다(수정 · 삭제 권한을 아무에게도 주지 않는다). 2년이 지난 줄은 예약 작업(purge_expired)이 지운다(ADR 0036).
-- changes: 등록 = 새 값, 삭제 = 지워진 값, 수정 = 바뀐 칸만 {칸: [이전, 이후]}.
-- 개인정보 칸은 값 대신 null(어느 칸이 바뀌었는지만). 딸린 행은 parent_* 로 부모 글에 묶는다.
create table public.audit_log (
  id           bigint generated always as identity primary key,
  table_name   text not null,
  -- 연결 표(두 칸 키)는 id 가 없어 null — parent_* 로 찾는다.
  row_id       uuid,
  parent_table text,
  parent_id    uuid,
  action       public.audit_action not null,
  -- 누가 — 사람이 없는 변경(예약 작업 · 가져오기 · 변경 파일)은 null = «시스템».
  -- 엑셀 다운로드 기록은 화면이 이 칸 · at · row_id · parent_* 를 보낼 수 없다(칸 단위 GRANT) — 기본값이 채운다.
  actor_id     uuid default auth.uid(),
  at           timestamptz not null default now(),
  changes      jsonb not null default '{}',
  check ((parent_table is null) = (parent_id is null)),
  -- 엑셀 다운로드는 여러 건이라 행을 가리키지 않는다(건수는 changes.count).
  check (action = 'EXPORT' or row_id is not null or parent_id is not null)
);
-- 글 한 건의 이력(각 화면의 «변경 이력» 창) · 딸린 행의 이력. 기간별 색인은 전체 «변경 이력» 화면과 함께 지웠다
-- (2026-11-26 — 읽는 곳이 없고 이력을 남기는 모든 쓰기에 비용만 든다).
create index audit_log_row_idx on public.audit_log (table_name, row_id, id desc) where row_id is not null;
create index audit_log_parent_idx on public.audit_log (parent_table, parent_id, id desc) where parent_id is not null;
-- 표 하나의 이력(메뉴 · 분류 · 코드 · 예배 시간표 화면의 «변경 이력» · 새가족 엑셀 받기 기록 — row_id 가 없어 위 색인에 없다)과
-- «쓰인 적 있나»(private.in_use · audit_mentions — 표 이름으로 좁힌 뒤 칸 값을 본다). 없으면 이력 표 전체를 훑는다(2026-12-08 점검).
create index audit_log_table_idx on public.audit_log (table_name, id desc);
-- 사용자를 지울 수 있나(private.in_use — 무엇이든 바꾼 적이 있는가). 사람 없는 변경(null)은 넣지 않는다.
create index audit_log_actor_idx on public.audit_log (actor_id) where actor_id is not null;

-- ----------------------------------------------------------------------------
-- 파일 묶음의 주인 — 묶음이 어느 글의 어느 자리에 붙었는가.
-- ⚠ *_list_id 칸을 새로 만들면 여기에 한 줄을 더한다. 빠뜨리면 예약 작업이 그 자리의 파일을 «주인 없음» 으로
--   보고 지운다 — supabase/tests/database 의 검사가 «file_lists 를 가리키는 칸이 전부 여기 있는가» 를 잠근다.
-- ----------------------------------------------------------------------------

create view private.file_list_owners as
  -- own_draft_by: 임시저장 글이면 등록한 사람(«등록» 권한만 있는 사람이 자기 임시저장 글의 파일을 고칠 수 있게), 아니면 null.
  select pages_list_id as list_id, 'bulletins'::text as owner_table, id as owner_id,
         (status = 'PUBLISHED' and deleted_at is null) as is_public, null::public.department_slug as department,
         case when status = 'DRAFT' and deleted_at is null then created_by end as own_draft_by
    from public.bulletins
  union all
  select images_list_id, 'albums', id, (status = 'PUBLISHED' and deleted_at is null), null,
         case when status = 'DRAFT' and deleted_at is null then created_by end
    from public.albums
  union all
  select file_list_id, 'resources', id, (status = 'PUBLISHED' and deleted_at is null), null,
         case when status = 'DRAFT' and deleted_at is null then created_by end
    from public.resources where file_list_id is not null
  union all
  select pages_list_id, 'resources', id, (status = 'PUBLISHED' and deleted_at is null), null,
         case when status = 'DRAFT' and deleted_at is null then created_by end
    from public.resources
  union all
  select photo_list_id, 'home_hero', id, (is_default or show_from is not null), null, null::uuid
    from public.home_hero
  union all
  select logo_list_id, 'site_brand', id, true, null, null::uuid
    from public.site_brand where logo_list_id is not null
  union all
  select favicon_list_id, 'site_brand', id, true, null, null::uuid
    from public.site_brand where favicon_list_id is not null
  union all
  select strip_list_id, 'home_page', id, true, null, null::uuid
    from public.home_page where strip_list_id is not null
  union all
  select bg_list_id, 'newcomer_guide', id, true, null, null::uuid
    from public.newcomer_guide where bg_list_id is not null
  union all
  select photo_list_id, 'pastors', id, true, null, null::uuid
    from public.pastors where photo_list_id is not null
  union all
  select sign_list_id, 'pastors', id, true, null, null::uuid
    from public.pastors where sign_list_id is not null
  union all
  select photos_list_id, 'staff_page', id, true, null, null::uuid
    from public.staff_page where photos_list_id is not null
  union all
  select photos_list_id, 'history_page', id, true, null, null::uuid
    from public.history_page where photos_list_id is not null
  union all
  select photos_list_id, 'departments', id, true, slug, null::uuid
    from public.departments
  union all
  -- 별칭을 쓰지 않는다 — 검사가 «표.칸» 글자로 빠진 자리를 찾는다.
  select department_staff.photo_list_id, 'department_staff', department_staff.id, true, departments.slug, null::uuid
    from public.department_staff join public.departments on departments.id = department_staff.department_id
   where department_staff.photo_list_id is not null;

-- 어느 글에도 붙지 않은, 만든 지 8일 넘은 묶음(예약 작업이 Storage 파일과 함께 지운다). 쓰던 내용 임시 보관이 7일이라
-- 그 안에 «불러오기» 한 글의 올린 파일이 지워지지 않게 하루를 더 둔다(설계 6.9).
create view private.orphan_file_lists as
  select l.id, l.menu_id, l.created_at
    from public.file_lists l
   where l.created_at < now() - interval '8 days'
     and not exists (select 1 from private.file_list_owners o where o.list_id = l.id);

-- ----------------------------------------------------------------------------
-- 권한 판정
-- security definer — 판정에 필요한 표(그룹 · 권한)를 사용자가 직접 읽을 수 없어도 판정할 수 있게.
-- stable — 같은 쿼리 안에서는 같은 답. RLS 에서는 (select …) 로 감싸 쿼리당 한 번만 부른다.
-- ----------------------------------------------------------------------------

-- 로그인한 사람이 활성 계정이고 «전체 관리» 그룹(활성)에 속하는가.
create function private.is_full_admin() returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.profiles p
      join public.user_groups ug on ug.user_id = p.id
      join public.groups g on g.id = ug.group_id
     where p.id = (select auth.uid())
       and p.is_active
       and g.is_system
       and g.is_active
  )
$$;

-- 로그인한 사람이 이 그룹의 구성원인가(그룹이 켜져 있는지는 보지 않는다 — 꺼진 내 그룹도 내 그룹이다).
-- «전체 관리» 가 아닌 사람은 내 그룹에만 사람을 넣고 빼며(guard_user_groups), 대상의 그룹이 모두 내 그룹일 때만 그 계정을
-- 관리한다(can_manage_user). 같은 그룹이면 그 그룹의 권한(꺼진 그룹 · 꺼진 메뉴의 잠자는 권한도)이 나와 같이 살고 같이 잔다 —
-- 내게 없는 권한을 줄 수 없다(권한 올리기 방지 ②).
create function private.is_my_group(p_group uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_groups ug
     where ug.user_id = (select auth.uid()) and ug.group_id = p_group
  )
$$;

-- 이 사람이 «메뉴 key + 기능» 을 갖는가. 사용자가 활성이고, 메뉴가 사용 중이고 그 기능이 있으며,
-- 속한 활성 그룹 중 하나가 그 권한을 갖거나 «전체 관리» 일 때 참. 여러 그룹이면 합친다.
-- 로그인한 사람의 판정은 has_permission, 다른 사람의 판정(새가족 알림 받을 사람)은 이 함수를 직접 쓴다.
create function private.user_has_permission(p_user uuid, p_menu text, p_action public.permission_action)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.profiles p
      join public.menus m on m.area = 'ADMIN' and m.key = p_menu
     where p.id = p_user
       and p.is_active
       and m.is_active
       and p_action = any (m.actions)
       and exists (
         select 1
           from public.user_groups ug
           join public.groups g on g.id = ug.group_id and g.is_active
          where ug.user_id = p.id
            and (
              g.is_system
              or exists (
                select 1 from public.group_permissions gp
                 where gp.group_id = g.id and gp.menu_id = m.id and gp.action = p_action
              )
            )
       )
  )
$$;

-- 로그인한 사람의 권한 판정 — RLS 에서는 (select …) 로 감싸 쿼리당 한 번만 부른다.
create function private.has_permission(p_menu text, p_action public.permission_action) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.user_has_permission((select auth.uid()), p_menu, p_action)
$$;

-- 화면용: 로그인한 사람이 가진 권한 목록(메뉴 key, 기능) — 왼쪽 메뉴와 버튼을 그릴 때 한 번 읽는다.
-- 판정 함수는 API 로 열리지 않는 private 스키마라, 화면 · Server Action 은 이 함수로 받는다.
-- 막는 것은 여전히 RLS 다(이 목록은 그릴지 말지만 정한다).
-- user_has_permission 과 같은 판정을 한 쿼리로(메뉴 × 기능마다 함수를 부르면 관리자 화면 · 저장마다 100번 넘게 돈다 — 2026-12-08).
-- supabase/tests 가 두 판정이 같은지 잠근다.
create function public.my_permissions()
returns table (menu_key text, action public.permission_action)
language sql stable security definer
set search_path = ''
as $$
  select m.key, a.action
    from public.menus m
    cross join lateral unnest(m.actions) as a (action)
   where m.area = 'ADMIN'
     and m.is_active
     and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_active)
     and exists (
       select 1
         from public.user_groups ug
         join public.groups g on g.id = ug.group_id and g.is_active
        where ug.user_id = (select auth.uid())
          and (
            g.is_system
            or exists (
              select 1 from public.group_permissions gp
               where gp.group_id = g.id and gp.menu_id = m.id and gp.action = a.action
            )
          )
     )
$$;

-- 화면 · 지키는 규칙용: 로그인한 사람의 부서 범위 — «전체 관리» 가 아니고 담당 부서가 정해져 있으면 그 부서, 아니면 null(범위 없음).
-- 부서 범위가 있는 사람은 다른 사람의 부서를 자기 부서로만 정하고(비우면 모든 부서가 된다) 자기 부서의 사용자만 관리한다
-- (권한 올리기 방지 ③ — guard_profiles · guard_user_groups · can_manage_user). 자기 행만 읽으므로 로그인한 사람의 권한으로 돈다.
create function public.my_department_limit() returns public.department_slug
language sql stable
set search_path = ''
as $$
  select p.department
    from public.profiles p
   where p.id = (select auth.uid())
     and not private.is_full_admin()
$$;

-- 이 사용자가 로그인한 사람의 부서 범위 안에 있는가 — 범위가 없거나 대상의 부서가 내 부서와 같을 때 참.
create function private.in_my_department(p_target uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select case
    when public.my_department_limit() is null then true
    else exists (
      select 1 from public.profiles p
       where p.id = p_target and p.department = public.my_department_limit()
    )
  end
$$;

-- 로그인한 사람이 이 사용자의 비밀번호를 초기화하거나 계정을 관리(이름 · 부서 · 끄기 · 켜기 — guard_profiles 가 이것으로 막는다)
-- 할 수 있는가. 비밀번호 초기화는 만능 키(Auth API)로 해서 DB 트리거가 막지 못하므로 서버가 먼저 이것으로 확인한다(설계 6.4 ①).
-- 사용자 수정 권한이 있고, 대상이 자기 자신이 아니고, «전체 관리» 가 아니면: 대상이 속한 그룹이 모두 내 그룹이고
-- («전체 관리» 그룹은 빼고, is_my_group — 그룹이 없는 사람도 된다) 대상이 내 부서 범위 안일 때만 참 — 비밀번호를 초기화하면
-- 그 계정(과 권한 · 부서 범위)을 받는 것과 같다(권한 올리기 방지 ② · ③). 대상이 꺼져 있어도 같은 기준이다(켜면 권한이 살아난다).
create function public.can_manage_user(p_target uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.has_permission('users', 'UPDATE')
     and p_target is distinct from (select auth.uid())
     and (
       private.is_full_admin()
       or (
         not exists (
           select 1 from public.user_groups ug join public.groups g on g.id = ug.group_id
            where ug.user_id = p_target and (g.is_system or not private.is_my_group(g.id))
         )
         and private.in_my_department(p_target)
       )
     )
$$;

-- 한 번도 쓰이지 않은 그룹 · 사용자 · 분류 · 코드만 지운다(2026-11-30 사용자 결정 — 실수로 만든 것을 지우려고). 쓰인 적이
-- 있으면(구성원 · 글 · 직분 · 변경 이력이 가리키면) 지우지 않고 끈다 — 이력의 «누가» · 글의 분류가 빈칸(uuid)이 되지 않게(설계 6.6).
-- 시스템이 만든 것(reference.sql — 그룹 key · 만든 사람 없는 분류 · 코드, 잠긴 코드 묶음)도 쓰인 것으로 본다 — 지워도 다시 적용하면
-- 되살아난다. 지키는 규칙(guard_*)과 화면의 [삭제] 표시(deletable)가 이것 하나로 판정한다.

-- 그 표들의 변경 이력(changes)에 이 id 가 칸 값으로 있었는가 — 등록 · 삭제는 {칸: 값}, 수정은 {칸: [이전, 이후]}.
-- 표 이름으로 좁힌다(이력은 쌓이기만 한다 — audit_log_row_idx 의 table_name).
create function private.audit_mentions(p_tables text[], p_fields text[], p_id uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.audit_log a, unnest(p_fields) f
     where a.table_name = any (p_tables)
       and a.changes ? f
       and (a.changes ->> f = p_id::text or a.changes -> f @> to_jsonb(p_id::text))
  )
$$;

create function private.in_use(p_table text, p_id uuid) returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  col record;
  hit boolean;
begin
  case p_table
    -- 그룹: 시스템 그룹 · key 가 있는 그룹(reference.sql), 구성원이 있거나 있었던 그룹(사람의 이력에 남는다). 권한 표만 고친 그룹은 쓰이지 않은 것.
    when 'groups' then
      return exists (select 1 from public.groups g where g.id = p_id and (g.is_system or g.key is not null))
        or exists (select 1 from public.user_groups ug where ug.group_id = p_id)
        or exists (
          select 1 from public.audit_log a
           where a.table_name = 'user_groups' and a.changes ->> 'group_id' = p_id::text
        );
    -- 사용자: «전체 관리» 구성원(소속은 화면에서 바꾸지 못한다), 무엇이든 바꾼 적이 있으면(이력의 «누가»), 어느 표의 *_by 칸에든
    -- 있으면(값을 바꾸지 않고 저장하면 이력은 남지 않아도 updated_by 는 남는다 · 파일 묶음 · 새가족 처리). 남이 그 사람을 만들고
    -- 그룹에 넣은 것은 그 사람이 쓴 것이 아니다.
    when 'profiles' then
      if exists (
        select 1 from public.user_groups ug join public.groups g on g.id = ug.group_id
         where ug.user_id = p_id and g.is_system
      ) or exists (select 1 from public.audit_log a where a.actor_id = p_id) then
        return true;
      end if;
      for col in
        select c.relname as table_name, a.attname as column_name
          from pg_catalog.pg_attribute a
          join pg_catalog.pg_class c on c.oid = a.attrelid
          join pg_catalog.pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'public' and c.relkind = 'r' and not a.attisdropped
           and a.atttypid = 'uuid'::pg_catalog.regtype
           and a.attname in ('created_by', 'updated_by', 'deleted_by', 'handled_by')
      loop
        execute format('select exists (select 1 from public.%I where %I = $1)', col.table_name, col.column_name)
          into hit using p_id;
        if hit then
          return true;
        end if;
      end loop;
      return false;
    -- 분류: 만든 사람 없음(reference.sql), 글이 가리키거나(휴지통 포함 — 외래 키) 가리킨 적이 있으면
    when 'categories' then
      return exists (select 1 from public.categories c where c.id = p_id and c.created_by is null)
        or exists (select 1 from public.news_videos n where n.category_id = p_id)
        or exists (select 1 from public.albums n where n.category_id = p_id)
        or exists (select 1 from public.resources n where n.series_id = p_id)
        or private.audit_mentions(
          array['news_videos', 'albums', 'resources'], array['category_id', 'series_id'], p_id
        );
    -- 코드: 만든 사람 없음 · 잠긴 묶음(enum 과 짝), 담당자 직분이 가리키거나 가리킨 적이 있으면
    when 'codes' then
      return exists (
          select 1 from public.codes c join public.code_groups g on g.key = c.group_key
           where c.id = p_id and (c.created_by is null or g.is_locked)
        )
        or exists (select 1 from public.department_staff s where s.role_id = p_id)
        -- 섬기는 이들 명단(jsonb — 줄마다 role_id, 2026-12-08 직분 통일)과 그 이력(명단 통째로 남는다)
        or exists (
          select 1 from public.staff_page s, jsonb_array_elements(s.members) m where m ->> 'role_id' = p_id::text
        )
        or exists (
          select 1 from public.audit_log a
           where a.table_name = 'staff_page' and strpos(a.changes::text, p_id::text) > 0
        )
        or private.audit_mentions(array['department_staff'], array['role_id'], p_id);
    else
      return true;
  end case;
end
$$;

-- 화면의 [삭제] 를 보일 줄 — 받은 id 중 로그인한 사람이 지울 수 있는 것만(권한 + 쓰인 적 없음). 지울 때는 행 권한 · 지키는 규칙이 다시 본다.
-- 그룹은 «전체 관리» 만, 사용자는 그 계정을 관리할 수 있을 때만(can_manage_user — 자기 자신 · 남의 그룹 사람 아님).
create function public.deletable(p_table text, p_ids uuid[]) returns uuid[]
language plpgsql stable security definer
set search_path = ''
as $$
declare
  found uuid[] := '{}';
  x uuid;
  -- 권한부터 — 없으면 무거운 판정(in_use 는 이력 · 글 표를 훑는다)을 하지 않는다. 한 번에 500개까지(한 화면의 줄)
  allowed boolean := case p_table
    when 'groups' then private.has_permission('groups', 'DELETE') and private.is_full_admin()
    when 'profiles' then private.has_permission('users', 'DELETE')
    when 'categories' then private.has_permission('categories', 'DELETE')
    when 'codes' then private.has_permission('codes', 'DELETE')
    else false
  end;
begin
  if not allowed then
    return found;
  end if;
  foreach x in array coalesce(p_ids[1:500], '{}') loop
    if (p_table <> 'profiles' or public.can_manage_user(x)) and not private.in_use(p_table, x) then
      found := found || x;
    end if;
  end loop;
  return found;
end
$$;

-- 한 번에 저장하는 함수 — 여러 표를 한 트랜잭션으로 바꾼다(하나라도 막히면 전부 되돌린다).
-- 로그인한 사람의 권한으로 돈다(security invoker — 행 권한 · 지키는 규칙 · 감사 로그가 그대로). 화면을 연 뒤 다른 사람이
-- 바꿨으면(updated_at · 그룹 소속 · 권한 표가 그때와 다르면) 아무것도 바꾸지 않고 null — 화면은 «다른 사람이 먼저 고쳤습니다».

-- 사용자 고치기: 이름 · 부서 · 사용 여부 · 알림 메일 + 그룹 소속. p_seen_group_ids 는 화면을 열었을 때의 그룹 목록.
-- 사용자 정보를 그룹보다 먼저 고친다 — guard_profiles 의 «관리할 수 있는 사람인가» 는 바꾸기 전 그룹으로 본다.
create function public.save_user(
  p_id uuid,
  p_updated_at timestamptz,
  p_name text,
  p_department public.department_slug,
  p_is_active boolean,
  p_group_ids uuid[],
  p_seen_group_ids uuid[],
  p_notify_email text,
  p_notify_kinds public.notification_kind[]
) returns timestamptz
language plpgsql
set search_path = ''
as $$
declare
  saved timestamptz;
begin
  -- 같은 사람을 동시에 저장하면 차례로(앞 저장이 끝난 뒤 판을 다시 본다)
  perform 1 from public.profiles where id = p_id for update;
  if (select coalesce(array_agg(ug.group_id order by ug.group_id), '{}')
        from public.user_groups ug where ug.user_id = p_id)
     is distinct from
     (select coalesce(array_agg(distinct g order by g), '{}') from unnest(p_seen_group_ids) g) then
    return null;
  end if;
  update public.profiles
     set name = p_name, department = p_department, is_active = p_is_active,
         notify_email = p_notify_email,
         notify_kinds = array(select distinct k from unnest(coalesce(p_notify_kinds, '{}')) k order by k)
   where id = p_id and updated_at = p_updated_at
  returning updated_at into saved;
  if saved is null then
    return null;
  end if;
  -- «전체 관리» 소속은 목록에 없어도 지우지 않는다(화면에서 바꾸지 않는다 — 넣으려 하면 guard_user_groups 가 막는다)
  delete from public.user_groups ug
   where ug.user_id = p_id and ug.group_id <> all (coalesce(p_group_ids, '{}'))
     and not exists (select 1 from public.groups g where g.id = ug.group_id and g.is_system);
  insert into public.user_groups (user_id, group_id)
  select distinct p_id, g
    from unnest(coalesce(p_group_ids, '{}')) g
   where not exists (select 1 from public.user_groups ug where ug.user_id = p_id and ug.group_id = g);
  return saved;
end
$$;

-- 그룹 고치기: 이름 · 설명 · 사용 여부 + 권한 표('메뉴key:기능' 목록). p_permissions 가 null 이면 권한은 그대로
-- («전체 관리» 처럼 권한 표가 없는 그룹). p_seen_permissions 는 화면을 열었을 때의 권한 표.
create function public.save_group(
  p_id uuid,
  p_updated_at timestamptz,
  p_name text,
  p_description text,
  p_is_active boolean,
  p_permissions text[],
  p_seen_permissions text[]
) returns timestamptz
language plpgsql
set search_path = ''
as $$
declare
  saved timestamptz;
begin
  perform 1 from public.groups where id = p_id for update;
  if p_permissions is not null
     and (select coalesce(array_agg(m.key || ':' || gp.action order by m.key || ':' || gp.action), '{}')
            from public.group_permissions gp join public.menus m on m.id = gp.menu_id
           where gp.group_id = p_id)
         is distinct from
         (select coalesce(array_agg(distinct x order by x), '{}') from unnest(p_seen_permissions) x) then
    return null;
  end if;
  update public.groups
     set name = p_name, description = p_description, is_active = p_is_active
   where id = p_id and updated_at = p_updated_at
  returning updated_at into saved;
  if saved is null or p_permissions is null then
    return saved;
  end if;
  delete from public.group_permissions gp
   using public.menus m
   where gp.group_id = p_id and m.id = gp.menu_id
     and (m.key || ':' || gp.action) <> all (p_permissions);
  insert into public.group_permissions (group_id, menu_id, action)
  select distinct p_id, m.id, split_part(x, ':', 2)::public.permission_action
    from unnest(p_permissions) x
    join public.menus m on m.area = 'ADMIN' and m.key = split_part(x, ':', 1)
   where not exists (
     select 1 from public.group_permissions gp
      where gp.group_id = p_id and gp.menu_id = m.id and gp.action::text = split_part(x, ':', 2)
   );
  return saved;
end
$$;

-- 그룹 만들기: 그룹과 처음 권한 표를 함께. 권한이 막히면 그룹도 만들지 않는다.
create function public.create_group(p_name text, p_description text, p_permissions text[]) returns uuid
language plpgsql
set search_path = ''
as $$
declare
  new_id uuid;
begin
  insert into public.groups (name, description) values (p_name, p_description) returning id into new_id;
  insert into public.group_permissions (group_id, menu_id, action)
  select distinct new_id, m.id, split_part(x, ':', 2)::public.permission_action
    from unnest(coalesce(p_permissions, '{}')) x
    join public.menus m on m.area = 'ADMIN' and m.key = split_part(x, ':', 1);
  return new_id;
end
$$;

-- 다음세대 부서 한 번에 저장(설계 6.13) — 부서 칸 · 사진 묶음 · 담당자(넣기 · 고치기 · 빼기 · 순서)를 한 트랜잭션으로.
-- p_staff = [{id(새 사람은 null), name, role_id, greeting, photo_list_id}, …] — 이 순서가 화면의 순서다(sort 1, 2, …).
-- 목록에 없는 담당자는 뺀다. 화면을 연 뒤 누가 저장했으면(updated_at 이 다르면) 아무것도 바꾸지 않고 null.
-- 로그인한 사람의 권한으로 돈다(security invoker) — 담당 부서가 아니면 부서 행 고치기가 0줄이라 null(RLS · can_edit_department).
-- 담당자를 고쳐도 부서 행의 수정 시각이 늘 바뀐다(이 함수로만 고친다) — 동시 수정은 부서 행 하나로 본다.
create function public.save_department(
  p_slug public.department_slug,
  p_updated_at timestamptz,
  p_ages text,
  p_tagline text,
  p_intro text,
  p_extra text,
  p_photos_list_id uuid,
  p_staff jsonb,
  p_worship jsonb default null,
  p_worship_seen jsonb default null
) returns timestamptz
language plpgsql
set search_path = ''
as $$
declare
  dept uuid;
  saved timestamptz;
begin
  -- 예배 시간표 줄도 함께(p_worship 가 null 이면 그대로). 화면을 연 뒤 «예배 시간표» 화면에서 바뀌었으면 아무것도 바꾸지 않는다
  if p_worship is not null and private.worship_changed(p_slug, p_worship_seen) then
    return null;
  end if;
  update public.departments
     set ages = p_ages, tagline = p_tagline, intro = p_intro, extra = nullif(btrim(p_extra), ''),
         photos_list_id = p_photos_list_id
   where slug = p_slug and updated_at = p_updated_at
  returning id, updated_at into dept, saved;
  if saved is null then
    return null;
  end if;
  delete from public.department_staff s
   where s.department_id = dept
     and s.id not in (
       select (e ->> 'id')::uuid from jsonb_array_elements(coalesce(p_staff, '[]')) e where e ->> 'id' is not null
     );
  update public.department_staff s
     set sort = x.ord, name = x.e ->> 'name', role_id = (x.e ->> 'role_id')::uuid,
         greeting = nullif(btrim(x.e ->> 'greeting'), ''), photo_list_id = (x.e ->> 'photo_list_id')::uuid
    from jsonb_array_elements(coalesce(p_staff, '[]')) with ordinality as x (e, ord)
   where s.department_id = dept and s.id = (x.e ->> 'id')::uuid;
  insert into public.department_staff (department_id, sort, name, role_id, greeting, photo_list_id)
  select dept, x.ord, x.e ->> 'name', (x.e ->> 'role_id')::uuid, nullif(btrim(x.e ->> 'greeting'), ''),
         (x.e ->> 'photo_list_id')::uuid
    from jsonb_array_elements(coalesce(p_staff, '[]')) with ordinality as x (e, ord)
   where x.e ->> 'id' is null;
  if p_worship is not null then
    perform private.replace_worship(p_slug, p_worship);
  end if;
  return saved;
end
$$;

-- 예배 시간표 한 무리(부서 · null 이면 장년)를 화면을 연 때와 비교 — p_seen = 그때 읽은 [{id, updated_at}, …].
-- 줄이 더해졌거나 빠졌거나 고쳐졌으면 참. 같은 무리를 동시에 저장하면 차례로 돌게 무리를 잠근다(트랜잭션 끝까지).
create function private.worship_changed(p_department public.department_slug, p_seen jsonb) returns boolean
language plpgsql
set search_path = ''
as $$
declare
  changed boolean;
begin
  perform pg_advisory_xact_lock(hashtext('worship_services:' || coalesce(p_department::text, '')));
  with cur as (
    select w.id, w.updated_at from public.worship_services w where w.department is not distinct from p_department
  ), seen as (
    select (e ->> 'id')::uuid as id, (e ->> 'updated_at')::timestamptz as updated_at
      from jsonb_array_elements(coalesce(p_seen, '[]')) e
  )
  select exists (select * from cur except select * from seen)
      or exists (select * from seen except select * from cur)
    into changed;
  return changed;
end
$$;

-- 예배 시간표 한 무리를 화면의 목록으로 바꾼다 — p_rows = [{id(새 줄은 null), day, name, starts_at, place, note}, …],
-- 이 순서가 sort(1, 2, …). 목록에 없는 줄은 지운다. 값이 그대로인 줄은 고치지 않는다(수정 시각 · 변경 이력이 남지 않게).
-- 로그인한 사람의 권한으로 돈다 — 다룰 수 없는 무리면 행 권한이 막는다(can_edit_worship).
create function private.replace_worship(p_department public.department_slug, p_rows jsonb) returns void
language plpgsql
set search_path = ''
as $$
begin
  delete from public.worship_services w
   where w.department is not distinct from p_department
     and w.id not in (
       select (e ->> 'id')::uuid from jsonb_array_elements(coalesce(p_rows, '[]')) e where e ->> 'id' is not null
     );
  update public.worship_services w
     set sort = x.ord, day = (x.e ->> 'day')::public.worship_day, name = btrim(x.e ->> 'name'),
         starts_at = (x.e ->> 'starts_at')::time, place = btrim(x.e ->> 'place'), note = nullif(btrim(x.e ->> 'note'), '')
    from jsonb_array_elements(coalesce(p_rows, '[]')) with ordinality as x (e, ord)
   where w.department is not distinct from p_department and w.id = (x.e ->> 'id')::uuid
     and (w.sort, w.day, w.name, w.starts_at, w.place, w.note) is distinct from
         (x.ord::integer, (x.e ->> 'day')::public.worship_day, btrim(x.e ->> 'name'), (x.e ->> 'starts_at')::time,
          btrim(x.e ->> 'place'), nullif(btrim(x.e ->> 'note'), ''));
  insert into public.worship_services (department, sort, day, name, starts_at, place, note)
  select p_department, x.ord, (x.e ->> 'day')::public.worship_day, btrim(x.e ->> 'name'), (x.e ->> 'starts_at')::time,
         btrim(x.e ->> 'place'), nullif(btrim(x.e ->> 'note'), '')
    from jsonb_array_elements(coalesce(p_rows, '[]')) with ordinality as x (e, ord)
   where x.e ->> 'id' is null;
end
$$;

-- 홈 히어로의 «기본» 을 바꾼다(관리자 «기본으로 정하기») — 하나뿐이라 앞 «기본» 을 먼저 내리고 올린다. «기본» 은 기간이 없다
-- (기간을 지운다). 없는 모습이면 false.
-- security definer — 화면(로그인한 사람)은 is_default 칸을 직접 고칠 수 없고(칸 단위 GRANT) 이 함수로만 바꾼다. 권한은 함수가
-- 직접 확인한다(has_permission 은 auth.uid() 기준). 두 사람이 동시에 바꾸면 차례로(advisory lock).
create function public.set_home_hero_default(p_id uuid) returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  if not private.has_permission('home-hero', 'UPDATE') then
    raise exception '권한이 없습니다' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('home_hero_default'));
  if not exists (select 1 from public.home_hero where id = p_id) then
    return false;
  end if;
  update public.home_hero set is_default = false where is_default and id <> p_id;
  update public.home_hero set is_default = true, show_from = null, show_until = null where id = p_id;
  return true;
end
$$;

-- «예배 시간표» 화면의 무리 하나 저장 — 화면을 연 뒤 바뀌었으면 아무것도 바꾸지 않고 false. 부서를 빼면(null) 장년 무리.
create function public.save_worship(p_seen jsonb, p_rows jsonb, p_department public.department_slug default null)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if private.worship_changed(p_department, p_seen) then
    return false;
  end if;
  perform private.replace_worship(p_department, p_rows);
  return true;
end
$$;

-- 시트지의 설교 영상 연결을 목록 그대로 맞춘다(관리자 시트지 저장) — 없어진 것만 빼고 새 것만 넣는다(그대로인 줄은 건드리지
-- 않아 변경 이력이 «넣음 · 뺌» 만 남는다). 한 트랜잭션이라 빼기만 되고 넣기가 막혀 반쯤 맞춰진 채로 남지 않는다(2026-12-08 점검).
-- 부르는 사람의 권한으로 돈다(security invoker — resource_videos 의 행 권한: «수정» 권한 또는 «등록» 권한 + 자기 임시저장 글).
create function public.save_resource_videos(p_resource uuid, p_video_ids text[]) returns void
language plpgsql
set search_path = ''
as $$
begin
  delete from public.resource_videos v
   where v.resource_id = p_resource
     and v.video_id <> all (coalesce(p_video_ids, '{}'));
  insert into public.resource_videos (resource_id, video_id)
  select distinct p_resource, x
    from unnest(coalesce(p_video_ids, '{}')) x
   where not exists (
     select 1 from public.resource_videos v where v.resource_id = p_resource and v.video_id = x
   );
end
$$;

-- 영상 분류 저장(메뉴 관리 › 분류, ADR 0034) — 이름 · 영문 주소만. 카테고리 · 재생목록은 «예배 영상» 화면(save_video_categories).
-- p_id 가 비면 p_parent(홈페이지 메뉴 key) 밑에 p_slug(영문 주소)로 새로 만든다(맨 뒤 순서, 켜진 채로).
-- 고칠 때 화면을 연 때의 수정 시각(p_seen)과 지금이 다르면 저장하지 않고 null(충돌). 저장한 분류 id 를 돌려준다.
-- 부르는 사람의 권한으로 돈다(security invoker — 막는 것은 행 권한 · guard_menus).
create function public.save_video_menu(
  p_id uuid, p_seen timestamptz, p_parent text, p_slug text, p_label text
) returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_target uuid := p_id;
  v_parent record;
  v_label text := btrim(coalesce(p_label, ''));
begin
  if not private.has_permission('menus', 'UPDATE') then
    raise exception '수정 권한이 없습니다' using errcode = '42501';
  end if;

  if v_target is null then
    select m.id, m.path into v_parent
      from public.menus m
     where m.area = 'SITE' and m.key = p_parent and m.parent_id is null;
    insert into public.menus (area, key, parent_id, default_label, path, sort, kind)
    values ('SITE', p_parent || '-' || p_slug, v_parent.id, v_label, v_parent.path || '/' || p_slug,
            coalesce((select max(m.sort) from public.menus m where m.parent_id = v_parent.id), 0) + 10,
            'VIDEO')
    returning id into v_target;
  else
    update public.menus m
       set label = nullif(v_label, m.default_label)
     where m.id = v_target and m.kind = 'VIDEO' and m.updated_at = p_seen;
    if not found then
      return null;
    end if;
  end if;
  return v_target;
end
$$;

-- 분류의 카테고리 지금 모양 — [{id, name, playlists: [재생목록 id, …]}, …] 순서대로. save_video_categories 의 충돌 판정과
-- 화면(연 때의 모양을 그대로 돌려보낸다)이 같은 모양을 쓴다.
create function private.video_categories_state(p_menu uuid) returns jsonb
language sql stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', c.id,
           'name', c.name,
           'playlists', coalesce((select jsonb_agg(p.playlist_id order by p.sort, p.playlist_id)
                                    from public.video_playlists p where p.category_id = c.id), '[]'::jsonb)
         ) order by c.sort, c.id), '[]'::jsonb)
    from public.video_categories c
   where c.menu_id = p_menu
$$;

-- 예배 영상 › 분류의 카테고리 저장(ADR 0034) — 카테고리(이름 · 순서)와 카테고리마다의 재생목록(순서)을 한 트랜잭션에.
-- p_categories = [{id: 있던 카테고리면 그 id · 새것이면 null, name, playlists: [재생목록 id, …]}, …] 화면 순서대로.
-- 목록에 없는 카테고리는 지우고(재생목록 연결도), 그대로인 줄은 고치지 않는다(변경 이력이 늘지 않게).
-- p_seen = 화면을 연 때의 모양(video_categories_state) — 지금과 다르면(그사이 다른 사람이 저장) 저장하지 않고 false.
-- 같은 분류를 동시에 저장하면 차례로 돈다(분류마다 잠금). 부르는 사람의 권한으로 돈다(security invoker — 행 권한).
create function public.save_video_categories(p_menu uuid, p_seen jsonb, p_categories jsonb) returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_cat jsonb;
  v_sort integer;
  v_id uuid;
begin
  if not private.has_permission('worship-videos', 'UPDATE') then
    raise exception '수정 권한이 없습니다' using errcode = '42501';
  end if;
  if not exists (select 1 from public.menus m where m.id = p_menu and m.kind = 'VIDEO') then
    raise exception '없는 분류입니다' using errcode = 'P0002';
  end if;
  if p_categories is null or jsonb_typeof(p_categories) <> 'array' then
    raise exception '카테고리 목록이 아닙니다' using errcode = '22023';
  end if;
  if jsonb_array_length(p_categories) > 20 then
    raise exception '카테고리는 20개까지입니다' using errcode = '23514';
  end if;
  if exists (select 1 from jsonb_array_elements(p_categories) x
              where jsonb_typeof(x -> 'playlists') is distinct from 'array'
                 or jsonb_array_length(x -> 'playlists') > 10
                 or (select count(distinct y) from jsonb_array_elements_text(x -> 'playlists') y)
                    <> jsonb_array_length(x -> 'playlists')) then
    raise exception '카테고리마다 재생목록은 10개까지, 같은 재생목록은 한 번만입니다' using errcode = '23514';
  end if;
  -- 이름이 겹치면 바로 알린다(표의 겹침 검사는 맞바꾸기를 위해 트랜잭션 끝에서 하므로 함수 안에서는 보이지 않는다)
  if (select count(distinct btrim(x ->> 'name')) from jsonb_array_elements(p_categories) x)
     <> jsonb_array_length(p_categories) then
    raise exception '같은 이름의 카테고리가 있습니다' using errcode = '23505';
  end if;

  -- 있던 카테고리는 이 분류의 것만, 한 번씩(다른 분류의 카테고리를 끌어와 그 재생목록을 지우지 못하게)
  if exists (select 1 from jsonb_array_elements(p_categories) x
              where nullif(x ->> 'id', '') is not null
                and not exists (select 1 from public.video_categories c
                                 where c.id::text = x ->> 'id' and c.menu_id = p_menu))
     or (select count(*) from jsonb_array_elements(p_categories) x where nullif(x ->> 'id', '') is not null)
        <> (select count(distinct x ->> 'id') from jsonb_array_elements(p_categories) x
             where nullif(x ->> 'id', '') is not null) then
    raise exception '이 분류의 카테고리가 아닙니다' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('save_video_categories:' || p_menu::text, 0));
  if private.video_categories_state(p_menu) is distinct from coalesce(p_seen, '[]'::jsonb) then
    return false;
  end if;

  delete from public.video_categories c
   where c.menu_id = p_menu
     and not exists (select 1 from jsonb_array_elements(p_categories) x where x ->> 'id' = c.id::text);

  for v_cat, v_sort in
    select x, (o * 10)::integer from jsonb_array_elements(p_categories) with ordinality as t (x, o)
  loop
    v_id := nullif(v_cat ->> 'id', '')::uuid;
    if v_id is null then
      insert into public.video_categories (menu_id, name, sort)
      values (p_menu, btrim(v_cat ->> 'name'), v_sort)
      returning id into v_id;
    else
      update public.video_categories c
         set name = btrim(v_cat ->> 'name'), sort = v_sort
       where c.id = v_id and c.menu_id = p_menu
         and (c.name, c.sort) is distinct from (btrim(v_cat ->> 'name'), v_sort);
    end if;

    delete from public.video_playlists p
     where p.category_id = v_id and p.menu_id = p_menu
       and not exists (select 1 from jsonb_array_elements_text(v_cat -> 'playlists') y where y = p.playlist_id);
    insert into public.video_playlists (menu_id, category_id, playlist_id, sort)
    select p_menu, v_id, y, (o * 10)::integer
      from jsonb_array_elements_text(v_cat -> 'playlists') with ordinality as t (y, o)
    on conflict (category_id, playlist_id) do update set sort = excluded.sort
     where public.video_playlists.sort is distinct from excluded.sort;
  end loop;
  return true;
end
$$;

-- 끌어서 옮긴 순서를 한 번에 저장(메뉴 관리 · 분류 관리 · 코드 관리). p_ids 는 한 무리(메뉴: 같은 영역 · 같은 상위 메뉴,
-- 분류 · 코드: 같은 묶음)의 모든 줄을 새 순서대로 — 빠지거나 더 있거나 겹치거나 다른 무리가 섞이면 아무것도 바꾸지 않고 오류.
-- 순서 값은 10, 20, 30 … 으로 다시 매기고 값이 바뀐 줄만 고친다(그대로인 줄은 수정 시각 · 변경 이력이 남지 않는다).
-- 로그인한 사람의 권한으로 돈다(security invoker — 행 권한 · 지키는 규칙 · 감사 로그가 그대로). 무리의 줄을 잠가 같은 무리를
-- 동시에 옮기면 차례로 돈다(뒤의 저장은 앞 저장이 끝난 뒤 무리를 다시 본다). 메뉴 key 와 표 이름이 같다(권한 판정).
create function public.reorder_rows(p_table text, p_ids uuid[]) returns void
language plpgsql
set search_path = ''
as $$
declare
  first_id uuid := p_ids[1];
  current_ids uuid[];
begin
  if p_table is null or p_table not in ('menus', 'categories', 'codes') then
    raise exception '순서를 바꿀 수 없는 표입니다: %', p_table using errcode = '22023';
  end if;
  if coalesce(cardinality(p_ids), 0) = 0
     or cardinality(p_ids) <> (select count(distinct x) from unnest(p_ids) x) then
    raise exception '순서를 바꿀 목록이 비었거나 같은 줄이 두 번 들어 있습니다' using errcode = '23514';
  end if;
  if not private.has_permission(p_table, 'UPDATE') then
    raise exception '수정 권한이 없습니다' using errcode = '42501';
  end if;

  -- 첫 줄과 같은 무리의 줄을 모두 잠그고 지금 목록을 읽는다(잠그는 차례는 id 순 — 서로 기다리다 멈추지 않게)
  if p_table = 'menus' then
    with locked as (
      select t.id
        from public.menus t
        join public.menus f on f.id = first_id
       where t.area = f.area and t.parent_id is not distinct from f.parent_id
       order by t.id
         for update of t
    )
    select array_agg(id order by id) into current_ids from locked;
  elsif p_table = 'categories' then
    with locked as (
      select t.id
        from public.categories t
        join public.categories f on f.id = first_id
       where t.group_key = f.group_key
       order by t.id
         for update of t
    )
    select array_agg(id order by id) into current_ids from locked;
  else
    with locked as (
      select t.id
        from public.codes t
        join public.codes f on f.id = first_id
       where t.group_key = f.group_key
       order by t.id
         for update of t
    )
    select array_agg(id order by id) into current_ids from locked;
  end if;

  if current_ids is distinct from (select array_agg(x order by x) from unnest(p_ids) x) then
    raise exception '목록이 그사이 바뀌었습니다. 새로고침한 뒤 다시 옮겨 주세요' using errcode = '23514';
  end if;

  if p_table = 'menus' then
    update public.menus t set sort = o.sort
      from (select x.id, (x.n * 10)::integer as sort from unnest(p_ids) with ordinality as x (id, n)) o
     where t.id = o.id and t.sort <> o.sort;
  elsif p_table = 'categories' then
    update public.categories t set sort = o.sort
      from (select x.id, (x.n * 10)::integer as sort from unnest(p_ids) with ordinality as x (id, n)) o
     where t.id = o.id and t.sort <> o.sort;
  else
    update public.codes t set sort = o.sort
      from (select x.id, (x.n * 10)::integer as sort from unnest(p_ids) with ordinality as x (id, n)) o
     where t.id = o.id and t.sort <> o.sort;
  end if;
end
$$;

-- 화면용: 변경 이력의 «누가» 를 이름으로 — 이력을 볼 수 있는 사람(«변경 이력» 조회 또는 어느 메뉴든 «이력조회»)에게만
-- 이름을 돌려준다. 사용자 목록 권한 없이도 이력에 이름이 보이게 하되, 이메일 같은 다른 칸은 주지 않는다.
create function public.actor_names(p_ids uuid[])
returns table (id uuid, name text)
language sql stable security definer
set search_path = ''
as $$
  select p.id, p.name
    from public.profiles p
   where p.id = any (p_ids)
     and exists (
       select 1 from public.my_permissions() mp where mp.action = 'HISTORY'
     )
$$;

-- 화면용: 글 한 건(또는 한 줄뿐인 설정)의 등록 · 수정한 사람 이름 — 상세 화면이 본문과 «동시에» 부른다(본문을 읽은 뒤 사람 id 로
-- actor_names 를 부르면 왕복이 한 번 더 — 2026-12-08 점검). 이름을 주는 기준은 actor_names 와 같고(어느 메뉴든 «이력조회»),
-- 그 글 메뉴의 «조회» 권한도 있어야 한다(읽을 수 없는 글의 사람을 묻지 못하게). p_key = 글 id(부서는 slug, 목사는 role, 한 줄뿐인
-- 설정은 비움). 표는 아래 목록만 — 그 밖이면 빈 결과.
create function public.row_actor_names(p_table text, p_key text default null)
returns table (id uuid, name text)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  menu text;
  key_col text;
  cols text := 'created_by, updated_by';
  ids uuid[];
begin
  menu := case p_table
    when 'bulletins'       then 'bulletin'
    when 'albums'          then 'album'
    when 'resources'       then 'resources'
    when 'home_hero'       then 'home-hero'
    when 'groups'          then 'groups'
    when 'profiles'        then 'users'
    when 'newcomers'       then 'newcomers'
    when 'departments'     then 'departments'
    when 'pastors'         then 'pastors'
    when 'site_brand'      then 'brand'
    when 'home_page'       then 'home'
    when 'newcomer_guide'  then 'newcomer-guide'
    when 'church_location' then 'location'
    when 'staff_page'      then 'staff'
    when 'training_page'   then 'training'
    when 'history_page'    then 'history'
  end;
  key_col := case
    when p_table in ('site_brand', 'home_page', 'newcomer_guide', 'church_location', 'staff_page', 'training_page', 'history_page') then null
    when p_table = 'departments' then 'slug'
    when p_table = 'pastors' then 'role'
    else 'id'
  end;
  -- 대소문자 모두(주소에 대문자 id 가 와도 화면은 그 글을 그린다 — 이름만 빠지지 않게)
  if key_col = 'id' and (p_key is null
      or p_key !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then
    return;
  end if;
  -- 주일광고 · 성복의 뜰은 그 글의 feed 로 메뉴를 고른다
  if p_table = 'news_videos' and key_col = 'id' then
    select private.news_menu(v.feed) into menu from public.news_videos v where v.id = p_key::uuid;
  end if;
  if menu is null
     or not private.has_permission(menu, 'READ')
     or not exists (select 1 from public.my_permissions() mp where mp.action = 'HISTORY') then
    return;
  end if;
  -- 새가족은 등록한 사람이 없다(방문자가 넣는다) — 처리한 사람
  if p_table = 'newcomers' then
    cols := 'handled_by, updated_by';
  end if;
  execute format(
    'select array[%s]::uuid[] from public.%I %s limit 1',
    cols, p_table,
    case
      when key_col is null then ''
      -- 글 id 는 uuid 로 비교한다(기본 키 인덱스 — 글자로 바꿔 비교하면 표 전체를 훑는다). 모양은 위에서 봤다
      when key_col = 'id' then 'where id = $1::uuid'
      else format('where %I::text = $1', key_col)
    end
  ) into ids using p_key;
  return query select p.id, p.name from public.profiles p where p.id = any (ids);
end
$$;

-- 주일광고 · 성복의 뜰은 한 표에 있고 메뉴가 둘이다.
create function private.news_menu(p_feed public.news_feed) returns text
language sql immutable
set search_path = ''
as $$
  select case p_feed when 'ANNOUNCEMENTS' then 'announcements' else 'garden' end
$$;

-- 로그인한 사람이 이 부서를 다룰 수 있는가 — «다음세대 부서» 수정 권한 + 부서 범위(my_department_limit — 지정 안 됐거나
-- «전체 관리» 면 전부. 화면의 부서 범위와 같은 기준).
create function private.can_edit_department(p_slug public.department_slug) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.has_permission('departments', 'UPDATE')
     and coalesce(public.my_department_limit() = p_slug, true)
$$;

create function private.can_edit_department_id(p_department_id uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    (select private.can_edit_department(d.slug) from public.departments d where d.id = p_department_id),
    false
  )
$$;

-- 로그인한 사람이 이 무리(부서 · 비면 장년)의 예배 시간표 줄을 다룰 수 있는가 — «예배 시간표» 수정 권한, 또는 부서 줄이면
-- «다음세대 부서» 수정 권한. 줄 더하기 · 빼기도 «수정»이다(화면이 무리를 통째로 저장한다 — 부서 담당자와 같다).
-- 어느 쪽이든 부서 범위(my_department_limit)가 정해진 사람은 자기 부서 줄만(장년 줄은 못 한다).
create function private.can_edit_worship(p_department public.department_slug)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select (private.has_permission('worship', 'UPDATE')
          or (p_department is not null and private.has_permission('departments', 'UPDATE')))
     and (public.my_department_limit() is null or public.my_department_limit() = p_department)
$$;

-- 이 묶음에 파일을 넣고 · 빼고 · 순서를 바꿀 수 있는가.
--   · 이미 글에 붙은 묶음 = 그 글을 고치는 것이라 «수정» 권한(부서 묶음은 부서 범위까지).
--     다만 자기가 등록한 임시저장 글의 묶음은 «등록» 권한으로도 된다(시트지 영상 연결과 같은 기준).
--   · 아직 어느 글에도 붙지 않은 묶음(작성 중인 새 글) = «등록» 또는 «수정» 권한.
create function private.can_write_list(p_list_id uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.file_lists l
      join public.menus m on m.id = l.menu_id and m.area = 'ADMIN'
     where l.id = p_list_id
       and case
         when exists (select 1 from private.file_list_owners o where o.list_id = l.id) then
           (
             private.has_permission(m.key, 'UPDATE')
             or (
               private.has_permission(m.key, 'CREATE')
               and not exists (
                 select 1 from private.file_list_owners o
                  where o.list_id = l.id and o.own_draft_by is distinct from (select auth.uid())
               )
             )
           )
           and not exists (
             select 1 from private.file_list_owners o
              where o.list_id = l.id and o.department is not null
                and not private.can_edit_department(o.department)
           )
         else
           private.has_permission(m.key, 'CREATE') or private.has_permission(m.key, 'UPDATE')
       end
  )
$$;

-- 이 묶음을 읽을 수 있는가 — 공개된 글에 붙었거나, 그 메뉴의 조회 권한이 있을 때.
create function private.can_read_list(p_list_id uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from private.file_list_owners o where o.list_id = p_list_id and o.is_public)
      or exists (
        select 1 from public.file_lists l join public.menus m on m.id = l.menu_id and m.area = 'ADMIN'
         where l.id = p_list_id and private.has_permission(m.key, 'READ')
      )
$$;

-- Storage 경로(`<메뉴 key>/<묶음 id>/<파일>`)에서 묶음 id 를 읽어 쓰기 권한을 본다. 모양이 틀리면 거절.
create function private.can_write_storage_path(p_name text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select case
    when p_name ~ '^[a-z][a-z0-9-]*/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[^/]+$'
      then private.can_write_list(split_part(p_name, '/', 2)::uuid)
           and exists (
             select 1 from public.file_lists l join public.menus m on m.id = l.menu_id
              where l.id = split_part(p_name, '/', 2)::uuid and m.key = split_part(p_name, '/', 1)
           )
    else false
  end
$$;

-- 파일 행이 가리키는 곳이 그 묶음 메뉴의 Storage 경로인가(media 버킷 · `<묶음 메뉴 key>/…`) — 다른 메뉴의 파일을
-- 끌어다 붙이지 못하게. 화면(Server Action)도 같은 것을 보지만, 로그인 세션으로 직접 불러도 막히게 여기서 한 번 더.
create function private.file_path_in_list_menu(p_list_id uuid, p_bucket text, p_path text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select p_bucket = 'media'
     and exists (
       select 1 from public.file_lists l join public.menus m on m.id = l.menu_id
        where l.id = p_list_id and m.key = split_part(p_path, '/', 1)
     )
$$;

-- 변경 이력 한 줄을 볼 수 있는가 — 그 글 메뉴의 «이력조회»(전체 «변경 이력» 화면은 2026-11-26 없앴다 — 이력은 각 화면에서).
create function private.can_read_history(p_table text, p_row_id uuid, p_parent_table text, p_parent_id uuid)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  t text := case when p_table = 'files' then p_parent_table else p_table end;
  menu text;
  feed public.news_feed;
begin
  if t = 'file_lists' then
    select m.key into menu
      from public.file_lists l join public.menus m on m.id = l.menu_id and m.area = 'ADMIN'
     where l.id = p_parent_id;
    return coalesce(private.has_permission(menu, 'HISTORY'), false);
  end if;

  -- 주일광고 · 성복의 뜰은 그 글의 feed 로 메뉴를 고른다. 완전 삭제돼 글이 없으면 둘 다 있어야 본다.
  if t = 'news_videos' then
    select v.feed into feed from public.news_videos v where v.id = p_row_id;
    if feed is null then
      return private.has_permission('announcements', 'HISTORY') and private.has_permission('garden', 'HISTORY');
    end if;
    return private.has_permission(private.news_menu(feed), 'HISTORY');
  end if;

  menu := case t
    when 'bulletins'         then 'bulletin'
    when 'albums'            then 'album'
    when 'resources'         then 'resources'
    when 'resource_videos'   then 'resources'
    when 'home_hero'         then 'home-hero'
    when 'site_brand'        then 'brand'
    when 'home_page'         then 'home'
    when 'newcomer_guide'    then 'newcomer-guide'
    when 'church_location'   then 'location'
    when 'pastors'           then 'pastors'
    when 'staff_page'        then 'staff'
    when 'training_page'     then 'training'
    when 'history_page'      then 'history'
    when 'departments'       then 'departments'
    when 'department_staff'  then 'departments'
    when 'worship_services'  then 'worship'
    when 'newcomers'         then 'newcomers'
    when 'profiles'          then 'users'
    when 'user_groups'       then 'users'
    when 'groups'            then 'groups'
    when 'group_permissions' then 'groups'
    when 'menus'             then 'menus'
    when 'video_categories'  then 'worship-videos'
    when 'video_playlists'   then 'worship-videos'
    when 'categories'        then 'categories'
    when 'codes'             then 'codes'
  end;
  return menu is not null and private.has_permission(menu, 'HISTORY');
end
$$;

-- ----------------------------------------------------------------------------
-- 트리거 함수
-- ----------------------------------------------------------------------------

-- 등록 · 수정 시각과 사람을 채운다. 화면이 보낸 값은 무시한다. 표에 없는 칸은 건너뛴다(jsonb_populate_record).
-- deleted_at 이 바뀌면 deleted_by 를 맞춘다(휴지통 보내기 = 지금 사람, 복구 = 비움).
create function private.stamp() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  patch jsonb;
begin
  if tg_op = 'INSERT' then
    patch := jsonb_build_object(
      'created_at', now(), 'created_by', actor,
      'updated_at', now(), 'updated_by', actor,
      'deleted_at', null, 'deleted_by', null
    );
  else
    patch := jsonb_build_object(
      'created_at', to_jsonb(old) -> 'created_at', 'created_by', to_jsonb(old) -> 'created_by',
      'updated_at', now(), 'updated_by', actor
    );
    if (to_jsonb(new) -> 'deleted_at') is distinct from (to_jsonb(old) -> 'deleted_at') then
      patch := patch || jsonb_build_object(
        'deleted_by', case when to_jsonb(new) ->> 'deleted_at' is null then null else actor end
      );
    else
      patch := patch || jsonb_build_object('deleted_by', to_jsonb(old) -> 'deleted_by');
    end if;
  end if;
  new := jsonb_populate_record(new, patch);
  return new;
end
$$;

-- 연결 표처럼 등록만 있는 표 — 등록 시각 · 사람만.
create function private.stamp_created() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new := jsonb_populate_record(new, jsonb_build_object('created_at', now(), 'created_by', (select auth.uid())));
  return new;
end
$$;

-- 변경 이력 한 줄. 인자: [0] 부모를 가리키는 칸 이름(없으면 '') [1] 부모 표 이름 [2] 값을 남기지 않을 칸(쉼표).
-- security definer — 사용자는 audit_log 에 직접 쓰지 못한다.
create function private.audit_row() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  rec jsonb := coalesce(n, o);
  skip text[] := array['created_at', 'created_by', 'updated_at', 'updated_by'];
  masked text[] := coalesce(string_to_array(nullif(tg_argv[2], ''), ','), '{}');
  parent_col text := nullif(tg_argv[0], '');
  diff jsonb := '{}';
  k text;
begin
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(n) loop
      continue when k = any (skip);
      if (n -> k) is distinct from (o -> k) then
        diff := diff || jsonb_build_object(
          k, case when k = any (masked) then null else jsonb_build_array(o -> k, n -> k) end
        );
      end if;
    end loop;
    if diff = '{}' then
      return null;
    end if;
  else
    select coalesce(jsonb_object_agg(e.key, case when e.key = any (masked) then null else e.value end), '{}')
      into diff
      from jsonb_each(rec) e
     where e.key <> all (skip);
  end if;

  insert into public.audit_log (table_name, row_id, parent_table, parent_id, action, actor_id, changes)
  values (
    tg_table_name,
    (rec ->> 'id')::uuid,
    case when parent_col is not null then tg_argv[1] end,
    case when parent_col is not null then (rec ->> parent_col)::uuid end,
    tg_op::public.audit_action,
    (select auth.uid()),
    diff
  );
  return null;
end
$$;

-- 콘텐츠 수정의 기능 구분: 휴지통 보내기 · 복구(deleted_at 변경)는 «삭제», 그 밖의 칸은 «수정».
-- 사람이 없는 변경(예약 작업 · 가져오기)은 검사하지 않는다. 인자: [0] 메뉴 key(주일광고 · 성복의 뜰은 feed 로 정한다).
create function private.guard_content() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  menu text;
  o jsonb := to_jsonb(old) - array['updated_at', 'updated_by', 'deleted_at', 'deleted_by'];
  n jsonb := to_jsonb(new) - array['updated_at', 'updated_by', 'deleted_at', 'deleted_by'];
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  -- 메뉴는 사람 검사 뒤에 정한다(서버 전용 키는 판정 함수의 실행 권한이 없다).
  menu := coalesce(nullif(tg_argv[0], ''), private.news_menu((to_jsonb(new) ->> 'feed')::public.news_feed));
  if (to_jsonb(new) ->> 'feed') is distinct from (to_jsonb(old) ->> 'feed') then
    raise exception '주일광고와 성복의 뜰 사이로 옮길 수 없습니다' using errcode = '42501';
  end if;
  if new.deleted_at is distinct from old.deleted_at and not private.has_permission(menu, 'DELETE') then
    raise exception '삭제 권한이 없습니다' using errcode = '42501';
  end if;
  if o is distinct from n and not private.has_permission(menu, 'UPDATE') then
    raise exception '수정 권한이 없습니다' using errcode = '42501';
  end if;
  return new;
end
$$;

-- 글이 가리키는 파일 묶음은 그 글의 메뉴 묶음이어야 한다(다른 화면의 묶음을 붙여 권한 · 부서 범위를 피하지 않게).
-- 사람이 없는 변경에도 지킨다(데이터 규칙). 인자: [0] 메뉴 key, [1..] *_list_id 칸 이름.
create function private.guard_list_menu() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  col text;
  list_id uuid;
  i integer;
begin
  for i in 1 .. tg_nargs - 1 loop
    col := tg_argv[i];
    list_id := (to_jsonb(new) ->> col)::uuid;
    continue when list_id is null;
    if tg_op = 'UPDATE' and list_id is not distinct from (to_jsonb(old) ->> col)::uuid then
      continue;
    end if;
    if not exists (
      select 1 from public.file_lists l join public.menus m on m.id = l.menu_id
       where l.id = list_id and m.area = 'ADMIN' and m.key = tg_argv[0]
    ) then
      raise exception '«%» 칸의 묶음이 «%» 화면의 묶음이 아닙니다', col, tg_argv[0] using errcode = '23514';
    end if;
  end loop;
  return new;
end
$$;

-- 메뉴는 화면에서 이름 · 사용 여부 · 순서만 바꾼다(영상 분류의 카테고리는 다른 표 — video_categories). 나머지는 reference.sql(사람 없음)로만.
-- 사용 여부(켜기 · 끄기)는 «전체 관리» 만 — 권한은 메뉴가 켜져 있을 때만 살아 있어서(user_has_permission),
-- 켜면 잠자던 내 권한이 깨어나고 끄면 모두의 권한이 빠진다(내 권한은 «전체 관리» 만 바꾼다, guard_group_permissions).
-- 예외(ADR 0034): 홈페이지 메뉴 밑에 그 메뉴의 child_kinds 에 있는 종류의 분류를 더하고, 그렇게 만든 분류는 지운다
-- (코드로 만든 페이지 · 잠긴 분류는 못 지운다 — 끄기만). 더할 때 주소는 «메뉴 주소/영문 주소», key 는 «메뉴 key-영문 주소» 이고
-- 만든 뒤로 바꾸지 않는다(공유된 링크 · 검색이 깨지지 않게). 영문 주소는 영상 페이지 이름(youtube_videos.page)이라
-- 영상 분류끼리 · 교회소식 영상 메뉴(announcements · garden)와 겹치지 않는다.
create function private.guard_menus() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  parent record;
  slug text;
  others integer;
  before_total integer;
  after_total integer;
begin
  if (select auth.uid()) is null then
    return coalesce(new, old);
  end if;
  if tg_op = 'DELETE' then
    if old.kind = 'BUILTIN' or old.is_locked then
      raise exception '이 메뉴는 지울 수 없습니다 — 끄기만 됩니다' using errcode = '42501';
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    select m.key, m.path, m.parent_id, m.child_kinds into parent
      from public.menus m
     where m.id = new.parent_id and m.area = 'SITE';
    if parent.key is null or parent.parent_id is not null or new.area <> 'SITE'
       or new.kind = 'BUILTIN' or not (new.kind = any (parent.child_kinds)) then
      raise exception '이 메뉴에는 이 종류의 분류를 더할 수 없습니다' using errcode = '42501';
    end if;
    slug := substr(new.path, char_length(parent.path) + 2);
    if new.path is distinct from parent.path || '/' || slug or slug !~ '^[a-z][a-z0-9-]{0,29}$'
       or new.key is distinct from parent.key || '-' || slug then
      raise exception '영문 주소는 영문 소문자로 시작하고 영문 소문자 · 숫자 · - 만 씁니다(30자까지)'
        using errcode = '22023';
    end if;
    if new.is_locked or cardinality(new.actions) > 0 or cardinality(new.child_kinds) > 0 or new.label is not null then
      raise exception '분류를 더할 때는 이름 · 순서만 정합니다' using errcode = '42501';
    end if;
    if slug in ('announcements', 'garden')
       or exists (select 1 from public.menus m where m.kind = 'VIDEO' and split_part(m.path, '/', 3) = slug) then
      raise exception '이미 쓰는 영문 주소입니다: %', slug using errcode = '23505';
    end if;
    return new;
  end if;
  if (to_jsonb(new) - array['label', 'is_active', 'sort', 'updated_at', 'updated_by'])
     is distinct from (to_jsonb(old) - array['label', 'is_active', 'sort', 'updated_at', 'updated_by']) then
    raise exception '메뉴는 이름 · 사용 여부 · 순서만 바꿀 수 있습니다' using errcode = '42501';
  end if;
  if new.is_active is distinct from old.is_active and not private.is_full_admin() then
    raise exception '메뉴 켜기 · 끄기는 «전체 관리» 만 합니다' using errcode = '42501';
  end if;
  -- 홈페이지 대메뉴 이름 합계 — 켜진 것을 합쳐 28자(화면의 siteMenuLimits 와 같다 — 한 줄에 여섯 개가 로고와 함께 놓인다).
  -- 화면도 먼저 보지만 두 사람이 다른 대메뉴를 동시에 늘리면 넘을 수 있어 여기서 차례로(잠금) 다시 본다(2026-12-08).
  -- 이미 넘은 상태에서 줄이는 저장은 된다 — 늘리는 저장만 막는다.
  if new.area = 'SITE' and new.parent_id is null
     and (new.label is distinct from old.label or new.is_active is distinct from old.is_active) then
    perform pg_advisory_xact_lock(hashtext('site_top_menus'));
    select coalesce(sum(char_length(coalesce(m.label, m.default_label))) filter (where m.is_active), 0)
      into others
      from public.menus m
     where m.area = 'SITE' and m.parent_id is null and m.id <> new.id;
    after_total := others + case when new.is_active then char_length(coalesce(new.label, new.default_label)) else 0 end;
    before_total := others + case when old.is_active then char_length(coalesce(old.label, old.default_label)) else 0 end;
    if after_total > 28 and after_total > before_total then
      raise exception '켜진 대메뉴 이름을 모두 합쳐 28자까지입니다(지금 %자).', after_total using errcode = '23514';
    end if;
  end if;
  return new;
end
$$;

-- 영상 분류를 지우면 그 페이지의 받아 둔 영상 · 받기 기록도 지운다(유튜브의 영상은 그대로). 사람은 두 표에 쓰지 못해
-- security definer — 지울 수 있는지는 앞의 guard_menus · 행 권한이 이미 판정했다.
create function private.forget_video_menu() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if old.kind = 'VIDEO' then
    delete from public.youtube_videos where page = split_part(old.path, '/', 3);
    delete from public.youtube_sync where page = split_part(old.path, '/', 3);
  end if;
  return null;
end
$$;

-- 분류: 묶음 · slug(공개 주소의 거르기 값)는 바꾸지 않는다. 사람이 없는 변경(reference.sql · 가져오기)은 검사하지 않는다.
create function private.guard_categories() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if (select auth.uid()) is not null and private.in_use('categories', old.id) then
      raise exception '글이 쓴 적 있는 분류는 지울 수 없습니다 — 끄기만 됩니다' using errcode = '23503';
    end if;
    return old;
  end if;
  if (select auth.uid()) is not null
     and (new.group_key is distinct from old.group_key or new.slug is distinct from old.slug) then
    raise exception '분류의 묶음 · 영문 이름은 바꿀 수 없습니다' using errcode = '42501';
  end if;
  return new;
end
$$;

-- 공통코드: 묶음 · 코드 값은 바꾸지 않는다. 잠긴 묶음(enum 과 같은 값)은 코드를 더하거나 끌 수 없다 — 이름 · 순서만.
-- 사람이 없는 변경(reference.sql)은 검사하지 않는다.
create function private.guard_codes() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  locked boolean;
begin
  if tg_op = 'DELETE' then
    if (select auth.uid()) is not null and private.in_use('codes', old.id) then
      raise exception '쓴 적 있는 코드는 지울 수 없습니다 — 끄기만 됩니다' using errcode = '23503';
    end if;
    return old;
  end if;
  if (select auth.uid()) is null then
    return new;
  end if;
  select g.is_locked into locked from public.code_groups g where g.key = new.group_key;
  if tg_op = 'INSERT' then
    if locked then
      raise exception '프로그램이 쓰는 코드 묶음에는 코드를 더할 수 없습니다' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.group_key is distinct from old.group_key or new.code is distinct from old.code then
    raise exception '코드 값은 바꿀 수 없습니다' using errcode = '42501';
  end if;
  if locked and new.is_active is distinct from old.is_active then
    raise exception '프로그램이 쓰는 코드는 끌 수 없습니다' using errcode = '42501';
  end if;
  return new;
end
$$;

-- 메뉴에서 기능이 빠지면(변경 파일) 그 기능의 권한 칸도 지운다.
create function private.prune_menu_permissions() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from public.group_permissions gp
   where gp.menu_id = new.id and not (gp.action = any (new.actions));
  return null;
end
$$;

-- 권한 칸: 그 메뉴에 있는 기능만. 사람이 넣고 빼는 것은 «전체 관리» 만(권한 올리기 방지 ① — 그룹 권한 표를 고치면
-- 누구에게든 어떤 권한이든 줄 수 있다). 사람이 없는 변경(reference.sql · 변경 파일)은 검사하지 않는다.
create function private.guard_group_permissions() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  m record;
begin
  if (select auth.uid()) is not null and not private.is_full_admin() then
    raise exception '그룹 권한은 «전체 관리» 만 바꿉니다' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  select key, actions, area into m from public.menus where id = new.menu_id;
  if m.area <> 'ADMIN' or not (new.action = any (m.actions)) then
    raise exception '메뉴 «%» 에는 «%» 기능이 없습니다', m.key, new.action using errcode = '23514';
  end if;
  return new;
end
$$;

-- 그룹 소속: «전체 관리» 소속은 화면에서 아무도 못 바꾸고(사람 없는 변경만), 자기 그룹은 못 바꾼다. «전체 관리» 가 아니면
-- 내가 속한 그룹에만 넣고 빼고, 내 부서 범위의 사용자 중 내가 관리할 수 있는 사람(can_manage_user)만 바꾼다.
create function private.guard_user_groups() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  target_user uuid;
  target_group uuid;
begin
  -- 계정을 지우면(guard_profiles_delete 가 이미 판정했다) 그룹 소속이 함께 지워진다 — 그때는 사용자 정보가 먼저 사라져 아래 검사
  -- (내 부서 · 관리할 수 있는 사람)가 그 사람을 찾지 못한다. 외래 키 때문에 사용자 정보가 없는 소속은 함께 지워질 때뿐이다.
  if tg_op = 'DELETE' and not exists (select 1 from public.profiles p where p.id = old.user_id) then
    return old;
  end if;
  if tg_op = 'DELETE' then
    target_user := old.user_id;
    target_group := old.group_id;
  else
    target_user := new.user_id;
    target_group := new.group_id;
  end if;
  if actor is not null then
    -- «전체 관리» 소속은 화면(로그인한 세션)에서 아무도 — «전체 관리» 도 — 바꾸지 못한다. «전체 관리» 계정을 빼앗겨도 새 «전체 관리» 를
    -- 만들거나 다른 «전체 관리» 를 빼내지 못하게. 운영자가 대시보드 SQL 편집기(사람 없는 변경)로만 바꾼다(deploy-and-env.md).
    if exists (select 1 from public.groups g where g.id = target_group and g.is_system) then
      raise exception '«전체 관리» 소속은 화면에서 바꿀 수 없습니다' using errcode = '42501';
    end if;
    if target_user = actor then
      raise exception '자기 그룹은 바꿀 수 없습니다' using errcode = '42501';
    end if;
    if not private.is_full_admin() then
      -- 권한 올리기 방지 ②: 그룹에 넣는 것도 권한을 주는 것이다 — 내가 속한 그룹(내가 가진 권한)에만. 빼는 것도 내 그룹에서만.
      if not private.is_my_group(target_group) then
        raise exception '내가 속한 그룹에만 넣고 뺄 수 있습니다' using errcode = '42501';
      end if;
      -- 권한 올리기 방지 ③: 부서 범위가 있으면 내 부서의 사용자만(넣기 · 빼기 모두). 새 계정은 만들 때 부서가 정해진다(createUser).
      if not private.in_my_department(target_user) then
        raise exception '내 담당 부서의 사용자만 바꿀 수 있습니다' using errcode = '42501';
      end if;
      -- 권한 올리기 방지 ②: 대상이 남의 그룹에도 속하면(관리할 수 없는 사람) 내 그룹이라도 넣고 빼지 못한다 — 빼면 그 사람의
      -- 권한을 깎고, 넣으면 내가 관리하지 못하는 계정의 권한을 바꾼다. BEFORE 트리거라 이 줄은 아직 반영되지 않았다 — 바꾸기 전
      -- 소속으로 본다(넣기: 아직 없음 · 빼기: 아직 있음 — 둘 다 내 그룹이라 관리할 수 있는 사람은 그대로 관리할 수 있다).
      -- 그룹 없는 새 계정(createUser)은 관리할 수 있고, save_user 는 사용자 정보를 먼저 고친 뒤 한 줄씩 넣고 빼므로
      -- 줄마다 대상의 그룹은 여전히 모두 내 그룹이다.
      if not public.can_manage_user(target_user) then
        raise exception '내가 속하지 않은 그룹의 사용자는 «전체 관리» 만 바꿉니다' using errcode = '42501';
      end if;
    end if;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end
$$;

-- 그룹: 시스템 그룹은 끄거나 지우거나 key 를 바꿀 수 없다(이름 · 설명은 된다). key 는 사람이 정하지 않는다.
-- 사람이 만들고 고치는 것(이름 · 설명 · 끄기 · 켜기)은 «전체 관리» 만 — 켜고 끄는 것도 구성원의 권한을 바꾸는 것이다.
create function private.guard_groups() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.is_system then
      raise exception '시스템 그룹은 지울 수 없습니다' using errcode = '42501';
    end if;
    -- 화면(로그인한 세션)에서는 «전체 관리» 만, 한 번도 쓰이지 않은 그룹만(private.in_use)
    if (select auth.uid()) is not null then
      if not private.is_full_admin() then
        raise exception '그룹은 «전체 관리» 만 지웁니다' using errcode = '42501';
      end if;
      if private.in_use('groups', old.id) then
        raise exception '구성원이 있었던 그룹은 지울 수 없습니다 — 끄기만 됩니다' using errcode = '23503';
      end if;
    end if;
    return old;
  end if;
  if (select auth.uid()) is not null then
    if not private.is_full_admin() then
      raise exception '그룹은 «전체 관리» 만 만들고 고칩니다' using errcode = '42501';
    end if;
    if tg_op = 'INSERT' and (new.key is not null or new.is_system) then
      raise exception '그룹 key 와 시스템 여부는 변경 파일로만 정합니다' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and (new.key is distinct from old.key or new.is_system is distinct from old.is_system) then
      raise exception '그룹 key 와 시스템 여부는 변경 파일로만 정합니다' using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;

-- 사용자 정보: id · email 은 화면에서 못 바꾼다. 자기 자신은(사용자 수정 권한이 없으면) 비밀번호 변경 표시만 끈다.
-- «전체 관리» 구성원을 끄거나 · 비밀번호 초기화 표시를 하거나 · 부서를 바꾸는 것은 «전체 관리» 만.
-- «전체 관리» 가 아니면 다른 사람의 정보는 그 계정을 관리할 수 있을 때만(can_manage_user — 대상의 그룹이 모두 내 그룹).
-- 부서 범위가 있는 사람은 다른 사람의 부서를 자기 부서로만 정하고 자기 부서의 사용자만 바꾼다(권한 올리기 방지 ③).
-- 계정 지우기(화면): 자기 계정은 못 지우고, 그 계정을 관리할 수 있을 때만(can_manage_user), 한 번도 쓰지 않은 계정만(in_use).
-- 그룹 소속은 함께 지워진다(on delete cascade — guard_user_groups 가 다시 본다). 로그인 계정(auth.users)은 서버가 이어서 지운다.
-- 사람이 없는 변경(계정 만들기를 되돌리는 서버 — 서버 전용 키)은 검사하지 않는다.
create function private.guard_profiles_delete() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    if old.id = (select auth.uid()) then
      raise exception '자기 계정은 지울 수 없습니다' using errcode = '42501';
    end if;
    if not public.can_manage_user(old.id) then
      raise exception '이 계정을 지울 권한이 없습니다' using errcode = '42501';
    end if;
    if exists (
      select 1 from public.user_groups ug join public.groups g on g.id = ug.group_id
       where ug.user_id = old.id and g.is_system
    ) then
      raise exception '«전체 관리» 구성원은 지울 수 없습니다' using errcode = '42501';
    end if;
    if private.in_use('profiles', old.id) then
      raise exception '쓴 적 있는 계정은 지울 수 없습니다 — 끄기만 됩니다' using errcode = '23503';
    end if;
  end if;
  return old;
end
$$;

create function private.guard_profiles() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  scope_dept public.department_slug;
begin
  if actor is null then
    return new;
  end if;
  if new.id is distinct from old.id or new.email is distinct from old.email then
    raise exception '계정 id · 이메일은 여기서 바꿀 수 없습니다' using errcode = '42501';
  end if;
  if not private.has_permission('users', 'UPDATE') then
    if old.id <> actor
       or (to_jsonb(new) - array['must_change_password', 'updated_at', 'updated_by'])
          is distinct from (to_jsonb(old) - array['must_change_password', 'updated_at', 'updated_by'])
       or new.must_change_password then
      raise exception '사용자 수정 권한이 없습니다' using errcode = '42501';
    end if;
    return new;
  end if;
  if old.id = actor and not new.is_active then
    raise exception '자기 계정은 끌 수 없습니다' using errcode = '42501';
  end if;
  -- 자기 부서 범위는 «전체 관리» 만 바꾼다(비우면 모든 부서가 된다).
  if old.id = actor and new.department is distinct from old.department and not private.is_full_admin() then
    raise exception '자기 부서 범위는 바꿀 수 없습니다' using errcode = '42501';
  end if;
  -- 부서 범위가 있으면(권한 올리기 방지 ③): 다른 사람의 부서는 내 부서로만 정하고(비우면 모든 부서 = 내 범위보다 넓다),
  -- 내 부서의 사용자만 바꾼다 — 예외 없이. 범위 밖 계정(부서가 빈 새 계정도)을 내 부서로 끌어오면 그 계정을 관리하게 되고
  -- 비밀번호를 초기화해 쥘 수 있다(다른 관리자가 막 만든 계정 · 물러난 관리자의 꺼진 계정 등). 계정 만들기(createUser)는
  -- 부서를 계정과 함께 정한다(user_metadata.department → on_auth_user_changed) — 내 부서인지는 서버가 Auth API 전에 본다.
  scope_dept := public.my_department_limit();
  if old.id <> actor and scope_dept is not null then
    if new.department is distinct from old.department and new.department is distinct from scope_dept then
      raise exception '부서는 내 담당 부서로만 정할 수 있습니다' using errcode = '42501';
    end if;
    if old.department is distinct from scope_dept then
      raise exception '내 담당 부서의 사용자만 바꿀 수 있습니다' using errcode = '42501';
    end if;
  end if;
  if old.id <> actor
     and exists (
       select 1 from public.user_groups ug join public.groups g on g.id = ug.group_id
        where ug.user_id = old.id and g.is_system
     )
     and not private.is_full_admin() then
    raise exception '«전체 관리» 구성원은 «전체 관리» 만 바꿉니다' using errcode = '42501';
  end if;
  -- 권한 올리기 방지 ②: 다른 사람의 정보(이름 · 부서 · 끄기 · 켜기 · 비밀번호 바꾸기 표시)는 그 계정을 관리할 수 있을 때만 —
  -- 비밀번호 초기화와 같은 기준(can_manage_user: 대상의 그룹이 모두 내 그룹이고 내 부서 범위 안). 꺼진 남의 그룹 사람을 켜면
  -- 그 그룹의 권한이 되살아난다. save_user 는 사용자 정보를 그룹보다 먼저 고치므로 이때 대상의 그룹은 아직 화면을 열었을 때의
  -- 그룹이다(그룹 없는 새 계정도 관리할 수 있다 — 그 뒤 그룹 넣고 빼기도 guard_user_groups 가 같은 기준으로 본다).
  if old.id <> actor and not private.is_full_admin() and not public.can_manage_user(old.id) then
    raise exception '내가 속하지 않은 그룹의 사용자는 «전체 관리» 만 바꿉니다' using errcode = '42501';
  end if;
  return new;
end
$$;

-- «전체 관리» 에 활성 구성원이 한 명은 남아야 한다(잠김 방지). 이미 0명인 상태(처음 만든 DB)는 막지 않는다 —
-- 그 변경으로 0명이 될 때만 막는다.
-- 동시에 돌면 서로의 커밋 전 변경이 안 보여 둘 다 통과할 수 있다(두 사람이 서로를 끄는 경우 등) — 표를 읽기 전에 잠금을 걸고
-- 차례로 본다. 잠금 뒤의 읽기가 앞쪽이 커밋한 상태를 보는 것은 READ COMMITTED(Supabase 기본)라서다 — 더 높은 격리 수준으로
-- 이 표들을 고치는 곳은 없다. 지연 검사(커밋 때)로 두고 바로 검사로 바꾸지 않는다 — 트랜잭션 중간에 잠그면 다른 행 잠금과
-- 엇갈릴 수 있다.
create function private.ensure_admin_remains() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  -- 잠글 필요가 없는 변경은 바로 넘긴다 — 바뀐 행 값과, 바뀌지 않는 칸(그룹의 is_system)만 본다.
  -- 표마다 칸이 달라서 따로 읽는다(한 식에 섞으면 다른 표의 칸 이름을 찾다가 실패한다).
  if tg_table_name = 'user_groups' then
    if not exists (select 1 from public.groups g where g.id = old.group_id and g.is_system) then
      return null;
    end if;
  elsif not (old.is_active and not new.is_active) then
    return null;
  end if;
  -- 이 검사만 쓰는 잠금 열쇠(두 칸: 이 사이트 · 이 검사 — 다른 곳의 잠금 번호와 겹치지 않게 고정 값). 트랜잭션이 끝날 때 풀린다
  perform pg_catalog.pg_advisory_xact_lock(5355, 1);
  -- 끈 사람이 «전체 관리» 구성원이 아니면 상관없다(일반 사용자 끄기). 같은 트랜잭션에서 그룹에서도 뺐으면 여기서는 넘기고,
  -- 그 빼기(user_groups) 쪽 검사가 남은 인원을 본다. if 를 겹친다 — 한 식에 두면 user_groups 일 때도 old.id 를 찾다가 실패한다
  if tg_table_name = 'profiles' then
    if not exists (
      select 1 from public.user_groups ug join public.groups g on g.id = ug.group_id and g.is_system
       where ug.user_id = old.id
    ) then
      return null;
    end if;
  end if;
  if not exists (
    select 1
      from public.user_groups ug
      join public.groups g on g.id = ug.group_id and g.is_system and g.is_active
      join public.profiles p on p.id = ug.user_id and p.is_active
  ) then
    raise exception '«전체 관리» 에 활성 사용자가 한 명은 남아야 합니다' using errcode = '23514';
  end if;
  return null;
end
$$;

-- 로그인 계정이 생기면 사용자 정보를 만들고, 이메일이 바뀌면 맞춘다.
-- 이름 · 담당 부서는 계정을 만들 때 넘긴 user_metadata.name(없으면 이메일 앞부분) · user_metadata.department(없으면 모든 부서).
-- 부서는 **계정이 생길 때만** 읽는다 — 로그인한 사람은 자기 user_metadata 를 바꿀 수 있어서(auth.updateUser({ data })),
-- 그 뒤의 metadata 로 부서를 바꾸면 자기 부서 범위를 스스로 넓힌다. 계정은 만능 키로만 만든다(createUser — 내 부서인지는
-- 서버가 먼저 본다). 부서 목록에 없는 값이면 계정을 만들지 않는다(조용히 «모든 부서» 가 되지 않게).
create function private.on_auth_user_changed() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  dept text;
begin
  -- 익명 로그인은 관리자 계정이 아니다(reference.sql 의 기존 계정 채우기와 같은 기준).
  if new.is_anonymous then
    return null;
  end if;
  if tg_op = 'INSERT' then
    dept := nullif(new.raw_user_meta_data ->> 'department', '');
    if dept is not null and not (dept = any (enum_range(null::public.department_slug)::text[])) then
      raise exception '없는 부서입니다: %', dept using errcode = '22023';
    end if;
    insert into public.profiles (id, email, name, department)
    values (
      new.id,
      coalesce(new.email, ''),
      left(coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(coalesce(new.email, 'user'), '@', 1)), 50),
      dept::public.department_slug
    )
    on conflict (id) do nothing;
  elsif new.email is distinct from old.email then
    update public.profiles set email = coalesce(new.email, '') where id = new.id;
  end if;
  return null;
end
$$;

-- ----------------------------------------------------------------------------
-- 예약 작업(하루 한 번 — 서버 전용 키로만 부른다, /api/cron/daily). ① purge_expired 가 기한이 지난 행과 주인 없는 묶음
-- (파일 줄째)을 지우고 ② orphan_storage_objects 가 어느 파일 줄도 가리키지 않는 Storage 파일을 찾으면 앱이 Storage API 로
-- 지운다(Storage 의 실제 파일은 SQL 로 지울 수 없다).
-- ----------------------------------------------------------------------------

create function public.purge_expired() returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  result jsonb := '{}';
  n integer;
begin
  -- 휴지통 30일
  delete from public.bulletins where deleted_at < now() - interval '30 days';
  get diagnostics n = row_count; result := result || jsonb_build_object('bulletins', n);
  delete from public.news_videos where deleted_at < now() - interval '30 days';
  get diagnostics n = row_count; result := result || jsonb_build_object('news_videos', n);
  delete from public.albums where deleted_at < now() - interval '30 days';
  get diagnostics n = row_count; result := result || jsonb_build_object('albums', n);
  delete from public.resources where deleted_at < now() - interval '30 days';
  get diagnostics n = row_count; result := result || jsonb_build_object('resources', n);
  -- 새가족 접수 1년
  delete from public.newcomers where created_at < now() - interval '1 year';
  get diagnostics n = row_count; result := result || jsonb_build_object('newcomers', n);
  -- 횟수 제한 기록 하루
  delete from public.submission_attempts where at < now() - interval '1 day';
  get diagnostics n = row_count; result := result || jsonb_build_object('submission_attempts', n);
  -- 어느 글에도 붙지 않은, 만든 지 8일 넘은 묶음(파일 행은 함께 지워진다). 휴지통에서 지운 글의 묶음도 여기서 정리된다.
  delete from public.file_lists where id in (select id from private.orphan_file_lists);
  get diagnostics n = row_count; result := result || jsonb_build_object('file_lists', n);
  -- 변경 이력 2년(ADR 0036) — 엑셀 받기 기록(개인정보를 내려받은 기록)도 같다. 묶음 정리(파일 줄 «지움» 이력) 뒤에 지운다
  delete from public.audit_log where at < now() - interval '2 years';
  get diagnostics n = row_count; result := result || jsonb_build_object('audit_log', n);
  return result;
end
$$;

-- 유튜브 동기화(묶음 E) — 이 페이지를 지금 받아도 되는가. p_every 안에 받았거나 다른 곳이 받는 중(2분)이면 false.
-- 참이면 «받는 중» 을 남긴다 — 받다가 실패하면 2분 뒤 다시 받을 수 있다. 서버 전용 키만(부르는 쪽의 권한으로 돈다 —
-- 권한이 잘못 열려도 표 권한이 없는 사람은 쓰지 못한다).
create function public.claim_youtube_sync(p_page text, p_every interval) returns boolean
language plpgsql security invoker
set search_path = ''
as $$
begin
  insert into public.youtube_sync (page) values (p_page) on conflict (page) do nothing;
  update public.youtube_sync
     set claimed_at = now()
   where page = p_page
     and (synced_at is null or synced_at <= now() - p_every)
     and (claimed_at is null or claimed_at < now() - interval '2 minutes');
  return found;
end
$$;

-- 유튜브 동기화 — 받은 재생목록들로 그 페이지의 줄을 바꾼다(한 트랜잭션). 재생목록에서 빠진(삭제 · 비공개 · 다른 목록으로
-- 옮긴) 영상은 지운다. p_rows = [{video_id, playlist_id, position, title, description, published_at, added_at, thumbnail,
-- poster}, …] — 그 페이지에 연결된 재생목록 전부의 줄((재생목록, 영상)마다 하나 — 영상마다 playlist_ids 로 모은다).
-- 줄에 재생목록이 없으면 받아 둔 playlist_ids 를 그대로 둔다(카테고리가 비지 않게).
-- p_counts = 재생목록마다의 영상 수 {재생목록 id: 수} — 다음 받기가 수가 그대로인 재생목록을 건너뛰는 데 쓴다.
-- 반쪽 목록으로 부르지 않는다 — 받다가 실패하면 부르지 않는 것은 앱(youtubeSync.server)이 지킨다. 빈 목록 · null 은 거절한다
-- (재생목록을 실수로 비웠거나 유튜브 응답이 이상할 때 사이트 목록이 통째로 지워지지 않게 — 한두 편 빠짐은 반영한다).
-- 받은 때(synced_at)는 차례를 잡은 때로 남긴다 — 받는 데 걸린 시간만큼 다음 받기가 밀리지 않게. 바꾼 줄 수를 돌려준다.
create function public.replace_youtube_videos(p_page text, p_rows jsonb, p_counts jsonb) returns integer
language plpgsql security invoker
set search_path = ''
as $$
declare
  n integer;
  at timestamptz;
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception '받은 영상이 없어 바꾸지 않습니다(%)', p_page;
  end if;
  select coalesce(s.claimed_at, now()) into at from public.youtube_sync s where s.page = p_page;
  at := coalesce(at, now());
  delete from public.youtube_videos v
   where v.page = p_page
     and not exists (select 1 from jsonb_array_elements(p_rows) r where r ->> 'video_id' = v.video_id);
  -- 한 페이지의 두 재생목록에 같은 영상이 있으면 한 줄로 — 값은 앞(먼저 온) 줄, 재생목록은 모두(카테고리를 가른다)
  insert into public.youtube_videos
    (page, video_id, playlist_ids, position, title, description, published_at, added_at, thumbnail, poster, synced_at)
  select distinct on (x.r ->> 'video_id')
         p_page, x.r ->> 'video_id', coalesce(l.ids, '{}'),
         (x.r ->> 'position')::integer, x.r ->> 'title',
         coalesce(x.r ->> 'description', ''), (x.r ->> 'published_at')::timestamptz,
         (x.r ->> 'added_at')::timestamptz, x.r ->> 'thumbnail', x.r ->> 'poster', now()
    from jsonb_array_elements(p_rows) with ordinality as x (r, i)
    left join (
      select y ->> 'video_id' as video_id, array_agg(distinct y ->> 'playlist_id' order by y ->> 'playlist_id') as ids
        from jsonb_array_elements(p_rows) y
       where y ->> 'playlist_id' is not null
       group by 1
    ) l on l.video_id = x.r ->> 'video_id'
   order by x.r ->> 'video_id', x.i
  on conflict (page, video_id) do update set
    playlist_ids = case when cardinality(excluded.playlist_ids) = 0 then public.youtube_videos.playlist_ids
                        else excluded.playlist_ids end,
    position     = excluded.position,
    title        = excluded.title,
    description  = excluded.description,
    published_at = excluded.published_at,
    added_at     = excluded.added_at,
    thumbnail    = excluded.thumbnail,
    poster       = excluded.poster,
    synced_at    = excluded.synced_at;
  get diagnostics n = row_count;
  insert into public.youtube_sync (page, synced_at, item_counts) values (p_page, at, coalesce(p_counts, '{}'))
  on conflict (page) do update set synced_at = at, claimed_at = null, item_counts = coalesce(p_counts, '{}');
  return n;
end
$$;

-- 교회 채널의 재생목록을 통째로 바꾼다(매일 받기 · 관리자 [새로 고침] — 서버 전용 키). 빈 목록이면 바꾸지 않는다(오류).
-- p_rows = [{playlist_id, title, item_count, thumbnail}, …] 채널 순서대로.
create function public.replace_channel_playlists(p_rows jsonb) returns integer
language plpgsql security invoker
set search_path = ''
as $$
declare
  n integer;
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception '받은 재생목록이 없어 바꾸지 않습니다';
  end if;
  delete from public.youtube_channel_playlists c
   where not exists (select 1 from jsonb_array_elements(p_rows) r where r ->> 'playlist_id' = c.playlist_id);
  insert into public.youtube_channel_playlists (playlist_id, title, item_count, thumbnail, position, synced_at)
  select r ->> 'playlist_id', r ->> 'title', coalesce((r ->> 'item_count')::integer, 0), r ->> 'thumbnail',
         (i - 1)::integer, now()
    from jsonb_array_elements(p_rows) with ordinality as x (r, i)
  on conflict (playlist_id) do update set
    title = excluded.title, item_count = excluded.item_count, thumbnail = excluded.thumbnail,
    position = excluded.position, synced_at = excluded.synced_at;
  get diagnostics n = row_count;
  return n;
end
$$;

-- 관리자 «예배 영상» 목록 — 분류(page)마다 받아 둔 영상 수를 한 번에(분류마다 따로 세지 않게, 2026-12-08). 부르는 사람의 권한.
create function public.youtube_video_counts(p_pages text[])
returns table (page text, videos bigint)
language sql stable
set search_path = ''
as $$
  select v.page, count(*) from public.youtube_videos v where v.page = any (p_pages) group by v.page
$$;

-- 첫 화면 «저장 공간» — 올린 파일(media 버킷)의 크기 합(바이트). 로그인한 관리자 누구나(합계만 — 파일 이름 · 경로는 주지 않는다).
create function public.storage_usage() returns bigint
language sql stable security definer
set search_path = ''
as $$
  -- numeric 으로 더한다 — 크기가 소수 표기여도 함수 전체가 실패하지 않게(Storage API 는 정수를 쓴다)
  select coalesce(sum((o.metadata ->> 'size')::numeric), 0)::bigint
    from storage.objects o
   where o.bucket_id = 'media'
$$;

-- 예약 작업 2단계: 어느 files 행도 가리키지 않는 Storage 파일(올린 지 8일 지난 것 — 올리는 중이거나 임시 보관한 글의 파일은
-- 건드리지 않는다).
-- 앱이 이 목록을 Storage API 로 지운다. purge_expired 뒤에 부른다.
create function public.orphan_storage_objects(p_limit integer default 1000) returns setof text
language sql stable security definer
set search_path = ''
as $$
  -- 파일 줄이 가리키는 경로를 한 번에 모은다(Storage 파일마다 폭별 목록을 다시 펼치지 않게 — 2026-12-08).
  -- 폭별 파일(files.variants 의 [[가로, 경로], …])도 그 줄이 가리키는 파일이다
  with used as (
    select f.path from public.files f where f.bucket = 'media'
    union
    select v ->> 1 from public.files f, jsonb_array_elements(f.variants) v
     where f.bucket = 'media' and f.variants is not null
  )
  select o.name
    from storage.objects o
   where o.bucket_id = 'media'
     and o.created_at < now() - interval '8 days'
     and not exists (select 1 from used u where u.path = o.name)
   order by o.created_at
   limit p_limit
$$;

-- 알림 종류마다 받으려면 조회 권한이 있어야 하는 메뉴(ADR 0038) — 받을 사람 고르기(notify_emails)와 새가족 화면의 «알림 메일» 창
-- (notify_recipients)이 함께 쓰는 한 곳. 새 종류는 notification_kind 와 여기에 한 줄씩(빠뜨리면 null 이라 아무도 받지 않는다).
create function private.notification_menu(p_kind public.notification_kind) returns text
language sql immutable
set search_path = ''
as $$
  select case p_kind when 'NEWCOMER' then 'newcomers' end
$$;

-- 알림 메일을 받을 주소(ADR 0038) — 그 알림을 켠 활성 사용자 가운데 종류마다 필요한 메뉴 조회 권한이 있는 사람의 받을 주소
-- (비웠으면 로그인 이메일). 권한을 빼거나 계정을 끄면 적어 둔 주소로도 가지 않는다. 서버 전용 키로만.
create function public.notify_emails(p_kind public.notification_kind) returns setof text
language sql stable security definer
set search_path = ''
as $$
  select distinct coalesce(p.notify_email, p.email)
    from public.profiles p
   where p.is_active
     and p_kind = any (p.notify_kinds)
     and coalesce(p.notify_email, p.email) <> ''
     and private.user_has_permission(p.id, private.notification_menu(p_kind), 'READ')
$$;

-- 새가족 화면의 «알림 메일» 창 — 그 알림을 켠 활성 사용자와 실제로 받는지(receives — notify_emails 와 같은 판정),
-- 로그인한 사람이 그 사람의 수정 화면을 열 수 있는지(editable — 사용자 상세의 [수정] 과 같은 판정: 사용자 수정 권한 + 자기 자신
-- 또는 관리할 수 있는 사람). 켰어도 권한이 없어 받지 않는 사람을 보여 주려고 다른 사람의 권한을 판정한다(security definer).
-- 사용자 조회 권한이 있어야 본다(사용자 목록과 같은 범위 — 이름 · 이메일은 그 목록에서도 보인다).
create function public.notify_recipients(p_kind public.notification_kind)
returns table (id uuid, name text, email text, notify_email text, receives boolean, editable boolean)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not private.has_permission('users', 'READ') then
    raise exception '사용자 조회 권한이 없습니다' using errcode = '42501';
  end if;
  return query
    select p.id, p.name, p.email, p.notify_email,
           coalesce(p.notify_email, p.email) <> ''
             and private.user_has_permission(p.id, private.notification_menu(p_kind), 'READ'),
           private.has_permission('users', 'UPDATE')
             and (p.id = (select auth.uid()) or public.can_manage_user(p.id))
      from public.profiles p
     where p.is_active and p_kind = any (p.notify_kinds)
     -- 받는 사람 먼저, 켰지만 권한이 없어 받지 않는 사람은 아래로
     order by 5 desc, p.name, p.email;
end
$$;

-- ----------------------------------------------------------------------------
-- 트리거
-- ----------------------------------------------------------------------------

create trigger on_auth_user_changed
  after insert or update of email on auth.users
  for each row execute function private.on_auth_user_changed();

-- 등록 · 수정 시각과 사람
create trigger stamp before insert or update on public.profiles          for each row execute function private.stamp();
create trigger stamp before insert or update on public.groups            for each row execute function private.stamp();
create trigger stamp before insert or update on public.menus             for each row execute function private.stamp();
create trigger stamp before insert or update on public.video_categories  for each row execute function private.stamp();
create trigger stamp before insert or update on public.video_playlists   for each row execute function private.stamp();
create trigger stamp before insert or update on public.categories        for each row execute function private.stamp();
create trigger stamp before insert or update on public.codes             for each row execute function private.stamp();
create trigger stamp before insert or update on public.files             for each row execute function private.stamp();
create trigger stamp before insert or update on public.bulletins         for each row execute function private.stamp();
create trigger stamp before insert or update on public.news_videos       for each row execute function private.stamp();
create trigger stamp before insert or update on public.albums            for each row execute function private.stamp();
create trigger stamp before insert or update on public.resources         for each row execute function private.stamp();
create trigger stamp before insert or update on public.home_hero         for each row execute function private.stamp();
create trigger stamp before insert or update on public.site_brand        for each row execute function private.stamp();
create trigger stamp before insert or update on public.home_page         for each row execute function private.stamp();
create trigger stamp before insert or update on public.newcomer_guide    for each row execute function private.stamp();
create trigger stamp before insert or update on public.church_location   for each row execute function private.stamp();
create trigger stamp before insert or update on public.pastors           for each row execute function private.stamp();
create trigger stamp before insert or update on public.staff_page        for each row execute function private.stamp();
create trigger stamp before insert or update on public.training_page     for each row execute function private.stamp();
create trigger stamp before insert or update on public.history_page      for each row execute function private.stamp();
create trigger stamp before insert or update on public.departments       for each row execute function private.stamp();
create trigger stamp before insert or update on public.department_staff  for each row execute function private.stamp();
create trigger stamp before insert or update on public.worship_services  for each row execute function private.stamp();
create trigger stamp before insert or update on public.newcomers         for each row execute function private.stamp();
create trigger stamp before insert on public.user_groups       for each row execute function private.stamp_created();
create trigger stamp before insert on public.group_permissions for each row execute function private.stamp_created();
create trigger stamp before insert on public.file_lists        for each row execute function private.stamp_created();
create trigger stamp before insert on public.resource_videos   for each row execute function private.stamp_created();

-- 지키는 규칙
create trigger guard before update on public.bulletins   for each row execute function private.guard_content('bulletin');
create trigger guard before update on public.news_videos for each row execute function private.guard_content('');
create trigger guard before update on public.albums      for each row execute function private.guard_content('album');
create trigger guard before update on public.resources   for each row execute function private.guard_content('resources');
create trigger guard before insert or update or delete on public.menus for each row execute function private.guard_menus();
create trigger forget_video_menu after delete on public.menus for each row execute function private.forget_video_menu();
create trigger guard before update or delete on public.categories for each row execute function private.guard_categories();
create trigger guard before insert or update or delete on public.codes for each row execute function private.guard_codes();
create trigger guard_lists before insert or update on public.bulletins
  for each row execute function private.guard_list_menu('bulletin', 'pages_list_id');
create trigger guard_lists before insert or update on public.albums
  for each row execute function private.guard_list_menu('album', 'images_list_id');
create trigger guard_lists before insert or update on public.resources
  for each row execute function private.guard_list_menu('resources', 'file_list_id', 'pages_list_id');
create trigger guard_lists before insert or update on public.home_hero
  for each row execute function private.guard_list_menu('home-hero', 'photo_list_id');
create trigger guard_lists before insert or update on public.site_brand
  for each row execute function private.guard_list_menu('brand', 'logo_list_id', 'favicon_list_id');
create trigger guard_lists before insert or update on public.home_page
  for each row execute function private.guard_list_menu('home', 'strip_list_id');
create trigger guard_lists before insert or update on public.newcomer_guide
  for each row execute function private.guard_list_menu('newcomer-guide', 'bg_list_id');
create trigger guard_lists before insert or update on public.pastors
  for each row execute function private.guard_list_menu('pastors', 'photo_list_id', 'sign_list_id');
create trigger guard_lists before insert or update on public.staff_page
  for each row execute function private.guard_list_menu('staff', 'photos_list_id');
create trigger guard_lists before insert or update on public.history_page
  for each row execute function private.guard_list_menu('history', 'photos_list_id');
create trigger guard_lists before insert or update on public.departments
  for each row execute function private.guard_list_menu('departments', 'photos_list_id');
create trigger guard_lists before insert or update on public.department_staff
  for each row execute function private.guard_list_menu('departments', 'photo_list_id');
create trigger prune_permissions after update of actions on public.menus
  for each row execute function private.prune_menu_permissions();
create trigger guard before insert or update or delete on public.group_permissions
  for each row execute function private.guard_group_permissions();
create trigger guard before insert or delete on public.user_groups
  for each row execute function private.guard_user_groups();
create trigger guard before insert or update or delete on public.groups
  for each row execute function private.guard_groups();
create trigger guard before update on public.profiles for each row execute function private.guard_profiles();
create trigger guard_delete before delete on public.profiles for each row execute function private.guard_profiles_delete();
create constraint trigger ensure_admin_remains after delete on public.user_groups
  deferrable initially deferred for each row execute function private.ensure_admin_remains();
create constraint trigger ensure_admin_remains after update of is_active on public.profiles
  deferrable initially deferred for each row execute function private.ensure_admin_remains();

-- 변경 이력(딸린 행은 부모에 묶는다, 새가족은 개인정보 칸의 값을 남기지 않는다)
create trigger audit after insert or update or delete on public.profiles
  for each row execute function private.audit_row();
create trigger audit after insert or delete on public.user_groups
  for each row execute function private.audit_row('user_id', 'profiles');
create trigger audit after insert or update or delete on public.groups
  for each row execute function private.audit_row();
create trigger audit after insert or delete on public.group_permissions
  for each row execute function private.audit_row('group_id', 'groups');
create trigger audit after insert or update or delete on public.menus
  for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.video_categories
  for each row execute function private.audit_row('menu_id', 'menus');
create trigger audit after insert or update or delete on public.video_playlists
  for each row execute function private.audit_row('menu_id', 'menus');
create trigger audit after insert or update or delete on public.categories
  for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.codes
  for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.files
  for each row execute function private.audit_row('list_id', 'file_lists');
create trigger audit after insert or update or delete on public.bulletins
  for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.news_videos
  for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.albums
  for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.resources
  for each row execute function private.audit_row();
create trigger audit after insert or delete on public.resource_videos
  for each row execute function private.audit_row('resource_id', 'resources');
create trigger audit after insert or update or delete on public.home_hero
  for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.site_brand
  for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.home_page
  for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.newcomer_guide
  for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.church_location
  for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.pastors
  for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.staff_page
  for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.training_page
  for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.history_page
  for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.departments
  for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.department_staff
  for each row execute function private.audit_row('department_id', 'departments');
create trigger audit after insert or update or delete on public.worship_services
  for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.newcomers
  for each row execute function private.audit_row('', '', 'name,phone,message,note');

-- ----------------------------------------------------------------------------
-- 행 권한(RLS) — 모든 표에 켠다(supabase/tests/database 가 «꺼진 표 0개» 를 잠근다).
-- 같은 역할 · 같은 동작에는 규칙을 하나만 둔다(여러 개면 Postgres 가 전부 계산한다).
-- 방문자(anon)는 공개 화면이 서버에서 읽을 때의 역할이다.
-- ----------------------------------------------------------------------------

alter table public.profiles            enable row level security;
alter table public.groups              enable row level security;
alter table public.user_groups         enable row level security;
alter table public.menus               enable row level security;
alter table public.group_permissions   enable row level security;
alter table public.category_groups     enable row level security;
alter table public.categories          enable row level security;
alter table public.code_groups         enable row level security;
alter table public.codes               enable row level security;
alter table public.file_lists          enable row level security;
alter table public.files               enable row level security;
alter table public.bulletins           enable row level security;
alter table public.news_videos         enable row level security;
alter table public.albums              enable row level security;
alter table public.resources           enable row level security;
alter table public.resource_videos     enable row level security;
alter table public.home_hero           enable row level security;
alter table public.site_brand          enable row level security;
alter table public.home_page           enable row level security;
alter table public.newcomer_guide      enable row level security;
alter table public.church_location     enable row level security;
alter table public.pastors             enable row level security;
alter table public.staff_page          enable row level security;
alter table public.training_page       enable row level security;
alter table public.history_page        enable row level security;
alter table public.departments         enable row level security;
alter table public.department_staff    enable row level security;
alter table public.worship_services    enable row level security;
alter table public.newcomers           enable row level security;
alter table public.submission_attempts enable row level security;
alter table public.youtube_videos      enable row level security;
alter table public.video_categories    enable row level security;
alter table public.video_playlists     enable row level security;
alter table public.youtube_sync        enable row level security;
alter table public.youtube_channel_playlists enable row level security;
alter table public.audit_log           enable row level security;

-- 사용자 · 그룹 · 권한
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.has_permission('users', 'READ')));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select private.has_permission('users', 'UPDATE')))
  with check (id = (select auth.uid()) or (select private.has_permission('users', 'UPDATE')));
-- 계정 지우기는 삭제 권한 + 관리할 수 있는 계정 + 쓴 적 없는 계정만(guard_profiles_delete).
create policy profiles_delete on public.profiles for delete to authenticated
  using ((select private.has_permission('users', 'DELETE')));

create policy groups_select on public.groups for select to authenticated
  using ((select private.has_permission('groups', 'READ')) or (select private.has_permission('users', 'READ')));
-- 그룹 · 그룹 권한을 만들고 고치는 것은 행 권한을 지나도 «전체 관리» 만 된다(guard_groups · guard_group_permissions).
create policy groups_insert on public.groups for insert to authenticated
  with check ((select private.has_permission('groups', 'CREATE')));
-- 끄기 · 켜기는 수정(또는 예전처럼 삭제) 권한으로. 행을 지우는 것은 삭제 권한 + «전체 관리» + 쓰인 적 없는 그룹만(guard_groups).
create policy groups_delete on public.groups for delete to authenticated
  using ((select private.has_permission('groups', 'DELETE')));
create policy groups_update on public.groups for update to authenticated
  using ((select private.has_permission('groups', 'UPDATE')) or (select private.has_permission('groups', 'DELETE')))
  with check ((select private.has_permission('groups', 'UPDATE')) or (select private.has_permission('groups', 'DELETE')));

create policy user_groups_select on public.user_groups for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.has_permission('users', 'READ'))
    or (select private.has_permission('groups', 'READ'))
  );
create policy user_groups_insert on public.user_groups for insert to authenticated
  with check ((select private.has_permission('users', 'UPDATE')));
create policy user_groups_delete on public.user_groups for delete to authenticated
  using ((select private.has_permission('users', 'UPDATE')));

create policy group_permissions_select on public.group_permissions for select to authenticated
  using ((select private.has_permission('groups', 'READ')));
create policy group_permissions_insert on public.group_permissions for insert to authenticated
  with check ((select private.has_permission('groups', 'UPDATE')));
create policy group_permissions_delete on public.group_permissions for delete to authenticated
  using ((select private.has_permission('groups', 'UPDATE')));

-- 메뉴 — 홈페이지 메뉴는 방문자도 읽는다(덮어쓸 이름 · 사용 여부 · 순서). 관리자 메뉴는 로그인한 사람만.
create policy menus_select_anon on public.menus for select to anon using (area = 'SITE');
create policy menus_select on public.menus for select to authenticated using (true);
create policy menus_update on public.menus for update to authenticated
  using ((select private.has_permission('menus', 'UPDATE')))
  with check ((select private.has_permission('menus', 'UPDATE')));
-- 홈페이지 분류 더하기 · 지우기(ADR 0034) — 메뉴 수정 권한, 화면에서 만드는 종류만(그 밖은 guard_menus 가 막는다)
create policy menus_insert on public.menus for insert to authenticated
  with check ((select private.has_permission('menus', 'UPDATE')) and area = 'SITE' and kind <> 'BUILTIN');
create policy menus_delete on public.menus for delete to authenticated
  using ((select private.has_permission('menus', 'UPDATE')) and kind <> 'BUILTIN' and not is_locked);
-- 영상 분류의 카테고리 · 재생목록 연결 — 누구나 읽고(공개 영상 화면이 카테고리를 그린다), 고치기는 «예배 영상» 수정 권한
-- (save_video_categories)
create policy video_categories_select on public.video_categories for select to anon, authenticated using (true);
create policy video_categories_insert on public.video_categories for insert to authenticated
  with check ((select private.has_permission('worship-videos', 'UPDATE')));
create policy video_categories_update on public.video_categories for update to authenticated
  using ((select private.has_permission('worship-videos', 'UPDATE')))
  with check ((select private.has_permission('worship-videos', 'UPDATE')));
create policy video_categories_delete on public.video_categories for delete to authenticated
  using ((select private.has_permission('worship-videos', 'UPDATE')));
create policy video_playlists_select on public.video_playlists for select to anon, authenticated using (true);
create policy video_playlists_insert on public.video_playlists for insert to authenticated
  with check ((select private.has_permission('worship-videos', 'UPDATE')));
create policy video_playlists_update on public.video_playlists for update to authenticated
  using ((select private.has_permission('worship-videos', 'UPDATE')))
  with check ((select private.has_permission('worship-videos', 'UPDATE')));
create policy video_playlists_delete on public.video_playlists for delete to authenticated
  using ((select private.has_permission('worship-videos', 'UPDATE')));
-- 교회 채널의 재생목록 — «예배 영상» 을 볼 수 있는 사람만 읽는다. 쓰기는 서버 전용 키만(replace_channel_playlists)
create policy youtube_channel_playlists_select on public.youtube_channel_playlists for select to authenticated
  using ((select private.has_permission('worship-videos', 'READ')));

-- 공통코드 — 분류 이름은 공개 화면에도 나온다.
create policy category_groups_select on public.category_groups for select to anon, authenticated using (true);
create policy categories_select on public.categories for select to anon, authenticated using (true);
create policy categories_insert on public.categories for insert to authenticated
  with check ((select private.has_permission('categories', 'CREATE')));
-- 분류는 끈다(글이 가리킨다). 한 번도 쓰이지 않은 분류만 지운다(guard_categories).
create policy categories_delete on public.categories for delete to authenticated
  using ((select private.has_permission('categories', 'DELETE')));
create policy categories_update on public.categories for update to authenticated
  using ((select private.has_permission('categories', 'UPDATE')))
  with check ((select private.has_permission('categories', 'UPDATE')));

create policy code_groups_select on public.code_groups for select to anon, authenticated using (true);
create policy codes_select on public.codes for select to anon, authenticated using (true);
create policy codes_insert on public.codes for insert to authenticated
  with check ((select private.has_permission('codes', 'CREATE')));
-- 코드는 끈다(글이 가리킨다). 한 번도 쓰이지 않은 코드만 지운다(guard_codes).
create policy codes_delete on public.codes for delete to authenticated
  using ((select private.has_permission('codes', 'DELETE')));
create policy codes_update on public.codes for update to authenticated
  using ((select private.has_permission('codes', 'UPDATE')))
  with check ((select private.has_permission('codes', 'UPDATE')));

-- 파일 — 공개된 글에 붙은 묶음은 누구나, 나머지는 그 메뉴의 권한대로.
create policy file_lists_select_anon on public.file_lists for select to anon
  using (private.can_read_list(id));
create policy file_lists_select on public.file_lists for select to authenticated
  using (private.can_read_list(id));
create policy file_lists_insert on public.file_lists for insert to authenticated
  with check (
    exists (
      select 1 from public.menus m
       where m.id = menu_id
         and m.area = 'ADMIN'
         and (private.has_permission(m.key, 'CREATE') or private.has_permission(m.key, 'UPDATE'))
    )
  );
create policy file_lists_delete on public.file_lists for delete to authenticated
  using (private.can_write_list(id));

create policy files_select_anon on public.files for select to anon using (private.can_read_list(list_id));
create policy files_select on public.files for select to authenticated using (private.can_read_list(list_id));
create policy files_insert on public.files for insert to authenticated
  with check (private.can_write_list(list_id) and private.file_path_in_list_menu(list_id, bucket, path));
create policy files_update on public.files for update to authenticated
  using (private.can_write_list(list_id))
  with check (private.can_write_list(list_id) and private.file_path_in_list_menu(list_id, bucket, path));
create policy files_delete on public.files for delete to authenticated using (private.can_write_list(list_id));

-- 콘텐츠 — 방문자는 «공개 + 삭제 안 됨», 로그인한 사람은 메뉴 권한대로.
-- 수정 규칙은 «수정» 또는 «삭제» 권한이면 통과시키고, 어느 칸을 바꿨는지는 private.guard_content 가 가른다.
-- 완전 삭제는 휴지통에 든 것만.
create policy bulletins_select_anon on public.bulletins for select to anon
  using (status = 'PUBLISHED' and deleted_at is null);
create policy bulletins_select on public.bulletins for select to authenticated
  using ((select private.has_permission('bulletin', 'READ')));
create policy bulletins_insert on public.bulletins for insert to authenticated
  with check ((select private.has_permission('bulletin', 'CREATE')));
create policy bulletins_update on public.bulletins for update to authenticated
  using ((select private.has_permission('bulletin', 'UPDATE')) or (select private.has_permission('bulletin', 'DELETE')))
  with check ((select private.has_permission('bulletin', 'UPDATE')) or (select private.has_permission('bulletin', 'DELETE')));
create policy bulletins_delete on public.bulletins for delete to authenticated
  using (deleted_at is not null and (select private.has_permission('bulletin', 'PURGE')));

create policy news_videos_select_anon on public.news_videos for select to anon
  using (status = 'PUBLISHED' and deleted_at is null and video_id is not null);
create policy news_videos_select on public.news_videos for select to authenticated
  using (
    case feed
      when 'ANNOUNCEMENTS' then (select private.has_permission('announcements', 'READ'))
      else (select private.has_permission('garden', 'READ'))
    end
  );
create policy news_videos_insert on public.news_videos for insert to authenticated
  with check (
    case feed
      when 'ANNOUNCEMENTS' then (select private.has_permission('announcements', 'CREATE'))
      else (select private.has_permission('garden', 'CREATE'))
    end
  );
create policy news_videos_update on public.news_videos for update to authenticated
  using (
    case feed
      when 'ANNOUNCEMENTS' then (select private.has_permission('announcements', 'UPDATE'))
                             or (select private.has_permission('announcements', 'DELETE'))
      else (select private.has_permission('garden', 'UPDATE')) or (select private.has_permission('garden', 'DELETE'))
    end
  )
  with check (
    case feed
      when 'ANNOUNCEMENTS' then (select private.has_permission('announcements', 'UPDATE'))
                             or (select private.has_permission('announcements', 'DELETE'))
      else (select private.has_permission('garden', 'UPDATE')) or (select private.has_permission('garden', 'DELETE'))
    end
  );
create policy news_videos_delete on public.news_videos for delete to authenticated
  using (
    deleted_at is not null
    and case feed
      when 'ANNOUNCEMENTS' then (select private.has_permission('announcements', 'PURGE'))
      else (select private.has_permission('garden', 'PURGE'))
    end
  );

create policy albums_select_anon on public.albums for select to anon
  using (status = 'PUBLISHED' and deleted_at is null);
create policy albums_select on public.albums for select to authenticated
  using ((select private.has_permission('album', 'READ')));
create policy albums_insert on public.albums for insert to authenticated
  with check ((select private.has_permission('album', 'CREATE')));
create policy albums_update on public.albums for update to authenticated
  using ((select private.has_permission('album', 'UPDATE')) or (select private.has_permission('album', 'DELETE')))
  with check ((select private.has_permission('album', 'UPDATE')) or (select private.has_permission('album', 'DELETE')));
create policy albums_delete on public.albums for delete to authenticated
  using (deleted_at is not null and (select private.has_permission('album', 'PURGE')));

create policy resources_select_anon on public.resources for select to anon
  using (status = 'PUBLISHED' and deleted_at is null);
create policy resources_select on public.resources for select to authenticated
  using ((select private.has_permission('resources', 'READ')));
create policy resources_insert on public.resources for insert to authenticated
  with check ((select private.has_permission('resources', 'CREATE')));
create policy resources_update on public.resources for update to authenticated
  using ((select private.has_permission('resources', 'UPDATE')) or (select private.has_permission('resources', 'DELETE')))
  with check ((select private.has_permission('resources', 'UPDATE')) or (select private.has_permission('resources', 'DELETE')));
create policy resources_delete on public.resources for delete to authenticated
  using (deleted_at is not null and (select private.has_permission('resources', 'PURGE')));

create policy resource_videos_select_anon on public.resource_videos for select to anon
  using (exists (
    select 1 from public.resources r
     where r.id = resource_id and r.status = 'PUBLISHED' and r.deleted_at is null
  ));
create policy resource_videos_select on public.resource_videos for select to authenticated
  using ((select private.has_permission('resources', 'READ')));
-- 영상 연결은 시트지를 고치는 것 — «수정» 권한. «등록» 만 있으면 자기가 만든 임시저장 시트지에만.
create policy resource_videos_insert on public.resource_videos for insert to authenticated
  with check (
    (select private.has_permission('resources', 'UPDATE'))
    or (
      (select private.has_permission('resources', 'CREATE'))
      and exists (
        select 1 from public.resources r
         where r.id = resource_id and r.status = 'DRAFT' and r.deleted_at is null
           and r.created_by = (select auth.uid())
      )
    )
  );
create policy resource_videos_delete on public.resource_videos for delete to authenticated
  using (
    (select private.has_permission('resources', 'UPDATE'))
    or (
      (select private.has_permission('resources', 'CREATE'))
      and exists (
        select 1 from public.resources r
         where r.id = resource_id and r.status = 'DRAFT' and r.deleted_at is null
           and r.created_by = (select auth.uid())
      )
    )
  );

-- 사이트 화면 — 방문자가 읽는다. 홈 히어로 줄은 가져오기 스크립트가 만든다(화면은 고치기만).
-- 방문자는 홈에 보일 수 있는 모습(«기본» · 기간을 정한 모습)만 — «준비 중» 은 관리자만(2026-12-01 리뷰)
create policy home_hero_select on public.home_hero for select to anon using (is_default or show_from is not null);
create policy home_hero_select_admin on public.home_hero for select to authenticated using (true);
create policy home_hero_update on public.home_hero for update to authenticated
  using ((select private.has_permission('home-hero', 'UPDATE')))
  with check ((select private.has_permission('home-hero', 'UPDATE')));
-- 새 모습은 «기본» 이 아닌 채로만, «기본» 은 지울 수 없다(늘 하나 있어야 홈이 그린다)
create policy home_hero_insert on public.home_hero for insert to authenticated
  with check ((select private.has_permission('home-hero', 'CREATE')) and not is_default);
create policy home_hero_delete on public.home_hero for delete to authenticated
  using ((select private.has_permission('home-hero', 'DELETE')) and not is_default);
create policy home_page_select on public.home_page for select to anon, authenticated using (true);
create policy home_page_update on public.home_page for update to authenticated
  using ((select private.has_permission('home', 'UPDATE')))
  with check ((select private.has_permission('home', 'UPDATE')));
create policy newcomer_guide_select on public.newcomer_guide for select to anon, authenticated using (true);
create policy newcomer_guide_update on public.newcomer_guide for update to authenticated
  using ((select private.has_permission('newcomer-guide', 'UPDATE')))
  with check ((select private.has_permission('newcomer-guide', 'UPDATE')));
create policy church_location_select on public.church_location for select to anon, authenticated using (true);
create policy church_location_update on public.church_location for update to authenticated
  using ((select private.has_permission('location', 'UPDATE')))
  with check ((select private.has_permission('location', 'UPDATE')));
create policy pastors_select on public.pastors for select to anon, authenticated using (true);
create policy pastors_update on public.pastors for update to authenticated
  using ((select private.has_permission('pastors', 'UPDATE')))
  with check ((select private.has_permission('pastors', 'UPDATE')));
create policy staff_page_select on public.staff_page for select to anon, authenticated using (true);
create policy staff_page_update on public.staff_page for update to authenticated
  using ((select private.has_permission('staff', 'UPDATE')))
  with check ((select private.has_permission('staff', 'UPDATE')));
create policy training_page_select on public.training_page for select to anon, authenticated using (true);
create policy training_page_update on public.training_page for update to authenticated
  using ((select private.has_permission('training', 'UPDATE')))
  with check ((select private.has_permission('training', 'UPDATE')));
create policy history_page_select on public.history_page for select to anon, authenticated using (true);
create policy history_page_update on public.history_page for update to authenticated
  using ((select private.has_permission('history', 'UPDATE')))
  with check ((select private.has_permission('history', 'UPDATE')));
create policy site_brand_select on public.site_brand for select to anon, authenticated using (true);
create policy site_brand_update on public.site_brand for update to authenticated
  using ((select private.has_permission('brand', 'UPDATE')))
  with check ((select private.has_permission('brand', 'UPDATE')));

create policy departments_select on public.departments for select to anon, authenticated using (true);
create policy departments_update on public.departments for update to authenticated
  using (private.can_edit_department(slug)) with check (private.can_edit_department(slug));

create policy department_staff_select on public.department_staff for select to anon, authenticated using (true);
create policy department_staff_insert on public.department_staff for insert to authenticated
  with check (private.can_edit_department_id(department_id));
create policy department_staff_update on public.department_staff for update to authenticated
  using (private.can_edit_department_id(department_id)) with check (private.can_edit_department_id(department_id));
create policy department_staff_delete on public.department_staff for delete to authenticated
  using (private.can_edit_department_id(department_id));

create policy worship_services_select on public.worship_services for select to anon, authenticated using (true);
create policy worship_services_insert on public.worship_services for insert to authenticated
  with check (private.can_edit_worship(department));
create policy worship_services_update on public.worship_services for update to authenticated
  using (private.can_edit_worship(department)) with check (private.can_edit_worship(department));
create policy worship_services_delete on public.worship_services for delete to authenticated
  using (private.can_edit_worship(department));

-- 새가족 — 방문자 규칙 없음(읽기 · 넣기 모두 막힌다). 넣기는 서버 전용 키.
create policy newcomers_select on public.newcomers for select to authenticated
  using ((select private.has_permission('newcomers', 'READ')));
create policy newcomers_update on public.newcomers for update to authenticated
  using ((select private.has_permission('newcomers', 'UPDATE')))
  with check ((select private.has_permission('newcomers', 'UPDATE')));
create policy newcomers_delete on public.newcomers for delete to authenticated
  using ((select private.has_permission('newcomers', 'PURGE')));

-- submission_attempts — 규칙 없음(서버 전용 키만).
-- 유튜브 영상 — 누구나 읽기(공개 영상 화면). 쓰기 규칙 없음(서버 전용 키만). youtube_sync 는 규칙 없음(서버 전용 키만).
create policy youtube_videos_select on public.youtube_videos for select to anon, authenticated using (true);

-- 변경 이력 — 읽기는 그 글의 «이력조회». 쓰기는 엑셀 다운로드 기록만(나머지는 트리거).
-- 다운로드 기록은 table_name · action · changes 만 보낼 수 있다(칸 단위 GRANT) — 누가 · 언제는 기본값.
create policy audit_log_select on public.audit_log for select to authenticated
  using (
    private.can_read_history(table_name, row_id, parent_table, parent_id)
  );
create policy audit_log_insert on public.audit_log for insert to authenticated
  with check (
    action = 'EXPORT'
    and table_name = 'newcomers'
    and actor_id = (select auth.uid())
    and row_id is null and parent_table is null
    and (select private.has_permission('newcomers', 'EXPORT'))
  );

-- Storage — 공개 읽기 버킷 하나(media, reference.sql 이 만든다). 방문자 읽기는 공개 주소라 규칙이 필요 없다.
-- 로그인한 사람은 올리기만 한다 — 경로의 묶음에 쓰기 권한이 있을 때만. 덮어쓰기 · 지우기 규칙은 두지 않는다:
-- 올리기 묶음은 글에 붙지 않아(저장은 새 묶음에 같은 경로를 적는다) «등록» 권한으로 열리므로, 열어 두면 «등록»
-- 권한만으로 공개된 글의 그림을 바꾸거나 지울 수 있다. 화면은 덮어쓰지 않고(x-upsert false) 정리는 서버 전용 키가 한다.
create policy media_select on storage.objects for select to authenticated
  using (bucket_id = 'media' and private.can_write_storage_path(name));
create policy media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and private.can_write_storage_path(name));

-- ----------------------------------------------------------------------------
-- 권한(GRANT) — 이 절은 파일 맨 끝에 둔다. Supabase 는 public 의 새 표 · 함수에 anon · authenticated 의
-- 모든 권한을 붙이므로, 먼저 전부 거두고 필요한 것만 준다(RLS 가 마지막 벽이고 이것은 그 앞의 벽이다).
-- ----------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public;
revoke all on all tables in schema private from public, anon, authenticated;

grant usage on schema private to anon, authenticated, service_role;
-- 서버 전용 키로 넣을 때(새가족 접수 · 가져오기)도 id 기본값을 부른다
grant execute on function private.uuid_v7() to service_role;
-- RLS 와 기본값이 부르는 함수
grant execute on function private.uuid_v7() to authenticated;
grant execute on function private.is_full_admin() to authenticated;
grant execute on function private.is_my_group(uuid) to authenticated;
grant execute on function private.has_permission(text, public.permission_action) to authenticated;
grant execute on function private.news_menu(public.news_feed) to authenticated;
grant execute on function private.can_edit_department(public.department_slug) to authenticated;
grant execute on function private.can_edit_department_id(uuid) to authenticated;
grant execute on function private.can_edit_worship(public.department_slug) to authenticated;
grant execute on function private.worship_changed(public.department_slug, jsonb) to authenticated;
grant execute on function private.replace_worship(public.department_slug, jsonb) to authenticated;
grant execute on function private.can_write_list(uuid) to authenticated;
grant execute on function private.can_read_list(uuid) to anon, authenticated;
grant execute on function private.can_write_storage_path(text) to authenticated;
grant execute on function private.file_path_in_list_menu(uuid, text, text) to authenticated;
grant execute on function private.can_read_history(text, uuid, text, uuid) to authenticated;
-- 지우기를 지키는 규칙(guard_*)이 부른다
grant execute on function private.in_use(text, uuid) to authenticated;
-- 예약 작업은 서버 전용 키만
grant execute on function public.my_permissions() to authenticated;
grant execute on function public.can_manage_user(uuid) to authenticated;
grant execute on function public.deletable(text, uuid[]) to authenticated;
grant execute on function public.my_department_limit() to authenticated;
grant execute on function public.actor_names(uuid[]) to authenticated;
grant execute on function public.row_actor_names(text, text) to authenticated;
grant execute on function public.save_user(uuid, timestamptz, text, public.department_slug, boolean, uuid[], uuid[], text, public.notification_kind[]) to authenticated;
grant execute on function public.save_group(uuid, timestamptz, text, text, boolean, text[], text[]) to authenticated;
grant execute on function public.create_group(text, text, text[]) to authenticated;
grant execute on function public.save_department(public.department_slug, timestamptz, text, text, text, text, uuid, jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.save_worship(jsonb, jsonb, public.department_slug) to authenticated;
grant execute on function public.save_resource_videos(uuid, text[]) to authenticated;
grant execute on function public.set_home_hero_default(uuid) to authenticated;
grant execute on function public.reorder_rows(text, uuid[]) to authenticated;
grant execute on function public.save_video_menu(uuid, timestamptz, text, text, text) to authenticated;
grant execute on function public.save_video_categories(uuid, jsonb, jsonb) to authenticated;
grant execute on function private.video_categories_state(uuid) to authenticated;
grant execute on function public.storage_usage() to authenticated;
grant execute on function public.youtube_video_counts(text[]) to authenticated;
grant execute on function public.purge_expired() to service_role;
grant execute on function public.orphan_storage_objects(integer) to service_role;
grant execute on function public.notify_emails(public.notification_kind) to service_role;
grant execute on function public.notify_recipients(public.notification_kind) to authenticated;
grant execute on function public.claim_youtube_sync(text, interval) to service_role;
grant execute on function public.replace_youtube_videos(text, jsonb, jsonb) to service_role;
grant execute on function public.replace_channel_playlists(jsonb) to service_role;

-- 방문자: 공개 화면이 읽는 표만 읽기
grant select on public.menus, public.category_groups, public.categories, public.code_groups, public.codes,
                public.file_lists, public.files,
                public.bulletins, public.news_videos, public.albums, public.resources, public.resource_videos,
                public.home_hero, public.site_brand, public.home_page, public.newcomer_guide, public.church_location,
                public.pastors, public.staff_page, public.training_page, public.history_page, public.departments,
                public.department_staff,
                public.worship_services, public.youtube_videos, public.video_categories, public.video_playlists
  to anon;
-- 유튜브 영상은 로그인한 사람도 같은 공개 사본을 읽는다(관리자 미리보기 · 로그인한 채 보는 공개 화면)
grant select on public.youtube_videos to authenticated;

-- 로그인 사용자: 표마다 필요한 동작만(행은 RLS 가 다시 거른다)
grant select, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.groups to authenticated;
grant select, insert, delete on public.user_groups, public.group_permissions to authenticated;
grant select, update, delete on public.menus to authenticated;
-- 분류를 더할 때 쓰는 칸만(나머지는 기본값 · 지키는 규칙)
grant insert (area, key, parent_id, default_label, path, sort, kind) on public.menus to authenticated;
grant select, insert, update, delete on public.video_categories, public.video_playlists to authenticated;
grant select on public.youtube_channel_playlists to authenticated;
grant select on public.category_groups to authenticated;
grant select, insert, update, delete on public.categories to authenticated;
grant select on public.code_groups to authenticated;
grant select, insert, update, delete on public.codes to authenticated;
grant select, insert, delete on public.file_lists to authenticated;
grant select, insert, update, delete on public.files to authenticated;
grant select, insert, update, delete on public.bulletins, public.news_videos, public.albums, public.resources
  to authenticated;
grant select, insert, delete on public.resource_videos to authenticated;
-- «기본»(is_default)은 칸을 직접 고칠 수 없다 — set_home_hero_default 로만(늘 하나 · 지울 수 없음을 지킨다)
grant select, delete on public.home_hero to authenticated;
grant insert (id, name, show_from, show_until, kind, photo_list_id, youtube_video_id) on public.home_hero to authenticated;
grant update (name, show_from, show_until, kind, photo_list_id, youtube_video_id) on public.home_hero to authenticated;
grant select, update (logo_list_id, favicon_from, favicon_list_id) on public.site_brand to authenticated;
grant select, update (motto_eyebrow, motto_text, motto_accent, motto_verse, strip_list_id)
  on public.home_page to authenticated;
grant select, update (bg_list_id, eyebrow, heading, lead, steps, weeks) on public.newcomer_guide to authenticated;
grant select, update (address, address_detail, phone, phone_hours, fax, email, parking, transit)
  on public.church_location to authenticated;
-- 직분(role)은 바꾸지 못한다(주소 · 화면의 기준)
grant select, update (name, photo_list_id, sign_list_id, salutation, headline, greeting) on public.pastors to authenticated;
grant select, update (photos_list_id, members) on public.staff_page to authenticated;
grant select, update (stages) on public.training_page to authenticated;
grant select, update (photos_list_id, pages) on public.history_page to authenticated;
-- 부서 slug 는 바꾸지 못한다(주소 · 부서 범위의 기준).
grant select, update (ages, tagline, intro, extra, photos_list_id) on public.departments to authenticated;
grant select, insert, update, delete on public.department_staff to authenticated;
grant select, insert, update, delete on public.worship_services to authenticated;
-- 접수 내용(이름 · 연락처 · 동의 기록)은 고치지 못한다 — 처리 칸만.
grant select, delete on public.newcomers to authenticated;
grant update (status, note, handled_by, handled_at) on public.newcomers to authenticated;
grant select on public.audit_log to authenticated;
grant insert (table_name, action, changes) on public.audit_log to authenticated;
grant usage on sequence public.albums_slug_seq, public.resources_slug_seq to authenticated;
