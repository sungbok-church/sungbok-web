SET local check_function_bodies = off;

DROP TRIGGER "guard" ON "public"."menus";

CREATE TABLE "public"."video_categories" (
  "menu_id"    uuid                     NOT NULL,
  "name"       text                     NOT NULL,
  "sort"       integer                  NOT NULL DEFAULT 0,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "created_by" uuid,
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_by" uuid,
  CONSTRAINT "video_categories_menu_id_name_key" UNIQUE (menu_id, name) DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT "video_categories_name_check" CHECK ((((char_length(name) >= 1) AND (char_length(name) <= 20)) AND (name = btrim(name)))),
  "id"         uuid                     NOT NULL DEFAULT private.uuid_v7(),
  CONSTRAINT "video_categories_id_menu_id_key" UNIQUE (id, menu_id),
  CONSTRAINT "video_categories_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."video_categories"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."video_playlists" (
  "menu_id"     uuid                     NOT NULL,
  "category_id" uuid                     NOT NULL,
  "playlist_id" text                     NOT NULL,
  "sort"        integer                  NOT NULL DEFAULT 0,
  "created_at"  timestamp with time zone NOT NULL DEFAULT now(),
  "created_by"  uuid,
  "updated_at"  timestamp with time zone NOT NULL DEFAULT now(),
  "updated_by"  uuid,
  CONSTRAINT "video_playlists_category_id_playlist_id_key" UNIQUE (category_id, playlist_id),
  CONSTRAINT "video_playlists_playlist_id_check" CHECK ((playlist_id ~ '^[A-Za-z0-9_-]{10,64}$'::text)),
  "id"          uuid                     NOT NULL DEFAULT private.uuid_v7(),
  CONSTRAINT "video_playlists_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."video_playlists"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."youtube_channel_playlists" (
  "playlist_id" text                     NOT NULL,
  "title"       text                     NOT NULL,
  "item_count"  integer                  NOT NULL DEFAULT 0,
  "thumbnail"   text,
  "position"    integer                  NOT NULL,
  "synced_at"   timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "youtube_channel_playlists_pkey" PRIMARY KEY (playlist_id),
  CONSTRAINT "youtube_channel_playlists_playlist_id_check" CHECK ((playlist_id ~ '^[A-Za-z0-9_-]{10,64}$'::text))
);

ALTER TABLE "public"."youtube_channel_playlists"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."youtube_channel_playlists" FROM "anon";

ALTER TABLE "public"."youtube_sync"
  ADD COLUMN "item_counts" jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE "public"."youtube_videos"
  ADD COLUMN "playlist_ids" text[] NOT NULL DEFAULT '{}'::text[];

CREATE TYPE "public"."site_page_kind" AS ENUM (
  'BUILTIN',
  'VIDEO'
);

ALTER TABLE "public"."menus"
  ADD COLUMN "kind" public.site_page_kind NOT NULL DEFAULT 'BUILTIN'::public.site_page_kind;

ALTER TABLE "public"."menus"
  ADD COLUMN "child_kinds" public.site_page_kind[] NOT NULL DEFAULT '{}'::public.site_page_kind[];

CREATE OR REPLACE FUNCTION private.can_read_history (
  p_table        text,
  p_row_id       uuid,
  p_parent_table text,
  p_parent_id    uuid
)
  RETURNS boolean
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION private.forget_video_menu()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
begin
  if old.kind = 'VIDEO' then
    delete from public.youtube_videos where page = split_part(old.path, '/', 3);
    delete from public.youtube_sync where page = split_part(old.path, '/', 3);
  end if;
  return null;
end
$function$;

CREATE OR REPLACE FUNCTION private.guard_menus()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  parent record;
  slug text;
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
  return new;
end
$function$;

CREATE OR REPLACE FUNCTION private.video_categories_state (
  p_menu uuid
)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', c.id,
           'name', c.name,
           'playlists', coalesce((select jsonb_agg(p.playlist_id order by p.sort, p.playlist_id)
                                    from public.video_playlists p where p.category_id = c.id), '[]'::jsonb)
         ) order by c.sort, c.id), '[]'::jsonb)
    from public.video_categories c
   where c.menu_id = p_menu
$function$;

CREATE OR REPLACE FUNCTION public.replace_channel_playlists (
  p_rows jsonb
)
  RETURNS integer
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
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
$function$;

REVOKE ALL ON FUNCTION "public"."replace_channel_playlists"(jsonb) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.replace_youtube_videos (
  p_page text,
  p_rows jsonb
)
  RETURNS integer
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
  return public.replace_youtube_videos(p_page, p_rows, '{}'::jsonb);
end
$function$;

