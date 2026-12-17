SET local check_function_bodies = off;

DROP VIEW "private"."orphan_file_lists";

DROP VIEW "private"."file_list_owners";

CREATE TABLE "public"."history_page" (
  "singleton"      boolean                  NOT NULL DEFAULT true,
  "photos_list_id" uuid,
  "pages"          jsonb                    NOT NULL,
  "created_at"     timestamp with time zone NOT NULL DEFAULT now(),
  "created_by"     uuid,
  "updated_at"     timestamp with time zone NOT NULL DEFAULT now(),
  "updated_by"     uuid,
  CONSTRAINT "history_page_pages_check"
    CHECK (((jsonb_typeof(pages) = 'array'::text) AND ((jsonb_array_length(pages) >= 1) AND (jsonb_array_length(pages) <= 12)) AND (octet_length((pages)::text) <= 1000000))),
  CONSTRAINT "history_page_photos_list_id_key" UNIQUE (photos_list_id),
  CONSTRAINT "history_page_singleton_check" CHECK (singleton),
  CONSTRAINT "history_page_singleton_key" UNIQUE (singleton),
  "id"             uuid                     NOT NULL DEFAULT private.uuid_v7(),
  CONSTRAINT "history_page_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."history_page"
  ENABLE ROW LEVEL SECURITY;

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
$function$;

CREATE OR REPLACE FUNCTION public.row_actor_names (
  p_table text,
  p_key   text DEFAULT NULL::text
)
  RETURNS TABLE (
    id   uuid,
    name text
  )
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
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
$function$;

ALTER TABLE "public"."history_page"
  ADD CONSTRAINT "history_page_photos_list_id_fkey" FOREIGN KEY (photos_list_id) REFERENCES public.file_lists(id);

CREATE TRIGGER audit
  AFTER INSERT OR DELETE OR UPDATE ON public.history_page
  FOR EACH ROW
  EXECUTE FUNCTION private.audit_row();

CREATE TRIGGER guard_lists
  BEFORE INSERT OR UPDATE ON public.history_page
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_list_menu('history', 'photos_list_id');

CREATE TRIGGER stamp
  BEFORE INSERT OR UPDATE ON public.history_page
  FOR EACH ROW
  EXECUTE FUNCTION private.stamp();

CREATE POLICY "history_page_select" ON "public"."history_page"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

CREATE POLICY "history_page_update" ON "public"."history_page"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.has_permission('history'::text, 'UPDATE'::public.permission_action) AS has_permission))
  WITH CHECK (( SELECT private.has_permission('history'::text, 'UPDATE'::public.permission_action) AS has_permission));

REVOKE ALL ON TABLE "public"."history_page" FROM "anon";

GRANT SELECT ON TABLE "public"."history_page" TO "anon";

REVOKE ALL ON TABLE "public"."history_page" FROM "authenticated";

REVOKE ALL ("pages") ON TABLE "public"."history_page" FROM "authenticated";

GRANT UPDATE ("pages") ON TABLE "public"."history_page" TO "authenticated";

REVOKE ALL ("photos_list_id") ON TABLE "public"."history_page" FROM "authenticated";

GRANT UPDATE ("photos_list_id") ON TABLE "public"."history_page" TO "authenticated";

GRANT SELECT ON TABLE "public"."history_page" TO "authenticated";

REVOKE ALL ON TABLE "public"."history_page" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."history_page" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."history_page" TO "service_role";

CREATE VIEW "private"."file_list_owners" AS  SELECT bulletins.pages_list_id AS list_id,
    'bulletins'::text AS owner_table,
    bulletins.id AS owner_id,
    ((bulletins.status = 'PUBLISHED'::public.content_status) AND (bulletins.deleted_at IS NULL)) AS is_public,
    NULL::public.department_slug AS department,
        CASE
            WHEN ((bulletins.status = 'DRAFT'::public.content_status) AND (bulletins.deleted_at IS NULL)) THEN bulletins.created_by
            ELSE NULL::uuid
        END AS own_draft_by
   FROM public.bulletins
UNION ALL
 SELECT albums.images_list_id AS list_id,
    'albums'::text AS owner_table,
    albums.id AS owner_id,
    ((albums.status = 'PUBLISHED'::public.content_status) AND (albums.deleted_at IS NULL)) AS is_public,
    NULL::public.department_slug AS department,
        CASE
            WHEN ((albums.status = 'DRAFT'::public.content_status) AND (albums.deleted_at IS NULL)) THEN albums.created_by
            ELSE NULL::uuid
        END AS own_draft_by
   FROM public.albums
