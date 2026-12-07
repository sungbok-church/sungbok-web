SET local check_function_bodies = off;

DROP VIEW "private"."orphan_file_lists";

DROP VIEW "private"."file_list_owners";

CREATE TABLE "public"."home_page" (
  "singleton"           boolean                  NOT NULL DEFAULT true,
  "motto_eyebrow"       text                     NOT NULL DEFAULT '2026년 표어'::text,
  "motto_text"          text                     NOT NULL DEFAULT '새 사람을 입고
묵은 땅을 기경하라'::text,
  "motto_accent"        text                     DEFAULT '묵은 땅'::text,
  "motto_verse"         text                     DEFAULT '에베소서 4:22–24 · 호세아 10:12'::text,
  "strip_list_id"       uuid,
  "youth_video_id"      text                     NOT NULL DEFAULT 'HYruCseVKZo'::text,
  "youth_eyebrow"       text                     NOT NULL DEFAULT '● 청년 예배 · YOUTH WORSHIP'::text,
  "youth_title"         text                     NOT NULL DEFAULT '청년 예배'::text,
  "youth_channel_label" text                     DEFAULT '청년부 유튜브 채널'::text,
  "youth_channel_href"  text                     DEFAULT 'https://www.youtube.com/@allliveworship'::text,
  "youth_when"          text                     DEFAULT '매주 토요일 오후 7시 · 비전홀'::text,
  "created_at"          timestamp with time zone NOT NULL DEFAULT now(),
  "created_by"          uuid,
  "updated_at"          timestamp with time zone NOT NULL DEFAULT now(),
  "updated_by"          uuid,
  CONSTRAINT "home_page_check" CHECK (((youth_channel_label IS NULL) = (youth_channel_href IS NULL))),
  CONSTRAINT "home_page_motto_accent_check" CHECK (((char_length(btrim(motto_accent)) >= 1) AND (char_length(btrim(motto_accent)) <= 20))),
  CONSTRAINT "home_page_motto_eyebrow_check" CHECK (((char_length(btrim(motto_eyebrow)) >= 1) AND (char_length(btrim(motto_eyebrow)) <= 30))),
  CONSTRAINT "home_page_motto_text_check" CHECK (((char_length(btrim(motto_text)) >= 1) AND (char_length(btrim(motto_text)) <= 80))),
  CONSTRAINT "home_page_motto_verse_check" CHECK (((char_length(btrim(motto_verse)) >= 1) AND (char_length(btrim(motto_verse)) <= 80))),
  CONSTRAINT "home_page_singleton_check" CHECK (singleton),
  CONSTRAINT "home_page_singleton_key" UNIQUE (singleton),
  CONSTRAINT "home_page_strip_list_id_key" UNIQUE (strip_list_id),
  CONSTRAINT "home_page_youth_channel_href_check" CHECK (((youth_channel_href ~ '^https://\S+$'::text) AND (char_length(youth_channel_href) <= 300))),
  CONSTRAINT "home_page_youth_channel_label_check" CHECK (((char_length(btrim(youth_channel_label)) >= 1) AND (char_length(btrim(youth_channel_label)) <= 40))),
  CONSTRAINT "home_page_youth_eyebrow_check" CHECK ((char_length(youth_eyebrow) <= 60)),
  CONSTRAINT "home_page_youth_title_check" CHECK (((char_length(btrim(youth_title)) >= 1) AND (char_length(btrim(youth_title)) <= 40))),
  CONSTRAINT "home_page_youth_video_id_check" CHECK ((youth_video_id ~ '^[A-Za-z0-9_-]{11}$'::text)),
  CONSTRAINT "home_page_youth_when_check" CHECK (((char_length(btrim(youth_when)) >= 1) AND (char_length(btrim(youth_when)) <= 60))),
  "id"                  uuid                     NOT NULL DEFAULT private.uuid_v7(),
  CONSTRAINT "home_page_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."home_page"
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

ALTER TABLE "public"."home_page"
  ADD CONSTRAINT "home_page_strip_list_id_fkey" FOREIGN KEY (strip_list_id) REFERENCES public.file_lists(id);

CREATE TRIGGER audit
  AFTER INSERT OR DELETE OR UPDATE ON public.home_page
  FOR EACH ROW
  EXECUTE FUNCTION private.audit_row();

CREATE TRIGGER guard_lists
  BEFORE INSERT OR UPDATE ON public.home_page
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_list_menu('home', 'strip_list_id');

CREATE TRIGGER stamp
  BEFORE INSERT OR UPDATE ON public.home_page
  FOR EACH ROW
  EXECUTE FUNCTION private.stamp();

CREATE POLICY "home_page_select" ON "public"."home_page"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

CREATE POLICY "home_page_update" ON "public"."home_page"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.has_permission('home'::text, 'UPDATE'::public.permission_action) AS has_permission))
  WITH CHECK (( SELECT private.has_permission('home'::text, 'UPDATE'::public.permission_action) AS has_permission));

REVOKE ALL ON TABLE "public"."home_page" FROM "anon";

GRANT SELECT ON TABLE "public"."home_page" TO "anon";

REVOKE ALL ON TABLE "public"."home_page" FROM "authenticated";

REVOKE ALL ("motto_accent") ON TABLE "public"."home_page" FROM "authenticated";

GRANT UPDATE ("motto_accent") ON TABLE "public"."home_page" TO "authenticated";

REVOKE ALL ("motto_eyebrow") ON TABLE "public"."home_page" FROM "authenticated";

GRANT UPDATE ("motto_eyebrow") ON TABLE "public"."home_page" TO "authenticated";

REVOKE ALL ("motto_text") ON TABLE "public"."home_page" FROM "authenticated";

GRANT UPDATE ("motto_text") ON TABLE "public"."home_page" TO "authenticated";

REVOKE ALL ("motto_verse") ON TABLE "public"."home_page" FROM "authenticated";

GRANT UPDATE ("motto_verse") ON TABLE "public"."home_page" TO "authenticated";

REVOKE ALL ("strip_list_id") ON TABLE "public"."home_page" FROM "authenticated";

GRANT UPDATE ("strip_list_id") ON TABLE "public"."home_page" TO "authenticated";

REVOKE ALL ("youth_channel_href") ON TABLE "public"."home_page" FROM "authenticated";

GRANT UPDATE ("youth_channel_href") ON TABLE "public"."home_page" TO "authenticated";

REVOKE ALL ("youth_channel_label") ON TABLE "public"."home_page" FROM "authenticated";

GRANT UPDATE ("youth_channel_label") ON TABLE "public"."home_page" TO "authenticated";

REVOKE ALL ("youth_eyebrow") ON TABLE "public"."home_page" FROM "authenticated";

GRANT UPDATE ("youth_eyebrow") ON TABLE "public"."home_page" TO "authenticated";

REVOKE ALL ("youth_title") ON TABLE "public"."home_page" FROM "authenticated";

GRANT UPDATE ("youth_title") ON TABLE "public"."home_page" TO "authenticated";

REVOKE ALL ("youth_video_id") ON TABLE "public"."home_page" FROM "authenticated";

GRANT UPDATE ("youth_video_id") ON TABLE "public"."home_page" TO "authenticated";

REVOKE ALL ("youth_when") ON TABLE "public"."home_page" FROM "authenticated";

GRANT UPDATE ("youth_when") ON TABLE "public"."home_page" TO "authenticated";

GRANT SELECT ON TABLE "public"."home_page" TO "authenticated";

REVOKE ALL ON TABLE "public"."home_page" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."home_page" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."home_page" TO "service_role";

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
