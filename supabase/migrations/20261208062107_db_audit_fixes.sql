SET local check_function_bodies = off;

ALTER TABLE "public"."categories"
  DROP CONSTRAINT "categories_label_check";

ALTER TABLE "public"."codes"
  DROP CONSTRAINT "codes_label_check";

ALTER TABLE "public"."department_staff"
  DROP CONSTRAINT "department_staff_name_check";

ALTER TABLE "public"."departments"
  DROP CONSTRAINT "departments_ages_check";

ALTER TABLE "public"."departments"
  DROP CONSTRAINT "departments_intro_check";

ALTER TABLE "public"."departments"
  DROP CONSTRAINT "departments_tagline_check";

ALTER TABLE "public"."groups"
  DROP CONSTRAINT "groups_name_check";

ALTER TABLE "public"."home_hero"
  DROP CONSTRAINT "home_hero_check1";

ALTER TABLE "public"."home_hero"
  DROP CONSTRAINT "home_hero_check2";

ALTER TABLE "public"."home_hero"
  DROP CONSTRAINT "home_hero_check3";

ALTER TABLE "public"."home_hero"
  DROP CONSTRAINT "home_hero_check4";

ALTER TABLE "public"."home_hero"
  DROP CONSTRAINT "home_hero_youth_channel_href_check";

ALTER TABLE "public"."home_hero"
  DROP CONSTRAINT "home_hero_youth_channel_label_check";

ALTER TABLE "public"."home_hero"
  DROP CONSTRAINT "home_hero_youth_eyebrow_check";

ALTER TABLE "public"."home_hero"
  DROP CONSTRAINT "home_hero_youth_title_check";

ALTER TABLE "public"."home_hero"
  DROP CONSTRAINT "home_hero_youth_video_id_check";

ALTER TABLE "public"."profiles"
  DROP CONSTRAINT "profiles_name_check";

ALTER TABLE "public"."training_page"
  DROP CONSTRAINT "training_page_stages_check";

DROP FUNCTION "public"."replace_youtube_videos"(text, jsonb);

ALTER TABLE "public"."home_hero"
  DROP COLUMN "youth_channel_href";

ALTER TABLE "public"."home_hero"
  DROP COLUMN "youth_channel_label";

ALTER TABLE "public"."home_hero"
  DROP COLUMN "youth_eyebrow";

ALTER TABLE "public"."home_hero"
  DROP COLUMN "youth_title";

ALTER TABLE "public"."home_hero"
  DROP COLUMN "youth_video_id";

CREATE TYPE "public"."favicon_source" AS ENUM (
  'LOGO',
  'OWN'
);

CREATE TYPE "public"."pastor_role" AS ENUM (
  'LEAD',
  'EMERITUS'
);

CREATE OR REPLACE FUNCTION private.guard_menus()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION private.in_use (
  p_table text,
  p_id    uuid
)
  RETURNS boolean
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.my_permissions()
  RETURNS TABLE (
    menu_key text,
    action   public.permission_action
  )
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.orphan_storage_objects (
  p_limit integer DEFAULT 1000
)
  RETURNS SETOF text
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.purge_expired()
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.save_resource_videos (
  p_resource  uuid,
  p_video_ids text[]
)
  RETURNS void
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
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
$function$;

REVOKE ALL ON FUNCTION "public"."save_resource_videos"(uuid, text[]) FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.set_home_hero_default (
  p_id uuid
)
  RETURNS boolean
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.youtube_video_counts (
  p_pages text[]
)
  RETURNS TABLE (
    page   text,
    videos bigint
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  select v.page, count(*) from public.youtube_videos v where v.page = any (p_pages) group by v.page
$function$;

REVOKE ALL ON FUNCTION "public"."youtube_video_counts"(text[]) FROM PUBLIC, "anon";

ALTER TABLE "public"."categories"
  ADD CONSTRAINT "categories_label_check" CHECK (((char_length(btrim(label)) >= 1) AND (char_length(btrim(label)) <= 50)));

ALTER TABLE "public"."codes"
  ADD CONSTRAINT "codes_label_check" CHECK (((char_length(btrim(label)) >= 1) AND (char_length(btrim(label)) <= 50)));

ALTER TABLE "public"."department_staff"
  ADD CONSTRAINT "department_staff_name_check" CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 50)));

ALTER TABLE "public"."departments"
  ADD CONSTRAINT "departments_ages_check" CHECK (((char_length(btrim(ages)) >= 1) AND (char_length(btrim(ages)) <= 50)));

ALTER TABLE "public"."departments"
  ADD CONSTRAINT "departments_intro_check" CHECK (((char_length(btrim(intro)) >= 1) AND (char_length(btrim(intro)) <= 3000)));

ALTER TABLE "public"."departments"
  ADD CONSTRAINT "departments_tagline_check" CHECK (((char_length(btrim(tagline)) >= 1) AND (char_length(btrim(tagline)) <= 100)));

ALTER TABLE "public"."groups"
  ADD CONSTRAINT "groups_name_check" CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 50)));

ALTER TABLE "public"."home_hero"
  ADD CONSTRAINT "home_hero_check1" CHECK (((show_from IS NULL) = (show_until IS NULL)));

ALTER TABLE "public"."home_hero"
  ADD CONSTRAINT "home_hero_check2" CHECK (((show_from IS NULL) OR (show_from <= show_until)));

ALTER TABLE "public"."home_hero"
  ADD CONSTRAINT "home_hero_check3" CHECK ((NOT (is_default AND (show_from IS NOT NULL))));

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_name_check" CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 50)));

ALTER TABLE "public"."training_page"
  ADD CONSTRAINT "training_page_stages_check"
    CHECK (((jsonb_typeof(stages) = 'array'::text) AND ((jsonb_array_length(stages) >= 1) AND (jsonb_array_length(stages) <= 6)) AND (octet_length((stages)::text) <= 100000)));

CREATE INDEX audit_log_actor_idx ON public.audit_log USING btree (actor_id)
  WHERE (actor_id IS NOT NULL);

CREATE INDEX audit_log_table_idx ON public.audit_log USING btree (table_name, id DESC);

GRANT EXECUTE ON FUNCTION "public"."save_resource_videos"(uuid, text[]) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."save_resource_videos"(uuid, text[]) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."save_resource_videos"(uuid, text[]) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."save_resource_videos"(uuid, text[]) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."youtube_video_counts"(text[]) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."youtube_video_counts"(text[]) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."youtube_video_counts"(text[]) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."youtube_video_counts"(text[]) TO "service_role";