UNION ALL
 SELECT resources.file_list_id AS list_id,
    'resources'::text AS owner_table,
    resources.id AS owner_id,
    ((resources.status = 'PUBLISHED'::public.content_status) AND (resources.deleted_at IS NULL)) AS is_public,
    NULL::public.department_slug AS department,
        CASE
            WHEN ((resources.status = 'DRAFT'::public.content_status) AND (resources.deleted_at IS NULL)) THEN resources.created_by
            ELSE NULL::uuid
        END AS own_draft_by
   FROM public.resources
  WHERE (resources.file_list_id IS NOT NULL)
UNION ALL
 SELECT resources.pages_list_id AS list_id,
    'resources'::text AS owner_table,
    resources.id AS owner_id,
    ((resources.status = 'PUBLISHED'::public.content_status) AND (resources.deleted_at IS NULL)) AS is_public,
    NULL::public.department_slug AS department,
        CASE
            WHEN ((resources.status = 'DRAFT'::public.content_status) AND (resources.deleted_at IS NULL)) THEN resources.created_by
            ELSE NULL::uuid
        END AS own_draft_by
   FROM public.resources
UNION ALL
 SELECT home_hero.photo_list_id AS list_id,
    'home_hero'::text AS owner_table,
    home_hero.id AS owner_id,
    (home_hero.is_default OR (home_hero.show_from IS NOT NULL)) AS is_public,
    NULL::public.department_slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.home_hero
UNION ALL
 SELECT site_brand.logo_list_id AS list_id,
    'site_brand'::text AS owner_table,
    site_brand.id AS owner_id,
    true AS is_public,
    NULL::public.department_slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.site_brand
  WHERE (site_brand.logo_list_id IS NOT NULL)
UNION ALL
 SELECT site_brand.favicon_list_id AS list_id,
    'site_brand'::text AS owner_table,
    site_brand.id AS owner_id,
    true AS is_public,
    NULL::public.department_slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.site_brand
  WHERE (site_brand.favicon_list_id IS NOT NULL)
UNION ALL
 SELECT home_page.strip_list_id AS list_id,
    'home_page'::text AS owner_table,
    home_page.id AS owner_id,
    true AS is_public,
    NULL::public.department_slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.home_page
  WHERE (home_page.strip_list_id IS NOT NULL)
UNION ALL
 SELECT newcomer_guide.bg_list_id AS list_id,
    'newcomer_guide'::text AS owner_table,
    newcomer_guide.id AS owner_id,
    true AS is_public,
    NULL::public.department_slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.newcomer_guide
  WHERE (newcomer_guide.bg_list_id IS NOT NULL)
UNION ALL
 SELECT pastors.photo_list_id AS list_id,
    'pastors'::text AS owner_table,
    pastors.id AS owner_id,
    true AS is_public,
    NULL::public.department_slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.pastors
  WHERE (pastors.photo_list_id IS NOT NULL)
UNION ALL
 SELECT pastors.sign_list_id AS list_id,
    'pastors'::text AS owner_table,
    pastors.id AS owner_id,
    true AS is_public,
    NULL::public.department_slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.pastors
  WHERE (pastors.sign_list_id IS NOT NULL)
UNION ALL
 SELECT staff_page.photos_list_id AS list_id,
    'staff_page'::text AS owner_table,
    staff_page.id AS owner_id,
    true AS is_public,
    NULL::public.department_slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.staff_page
  WHERE (staff_page.photos_list_id IS NOT NULL)
UNION ALL
 SELECT history_page.photos_list_id AS list_id,
    'history_page'::text AS owner_table,
    history_page.id AS owner_id,
    true AS is_public,
    NULL::public.department_slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.history_page
  WHERE (history_page.photos_list_id IS NOT NULL)
UNION ALL
 SELECT departments.photos_list_id AS list_id,
    'departments'::text AS owner_table,
    departments.id AS owner_id,
    true AS is_public,
    departments.slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.departments
UNION ALL
 SELECT department_staff.photo_list_id AS list_id,
    'department_staff'::text AS owner_table,
    department_staff.id AS owner_id,
    true AS is_public,
    departments.slug AS department,
    NULL::uuid AS own_draft_by
   FROM (public.department_staff
     JOIN public.departments ON ((departments.id = department_staff.department_id)))
  WHERE (department_staff.photo_list_id IS NOT NULL);

CREATE VIEW "private"."orphan_file_lists" AS  SELECT id,
    menu_id,
    created_at
   FROM public.file_lists l
  WHERE ((created_at < (now() - '8 days'::interval)) AND (NOT (EXISTS ( SELECT 1
           FROM private.file_list_owners o
          WHERE (o.list_id = l.id)))));