CREATE OR REPLACE FUNCTION public.replace_youtube_videos (
  p_page   text,
  p_rows   jsonb,
  p_counts jsonb
)
  RETURNS integer
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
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
$function$;

REVOKE ALL ON FUNCTION "public"."replace_youtube_videos"(text, jsonb, jsonb) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.save_video_categories (
  p_menu       uuid,
  p_seen       jsonb,
  p_categories jsonb
)
  RETURNS boolean
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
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
$function$;

REVOKE ALL ON FUNCTION "public"."save_video_categories"(uuid, jsonb, jsonb) FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.save_video_menu (
  p_id     uuid,
  p_seen   timestamp with time zone,
  p_parent text,
  p_slug   text,
  p_label  text
)
  RETURNS uuid
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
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
$function$;

REVOKE ALL ON FUNCTION "public"."save_video_menu"(uuid, timestamp WITH time zone, text, text, text) FROM PUBLIC, "anon";

ALTER TABLE "public"."menus"
  ADD CONSTRAINT "menus_check4" CHECK (((kind = 'BUILTIN'::public.site_page_kind) OR (char_length(default_label) <= 20)));

ALTER TABLE "public"."menus"
  ADD CONSTRAINT "menus_check5" CHECK (((kind = 'BUILTIN'::public.site_page_kind) OR ((area = 'SITE'::public.menu_area) AND (parent_id IS NOT NULL))));

ALTER TABLE "public"."menus"
  ADD CONSTRAINT "menus_check6" CHECK (((area = 'SITE'::public.menu_area) OR (cardinality(child_kinds) = 0)));

ALTER TABLE "public"."video_categories"
  ADD CONSTRAINT "video_categories_menu_id_fkey" FOREIGN KEY (menu_id) REFERENCES public.menus(id) ON DELETE CASCADE;

CREATE INDEX video_categories_menu_idx ON public.video_categories USING btree (menu_id, sort);

CREATE INDEX video_playlists_category_idx ON public.video_playlists USING btree (category_id, menu_id);

CREATE INDEX video_playlists_menu_idx ON public.video_playlists USING btree (menu_id);

CREATE TRIGGER forget_video_menu
  AFTER DELETE ON public.menus
  FOR EACH ROW
  EXECUTE FUNCTION private.forget_video_menu();

CREATE TRIGGER guard
  BEFORE INSERT OR DELETE OR UPDATE ON public.menus
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_menus();

CREATE TRIGGER audit
  AFTER INSERT OR DELETE OR UPDATE ON public.video_categories
  FOR EACH ROW
  EXECUTE FUNCTION private.audit_row('menu_id', 'menus');

CREATE TRIGGER stamp
  BEFORE INSERT OR UPDATE ON public.video_categories
  FOR EACH ROW
  EXECUTE FUNCTION private.stamp();

CREATE TRIGGER audit
  AFTER INSERT OR DELETE OR UPDATE ON public.video_playlists
  FOR EACH ROW
  EXECUTE FUNCTION private.audit_row('menu_id', 'menus');

CREATE TRIGGER stamp
  BEFORE INSERT OR UPDATE ON public.video_playlists
  FOR EACH ROW
  EXECUTE FUNCTION private.stamp();

CREATE POLICY "menus_delete" ON "public"."menus"
  FOR DELETE
  TO "authenticated"
  USING ((( SELECT private.has_permission('menus'::text, 'UPDATE'::public.permission_action) AS has_permission) AND (kind <> 'BUILTIN'::public.site_page_kind) AND (NOT is_locked)));

CREATE POLICY "menus_insert" ON "public"."menus"
  FOR INSERT
  TO "authenticated"
  WITH
    CHECK
    ((( SELECT private.has_permission('menus'::text, 'UPDATE'::public.permission_action) AS has_permission) AND (area = 'SITE'::public.menu_area) AND (kind <>
    'BUILTIN'::public.site_page_kind)));

CREATE POLICY "video_categories_delete" ON "public"."video_categories"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.has_permission('worship-videos'::text, 'UPDATE'::public.permission_action) AS has_permission));

CREATE POLICY "video_categories_insert" ON "public"."video_categories"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (( SELECT private.has_permission('worship-videos'::text, 'UPDATE'::public.permission_action) AS has_permission));

CREATE POLICY "video_categories_select" ON "public"."video_categories"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

CREATE POLICY "video_categories_update" ON "public"."video_categories"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.has_permission('worship-videos'::text, 'UPDATE'::public.permission_action) AS has_permission))
  WITH CHECK (( SELECT private.has_permission('worship-videos'::text, 'UPDATE'::public.permission_action) AS has_permission));

CREATE POLICY "video_playlists_delete" ON "public"."video_playlists"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.has_permission('worship-videos'::text, 'UPDATE'::public.permission_action) AS has_permission));

