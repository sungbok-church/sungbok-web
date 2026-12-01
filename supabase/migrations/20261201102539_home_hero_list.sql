SET local check_function_bodies = off;

DROP POLICY "home_hero_select" ON "public"."home_hero";

DROP VIEW "private"."orphan_file_lists";

DROP VIEW "private"."file_list_owners";

ALTER TABLE "public"."home_hero"
  DROP CONSTRAINT "home_hero_singleton_check";

ALTER TABLE "public"."home_hero"
  DROP CONSTRAINT "home_hero_singleton_key";

ALTER TABLE "public"."home_hero"
  DROP COLUMN "singleton";

ALTER TABLE "public"."home_hero"
  ADD COLUMN "name" text NOT NULL DEFAULT '기본'::text;

ALTER TABLE "public"."home_hero"
  ADD COLUMN "is_default" boolean NOT NULL DEFAULT false;

ALTER TABLE "public"."home_hero"
  ADD COLUMN "show_from" date;

ALTER TABLE "public"."home_hero"
  ADD COLUMN "show_until" date;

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
  update public.home_hero n
     set youth_video_id = o.youth_video_id, youth_eyebrow = o.youth_eyebrow, youth_title = o.youth_title,
         youth_channel_label = o.youth_channel_label, youth_channel_href = o.youth_channel_href
    from public.home_hero o
   where n.id = p_id and o.is_default and o.id <> p_id;
  update public.home_hero set is_default = false where is_default and id <> p_id;
  update public.home_hero set is_default = true, show_from = null, show_until = null where id = p_id;
  return true;
end
$function$;

REVOKE ALL ON FUNCTION "public"."set_home_hero_default"(uuid) FROM PUBLIC, "anon";

ALTER TABLE "public"."home_hero"
  ADD CONSTRAINT "home_hero_check2" CHECK (((show_from IS NULL) = (show_until IS NULL)));

ALTER TABLE "public"."home_hero"
  ADD CONSTRAINT "home_hero_check3" CHECK (((show_from IS NULL) OR (show_from <= show_until)));

ALTER TABLE "public"."home_hero"
  ADD CONSTRAINT "home_hero_check4" CHECK ((NOT (is_default AND (show_from IS NOT NULL))));

ALTER TABLE "public"."home_hero"
  ADD CONSTRAINT "home_hero_name_check" CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 40)));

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

CREATE UNIQUE INDEX home_hero_default_key ON public.home_hero USING btree (is_default)
  WHERE is_default;

CREATE POLICY "home_hero_delete" ON "public"."home_hero"
  FOR DELETE
  TO "authenticated"
  USING ((( SELECT private.has_permission('home-hero'::text, 'DELETE'::public.permission_action) AS has_permission) AND (NOT is_default)));

CREATE POLICY "home_hero_insert" ON "public"."home_hero"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((( SELECT private.has_permission('home-hero'::text, 'CREATE'::public.permission_action) AS has_permission) AND (NOT is_default)));

CREATE POLICY "home_hero_select_admin" ON "public"."home_hero"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "home_hero_select" ON "public"."home_hero"
  FOR SELECT
  TO "anon"
  USING ((is_default OR (show_from IS NOT NULL)));

GRANT EXECUTE ON FUNCTION "public"."set_home_hero_default"(uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."set_home_hero_default"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."set_home_hero_default"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."set_home_hero_default"(uuid) TO "service_role";

REVOKE ALL ON TABLE "public"."home_hero" FROM "authenticated";

REVOKE ALL ("id") ON TABLE "public"."home_hero" FROM "authenticated";

GRANT INSERT ("id") ON TABLE "public"."home_hero" TO "authenticated";

REVOKE ALL ("kind") ON TABLE "public"."home_hero" FROM "authenticated";

GRANT INSERT ("kind"), UPDATE ("kind") ON TABLE "public"."home_hero" TO "authenticated";

REVOKE ALL ("name") ON TABLE "public"."home_hero" FROM "authenticated";

GRANT INSERT ("name"), UPDATE ("name") ON TABLE "public"."home_hero" TO "authenticated";

REVOKE ALL ("photo_list_id") ON TABLE "public"."home_hero" FROM "authenticated";

GRANT INSERT ("photo_list_id"), UPDATE ("photo_list_id") ON TABLE "public"."home_hero" TO "authenticated";

REVOKE ALL ("show_from") ON TABLE "public"."home_hero" FROM "authenticated";

GRANT INSERT ("show_from"), UPDATE ("show_from") ON TABLE "public"."home_hero" TO "authenticated";

REVOKE ALL ("show_until") ON TABLE "public"."home_hero" FROM "authenticated";

GRANT INSERT ("show_until"), UPDATE ("show_until") ON TABLE "public"."home_hero" TO "authenticated";

REVOKE ALL ("youth_channel_href") ON TABLE "public"."home_hero" FROM "authenticated";

GRANT INSERT ("youth_channel_href"), UPDATE ("youth_channel_href") ON TABLE "public"."home_hero" TO "authenticated";

REVOKE ALL ("youth_channel_label") ON TABLE "public"."home_hero" FROM "authenticated";

GRANT INSERT ("youth_channel_label"), UPDATE ("youth_channel_label") ON TABLE "public"."home_hero" TO "authenticated";

REVOKE ALL ("youth_eyebrow") ON TABLE "public"."home_hero" FROM "authenticated";

GRANT INSERT ("youth_eyebrow"), UPDATE ("youth_eyebrow") ON TABLE "public"."home_hero" TO "authenticated";

REVOKE ALL ("youth_title") ON TABLE "public"."home_hero" FROM "authenticated";

GRANT INSERT ("youth_title"), UPDATE ("youth_title") ON TABLE "public"."home_hero" TO "authenticated";

REVOKE ALL ("youth_video_id") ON TABLE "public"."home_hero" FROM "authenticated";

GRANT INSERT ("youth_video_id"), UPDATE ("youth_video_id") ON TABLE "public"."home_hero" TO "authenticated";

REVOKE ALL ("youtube_video_id") ON TABLE "public"."home_hero" FROM "authenticated";

GRANT INSERT ("youtube_video_id"), UPDATE ("youtube_video_id") ON TABLE "public"."home_hero" TO "authenticated";

GRANT DELETE, SELECT ON TABLE "public"."home_hero" TO "authenticated";
