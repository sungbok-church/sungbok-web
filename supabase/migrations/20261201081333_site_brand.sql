SET local check_function_bodies = off;

DROP VIEW "private"."orphan_file_lists";

DROP VIEW "private"."file_list_owners";

CREATE TABLE "public"."site_brand" (
  "singleton"       boolean                  NOT NULL DEFAULT true,
  "logo_list_id"    uuid,
  "show_name"       boolean                  NOT NULL DEFAULT true,
  "favicon_from"    text                     NOT NULL DEFAULT 'OWN'::text,
  "favicon_list_id" uuid,
  "created_at"      timestamp with time zone NOT NULL DEFAULT now(),
  "created_by"      uuid,
  "updated_at"      timestamp with time zone NOT NULL DEFAULT now(),
  "updated_by"      uuid,
  CONSTRAINT "site_brand_favicon_from_check" CHECK ((favicon_from = ANY (ARRAY['LOGO'::text, 'OWN'::text]))),
  CONSTRAINT "site_brand_favicon_list_id_key" UNIQUE (favicon_list_id),
  CONSTRAINT "site_brand_logo_list_id_key" UNIQUE (logo_list_id),
  CONSTRAINT "site_brand_singleton_check" CHECK (singleton),
  CONSTRAINT "site_brand_singleton_key" UNIQUE (singleton),
  "id"              uuid                     NOT NULL DEFAULT private.uuid_v7(),
  CONSTRAINT "site_brand_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."site_brand"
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
    when 'departments'       then 'departments'
    when 'department_staff'  then 'departments'
    when 'worship_services'  then 'worship'
    when 'newcomers'         then 'newcomers'
    when 'profiles'          then 'users'
    when 'user_groups'       then 'users'
    when 'groups'            then 'groups'
    when 'group_permissions' then 'groups'
    when 'menus'             then 'menus'
    when 'categories'        then 'categories'
    when 'codes'             then 'codes'
  end;
  return menu is not null and private.has_permission(menu, 'HISTORY');
end
$function$;

ALTER TABLE "public"."site_brand"
  ADD CONSTRAINT "site_brand_favicon_list_id_fkey" FOREIGN KEY (favicon_list_id) REFERENCES public.file_lists(id);

ALTER TABLE "public"."site_brand"
  ADD CONSTRAINT "site_brand_logo_list_id_fkey" FOREIGN KEY (logo_list_id) REFERENCES public.file_lists(id);

CREATE TRIGGER audit
  AFTER INSERT OR DELETE OR UPDATE ON public.site_brand
  FOR EACH ROW
  EXECUTE FUNCTION private.audit_row();

CREATE TRIGGER guard_lists
  BEFORE INSERT OR UPDATE ON public.site_brand
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_list_menu('brand', 'logo_list_id', 'favicon_list_id');

CREATE TRIGGER stamp
  BEFORE INSERT OR UPDATE ON public.site_brand
  FOR EACH ROW
  EXECUTE FUNCTION private.stamp();

CREATE POLICY "site_brand_select" ON "public"."site_brand"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

CREATE POLICY "site_brand_update" ON "public"."site_brand"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.has_permission('brand'::text, 'UPDATE'::public.permission_action) AS has_permission))
  WITH CHECK (( SELECT private.has_permission('brand'::text, 'UPDATE'::public.permission_action) AS has_permission));

REVOKE ALL ON TABLE "public"."site_brand" FROM "anon";

GRANT SELECT ON TABLE "public"."site_brand" TO "anon";

REVOKE ALL ON TABLE "public"."site_brand" FROM "authenticated";

REVOKE ALL ("favicon_from") ON TABLE "public"."site_brand" FROM "authenticated";

GRANT UPDATE ("favicon_from") ON TABLE "public"."site_brand" TO "authenticated";

REVOKE ALL ("favicon_list_id") ON TABLE "public"."site_brand" FROM "authenticated";

GRANT UPDATE ("favicon_list_id") ON TABLE "public"."site_brand" TO "authenticated";

REVOKE ALL ("logo_list_id") ON TABLE "public"."site_brand" FROM "authenticated";

GRANT UPDATE ("logo_list_id") ON TABLE "public"."site_brand" TO "authenticated";

REVOKE ALL ("show_name") ON TABLE "public"."site_brand" FROM "authenticated";

GRANT UPDATE ("show_name") ON TABLE "public"."site_brand" TO "authenticated";

GRANT SELECT ON TABLE "public"."site_brand" TO "authenticated";

REVOKE ALL ON TABLE "public"."site_brand" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."site_brand" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."site_brand" TO "service_role";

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
    true AS is_public,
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