CREATE POLICY "video_playlists_insert" ON "public"."video_playlists"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (( SELECT private.has_permission('worship-videos'::text, 'UPDATE'::public.permission_action) AS has_permission));

CREATE POLICY "video_playlists_select" ON "public"."video_playlists"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

CREATE POLICY "video_playlists_update" ON "public"."video_playlists"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.has_permission('worship-videos'::text, 'UPDATE'::public.permission_action) AS has_permission))
  WITH CHECK (( SELECT private.has_permission('worship-videos'::text, 'UPDATE'::public.permission_action) AS has_permission));

CREATE POLICY "youtube_channel_playlists_select" ON "public"."youtube_channel_playlists"
  FOR SELECT
  TO "authenticated"
  USING (( SELECT private.has_permission('worship-videos'::text, 'READ'::public.permission_action) AS has_permission));

REVOKE ALL ON FUNCTION "private"."forget_video_menu"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "private"."video_categories_state"(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."video_categories_state"(uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."replace_channel_playlists"(jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."replace_channel_playlists"(jsonb) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."replace_channel_playlists"(jsonb) TO "service_role";

REVOKE ALL ON FUNCTION "public"."replace_youtube_videos"(text, jsonb, jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."replace_youtube_videos"(text, jsonb, jsonb) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."replace_youtube_videos"(text, jsonb, jsonb) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."save_video_categories"(uuid, jsonb, jsonb) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."save_video_categories"(uuid, jsonb, jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."save_video_categories"(uuid, jsonb, jsonb) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."save_video_categories"(uuid, jsonb, jsonb) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."save_video_menu"(uuid, timestamp WITH time zone, text, text, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."save_video_menu"(uuid, timestamp WITH time zone, text, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."save_video_menu"(uuid, timestamp WITH time zone, text, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."save_video_menu"(uuid, timestamp WITH time zone, text, text, text) TO "service_role";

REVOKE ALL ON TABLE "public"."menus" FROM "authenticated";

REVOKE ALL ("area") ON TABLE "public"."menus" FROM "authenticated";

GRANT INSERT ("area") ON TABLE "public"."menus" TO "authenticated";

REVOKE ALL ("default_label") ON TABLE "public"."menus" FROM "authenticated";

GRANT INSERT ("default_label") ON TABLE "public"."menus" TO "authenticated";

REVOKE ALL ("key") ON TABLE "public"."menus" FROM "authenticated";

GRANT INSERT ("key") ON TABLE "public"."menus" TO "authenticated";

REVOKE ALL ("kind") ON TABLE "public"."menus" FROM "authenticated";

GRANT INSERT ("kind") ON TABLE "public"."menus" TO "authenticated";

REVOKE ALL ("parent_id") ON TABLE "public"."menus" FROM "authenticated";

GRANT INSERT ("parent_id") ON TABLE "public"."menus" TO "authenticated";

REVOKE ALL ("path") ON TABLE "public"."menus" FROM "authenticated";

GRANT INSERT ("path") ON TABLE "public"."menus" TO "authenticated";

REVOKE ALL ("sort") ON TABLE "public"."menus" FROM "authenticated";

GRANT INSERT ("sort") ON TABLE "public"."menus" TO "authenticated";

GRANT DELETE, SELECT, UPDATE ON TABLE "public"."menus" TO "authenticated";

REVOKE ALL ON TABLE "public"."video_categories" FROM "anon";

GRANT SELECT ON TABLE "public"."video_categories" TO "anon";

REVOKE ALL ON TABLE "public"."video_categories" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."video_categories" TO "authenticated";

REVOKE ALL ON TABLE "public"."video_categories" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."video_categories" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."video_categories" TO "service_role";

REVOKE ALL ON TABLE "public"."video_playlists" FROM "anon";

GRANT SELECT ON TABLE "public"."video_playlists" TO "anon";

REVOKE ALL ON TABLE "public"."video_playlists" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."video_playlists" TO "authenticated";

REVOKE ALL ON TABLE "public"."video_playlists" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."video_playlists" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."video_playlists" TO "service_role";

REVOKE ALL ON TABLE "public"."youtube_channel_playlists" FROM "authenticated";

GRANT SELECT ON TABLE "public"."youtube_channel_playlists" TO "authenticated";

REVOKE ALL ON TABLE "public"."youtube_channel_playlists" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."youtube_channel_playlists" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."youtube_channel_playlists" TO "service_role";

ALTER TABLE "public"."video_playlists"
  ADD CONSTRAINT "video_playlists_category_id_menu_id_fkey" FOREIGN KEY (category_id, menu_id) REFERENCES public.video_categories(id, menu_id) ON DELETE CASCADE;
